<?php
// api/problem_supplier.php - Daftar Problem Supplier CRUD, Photo Upload & Auto Frequency Calculation
require_once __DIR__ . '/../config/db.php';

header('Content-Type: application/json; charset=utf-8');

$currentUser = requireAuth($pdo);
$action = $_GET['action'] ?? $_POST['action'] ?? 'list';

$rawInput = file_get_contents('php://input');
$jsonInput = json_decode($rawInput, true) ?: [];
$data = array_merge($_POST, $jsonInput);

$canEdit = isEditorRole($currentUser['role']) || $currentUser['role'] === 'Incoming QC';

// Simpan dokumen IMS Excel/PDF ke folder uploads/ims
function saveImsDocument($document, $prefix) {
    if (!is_array($document) || empty($document['data_url'])) {
        return $document['path'] ?? '';
    }

    $fileNameOriginal = $document['name'] ?? 'document';
    $ext = strtolower(pathinfo($fileNameOriginal, PATHINFO_EXTENSION));
    $allowed = ['pdf', 'xls', 'xlsx'];

    if (!in_array($ext, $allowed, true)) {
        throw new Exception('Format dokumen IMS harus PDF, XLS, atau XLSX.');
    }

    $parts = explode(',', $document['data_url'], 2);
    if (count($parts) !== 2) {
        throw new Exception('Format dokumen tidak valid.');
    }

    $fileData = base64_decode($parts[1], true);

    if ($fileData === false || strlen($fileData) > 10 * 1024 * 1024) {
        throw new Exception('Dokumen tidak valid atau melebihi batas 10 MB.');
    }

    $uploadDir = dirname(__DIR__) . '/uploads/ims/';

    if (!is_dir($uploadDir) && !mkdir($uploadDir, 0755, true)) {
        throw new Exception('Folder penyimpanan dokumen IMS gagal dibuat.');
    }

    $newName = $prefix . '_' . date('YmdHis') . '_' .
        bin2hex(random_bytes(5)) . '.' . $ext;

    if (file_put_contents($uploadDir . $newName, $fileData) === false) {
        throw new Exception('Dokumen IMS gagal disimpan.');
    }

    return 'uploads/ims/' . $newName;
}

switch ($action) {
    case 'list':
        $search = trim($_GET['search'] ?? '');
        $status = trim($_GET['status'] ?? '');
        $supplierId = !empty($_GET['supplier_id']) ? (int)$_GET['supplier_id'] : null;

        $sql = "SELECT ps.*, s.nama_supplier, ii.kode_item, ii.nama_item 
                FROM problem_supplier ps 
                JOIN suppliers s ON ps.supplier_id = s.id 
                JOIN incoming_items ii ON ps.incoming_item_id = ii.id 
                WHERE 1=1";
        $params = [];
        if ($status) {
            $sql .= " AND ps.status = ?";
            $params[] = $status;
        }
        if ($supplierId) {
            $sql .= " AND ps.supplier_id = ?";
            $params[] = $supplierId;
        }
        if ($search) {
            $sql .= " AND (s.nama_supplier LIKE ? OR ii.nama_item LIKE ? OR ps.nomor_item LIKE ? OR ps.problem LIKE ? OR ps.no_lot LIKE ?)";
            $kw = "%{$search}%";
            $params = array_merge($params, [$kw, $kw, $kw, $kw, $kw]);
        }
        $sql .= " ORDER BY ps.id DESC";

        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        $problems = $stmt->fetchAll();

        foreach ($problems as &$p) {
            $p['action_detail'] = json_decode($p['action_detail'] ?: '{}', true);
            $p['ims_detail'] = json_decode($p['ims_detail'] ?: '{}', true);
        }
        jsonResponse(['success' => true, 'data' => $problems]);
        break;

    case 'calc_meta':
        // Calculate frequency in 1 year and last problem date for a supplier + item + defect
        $supplier_id = (int)($data['supplier_id'] ?? 0);
        $incoming_item_id = (int)($data['incoming_item_id'] ?? 0);
        $problem = trim($data['problem'] ?? '');

        if (!$supplier_id || !$incoming_item_id || !$problem) {
            jsonResponse(['success' => true, 'freq_problem' => 1, 'tanggal_problem_terakhir' => null]);
        }

        $oneYearAgo = date('Y-m-d H:i:s', strtotime('-1 year'));
        $freqStmt = $pdo->prepare("SELECT COUNT(*) FROM problem_supplier WHERE supplier_id = ? AND incoming_item_id = ? AND problem = ? AND tanggal_waktu >= ?");
        $freqStmt->execute([$supplier_id, $incoming_item_id, $problem, $oneYearAgo]);
        $freqCount = (int)$freqStmt->fetchColumn() + 1;

        $lastStmt = $pdo->prepare("SELECT DATE(tanggal_waktu) FROM problem_supplier WHERE supplier_id = ? AND incoming_item_id = ? AND problem = ? ORDER BY tanggal_waktu DESC LIMIT 1");
        $lastStmt->execute([$supplier_id, $incoming_item_id, $problem]);
        $lastDate = $lastStmt->fetchColumn() ?: null;

        jsonResponse([
            'success' => true,
            'freq_problem' => $freqCount,
            'tanggal_problem_terakhir' => $lastDate
        ]);
        break;

    case 'save':
        if (!$canEdit) {
            jsonResponse(['success' => false, 'message' => 'Anda tidak memiliki hak akses untuk mengedit Problem Supplier!'], 403);
        }

        $id = !empty($data['id']) ? (int)$data['id'] : null;
        $tanggal_waktu = !empty($data['tanggal_waktu']) ? $data['tanggal_waktu'] : date('Y-m-d H:i:s');
        $supplier_id = (int)($data['supplier_id'] ?? 0);
        $incoming_item_id = (int)($data['incoming_item_id'] ?? 0);
        $nomor_item = trim($data['nomor_item'] ?? '');
        $kategori = trim($data['kategori'] ?? '');
        $no_lot = trim($data['no_lot'] ?? '');
        $problem = trim($data['problem'] ?? '');
        $qty = (float)($data['qty'] ?? 0);
        $freq_problem = (int)($data['freq_problem'] ?? 1);
        $tanggal_problem_terakhir = !empty($data['tanggal_problem_terakhir']) ? $data['tanggal_problem_terakhir'] : null;
        $nama_operator = trim($data['nama_operator'] ?? $currentUser['nama_mp']);
        $lokasi_problem = trim($data['lokasi_problem'] ?? '');
        $action_type = trim($data['action_type'] ?? 'Return');
        $action_detail = is_array($data['action_detail'] ?? null) ? json_encode($data['action_detail']) : ($data['action_detail'] ?? '{}');
        $imsData = is_array($data['ims_detail'] ?? null)
    ? $data['ims_detail']
    : (json_decode($data['ims_detail'] ?? '{}', true) ?: []);

try {
    $imsData['dokumen_ims_1'] = saveImsDocument(
        $imsData['dokumen_ims_1'] ?? [],
        'ims1'
    );

    $imsData['jawaban_1'] = saveImsDocument(
        $imsData['jawaban_1'] ?? [],
        'jawaban1'
    );

    $imsData['jawaban_2'] = saveImsDocument(
        $imsData['jawaban_2'] ?? [],
        'jawaban2'
    );

    $ims_detail = json_encode($imsData);

} catch (Exception $e) {
    jsonResponse([
        'success' => false,
        'message' => $e->getMessage()
    ], 400);
}
        $status = trim($data['status'] ?? 'Open');

        // Handle Photo Upload
        $foto_ilustrasi = $data['foto_ilustrasi'] ?? '';
        if (isset($_FILES['foto']) && $_FILES['foto']['error'] === UPLOAD_ERR_OK) {
            $tmpName = $_FILES['foto']['tmp_name'];
            $ext = strtolower(pathinfo($_FILES['foto']['name'], PATHINFO_EXTENSION));
            $allowed = ['jpg', 'jpeg', 'png', 'webp', 'gif'];
            if (in_array($ext, $allowed)) {
                $fileName = 'prob_' . time() . '_' . rand(1000, 9999) . '.' . $ext;
                $dest = dirname(__DIR__) . DIRECTORY_SEPARATOR . 'uploads' . DIRECTORY_SEPARATOR . $fileName;
                if (move_uploaded_file($tmpName, $dest)) {
                    $foto_ilustrasi = 'uploads/' . $fileName;
                }
            }
        } elseif (strpos($foto_ilustrasi, 'data:image/') === 0) {
            // Base64 upload
            $parts = explode(',', $foto_ilustrasi);
            $mime = explode(';', $parts[0])[0];
            $ext = 'jpg';
            if (strpos($mime, 'png') !== false) $ext = 'png';
            if (strpos($mime, 'webp') !== false) $ext = 'webp';

            $imgData = base64_decode($parts[1]);
            $fileName = 'prob_' . time() . '_' . rand(1000, 9999) . '.' . $ext;
            $dest = dirname(__DIR__) . DIRECTORY_SEPARATOR . 'uploads' . DIRECTORY_SEPARATOR . $fileName;
            file_put_contents($dest, $imgData);
            $foto_ilustrasi = 'uploads/' . $fileName;
        }

        if (!$supplier_id || !$incoming_item_id || !$problem) {
            jsonResponse(['success' => false, 'message' => 'Supplier, Item, dan Problem (Jenis NG) wajib diisi!'], 400);
        }

        if ($id) {
            // Existing photo retain if new one not provided
            if (!$foto_ilustrasi) {
                $curPhoto = $pdo->query("SELECT foto_ilustrasi FROM problem_supplier WHERE id = $id")->fetchColumn();
                $foto_ilustrasi = $curPhoto;
            }

            $stmt = $pdo->prepare("UPDATE problem_supplier SET 
                tanggal_waktu=?, supplier_id=?, incoming_item_id=?, nomor_item=?, kategori=?, no_lot=?,
                problem=?, foto_ilustrasi=?, qty=?, freq_problem=?, tanggal_problem_terakhir=?, nama_operator=?,
                lokasi_problem=?, action_type=?, action_detail=?, ims_detail=?, status=? WHERE id=?");
            $stmt->execute([
                $tanggal_waktu, $supplier_id, $incoming_item_id, $nomor_item, $kategori, $no_lot,
                $problem, $foto_ilustrasi, $qty, $freq_problem, $tanggal_problem_terakhir, $nama_operator,
                $lokasi_problem, $action_type, $action_detail, $ims_detail, $status, $id
            ]);
            jsonResponse(['success' => true, 'message' => 'Problem Supplier berhasil diperbarui.']);
        } else {
            $stmt = $pdo->prepare("INSERT INTO problem_supplier (
                tanggal_waktu, supplier_id, incoming_item_id, nomor_item, kategori, no_lot,
                problem, foto_ilustrasi, qty, freq_problem, tanggal_problem_terakhir, nama_operator,
                lokasi_problem, action_type, action_detail, ims_detail, status
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
            $stmt->execute([
                $tanggal_waktu, $supplier_id, $incoming_item_id, $nomor_item, $kategori, $no_lot,
                $problem, $foto_ilustrasi, $qty, $freq_problem, $tanggal_problem_terakhir, $nama_operator,
                $lokasi_problem, $action_type, $action_detail, $ims_detail, $status
            ]);
            jsonResponse(['success' => true, 'message' => 'Problem Supplier baru berhasil dicatat.']);
        }
        break;

    case 'delete':
        if (!isEditorRole($currentUser['role'])) {
            jsonResponse(['success' => false, 'message' => 'Akses ditolak.'], 403);
        }
        $id = (int)($data['id'] ?? 0);
        $stmt = $pdo->prepare("DELETE FROM problem_supplier WHERE id = ?");
        $stmt->execute([$id]);
        jsonResponse(['success' => true, 'message' => 'Problem Supplier berhasil dihapus.']);
        break;

    default:
        jsonResponse(['success' => false, 'message' => 'Invalid action.'], 400);
}

