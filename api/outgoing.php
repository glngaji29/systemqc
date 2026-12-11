<?php
// api/outgoing.php - Laporan Outgoing (Reguler, Aji, Inoac, Export)
require_once __DIR__ . '/../config/db.php';

header('Content-Type: application/json; charset=utf-8');

$currentUser = requireAuth($pdo);
$action = $_GET['action'] ?? $_POST['action'] ?? 'list';

$rawInput = file_get_contents('php://input');
$jsonInput = json_decode($rawInput, true) ?: [];
$data = array_merge($_POST, $jsonInput);

$type_outgoing = trim($_GET['type'] ?? $data['type_outgoing'] ?? 'reguler'); // reguler, aji, inoac, export

switch ($action) {
    case 'list':
        $search = trim($_GET['search'] ?? '');
        $date = trim($_GET['tanggal'] ?? '');
        $status = trim($_GET['status'] ?? '');

        $sql = "SELECT lo.*, c.nama_customer, u.nama_mp as created_by_name,
                (SELECT id FROM ird_items WHERE item_id = lo.kode_part_id AND LOWER(tipe_ird) = CASE WHEN lo.type_outgoing = 'export' THEN 'export' ELSE 'final' END ORDER BY id DESC LIMIT 1) as master_ird_id
                FROM laporan_outgoing lo 
                LEFT JOIN customers c ON lo.customer_id = c.id 
                LEFT JOIN users u ON lo.created_by = u.id 
                WHERE lo.type_outgoing = ?";
        $params = [$type_outgoing];

        if ($date) {
            $sql .= " AND DATE(lo.tanggal_waktu) = ?";
            $params[] = $date;
        }
        if ($status) {
            $sql .= " AND lo.status = ?";
            $params[] = $status;
        }
        if ($search) {
            $sql .= " AND (lo.kode_part LIKE ? OR lo.no_lot LIKE ? OR c.nama_customer LIKE ?)";
            $kw = "%{$search}%";
            $params = array_merge($params, [$kw, $kw, $kw]);
        }
        $sql .= " ORDER BY lo.id DESC";

        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        $rows = $stmt->fetchAll();

        foreach ($rows as &$r) {
            $r['temuan_ng'] = json_decode($r['temuan_ng'] ?: '[]', true);
            $r['ird_results'] = json_decode($r['ird_results'] ?: '[]', true);
            $r['kedatangan_data'] = json_decode($r['kedatangan_data'] ?: '[]', true);
        }
        jsonResponse(['success' => true, 'data' => $rows]);
        break;

    case 'save':
        $id = !empty($data['id']) ? (int)$data['id'] : null;
        $tanggal_waktu = !empty($data['tanggal_waktu']) ? $data['tanggal_waktu'] : date('Y-m-d H:i:s');
        $kode_part_id = !empty($data['kode_part_id']) ? (int)$data['kode_part_id'] : null;
        $kode_part = trim($data['kode_part'] ?? '');
        $customer_id = !empty($data['customer_id']) ? (int)$data['customer_id'] : null;
        $operator_name = trim($data['operator_name'] ?? '');
        $no_lot = trim($data['no_lot'] ?? '');
        $kedatangan_data = is_array($data['kedatangan_data'] ?? null) ? json_encode($data['kedatangan_data'], JSON_UNESCAPED_UNICODE) : ($data['kedatangan_data'] ?? '[]');
        $qty_delivery = (float)($data['qty_delivery'] ?? 0);
        $sampling_qty = (float)($data['sampling_qty'] ?? 0);
        $qty_wip = trim((string)($data['qty_wip'] ?? ''));
        $qty_schedule_delivery = trim((string)($data['qty_schedule_delivery'] ?? ''));
        $temuan_ng = is_array($data['temuan_ng'] ?? null) ? json_encode($data['temuan_ng']) : ($data['temuan_ng'] ?? '[]');
        $keputusan = trim($data['keputusan'] ?? 'OK'); // OK / Reject
        $status = trim($data['status'] ?? 'Close'); // Open / Close
        $informasi_problem = trim($data['informasi_problem'] ?? '');
        $tindakan = trim($data['tindakan'] ?? '');
        $catatan = trim($data['catatan'] ?? $informasi_problem);
        $ird_id = !empty($data['ird_id']) ? (int)$data['ird_id'] : null;
        $ird_results = is_array($data['ird_results'] ?? null) ? json_encode($data['ird_results']) : ($data['ird_results'] ?? '[]');
        $ird_overall_judgment = trim($data['ird_overall_judgment'] ?? ($keputusan === 'Reject' ? 'NG' : 'OK'));
        $label_tag_conform = trim($data['label_tag_conform'] ?? 'Yes');
        $foto_dokumen_ird = trim($data['foto_dokumen_ird'] ?? '');
        $foto_dokumen_label = trim($data['foto_dokumen_label'] ?? '');
        $ird_inspected_by = trim($data['ird_inspected_by'] ?? ($currentUser['nama_mp'] ?? 'OQC'));
        $ird_approved_by = trim($data['ird_approved_by'] ?? '');

        if (!$kode_part) {
            jsonResponse(['success' => false, 'message' => 'Kode Part wajib diisi!'], 400);
        }

        if ($id) {
            $stmt = $pdo->prepare("UPDATE laporan_outgoing SET 
                tanggal_waktu=?, type_outgoing=?, kode_part_id=?, kode_part=?, customer_id=?, operator_name=?, no_lot=?, 
                kedatangan_data=?, qty_delivery=?, sampling_qty=?, qty_wip=?, qty_schedule_delivery=?, temuan_ng=?, keputusan=?, status=?, informasi_problem=?, tindakan=?, catatan=?,
                ird_id=?, ird_results=?, ird_overall_judgment=?, label_tag_conform=?,
                foto_dokumen_ird=?, foto_dokumen_label=?, ird_inspected_by=?, ird_approved_by=?
                WHERE id=?");
            $stmt->execute([
                $tanggal_waktu, $type_outgoing, $kode_part_id, $kode_part, $customer_id, $operator_name, $no_lot,
                $kedatangan_data, $qty_delivery, $sampling_qty, $qty_wip, $qty_schedule_delivery, $temuan_ng, $keputusan, $status, $informasi_problem, $tindakan, $catatan,
                $ird_id, $ird_results, $ird_overall_judgment, $label_tag_conform,
                $foto_dokumen_ird, $foto_dokumen_label, $ird_inspected_by, $ird_approved_by,
                $id
            ]);
            jsonResponse(['success' => true, 'message' => 'Laporan Outgoing berhasil diperbarui.']);
        } else {
            $stmt = $pdo->prepare("INSERT INTO laporan_outgoing (
                tanggal_waktu, type_outgoing, kode_part_id, kode_part, customer_id, operator_name, no_lot,
                kedatangan_data, qty_delivery, sampling_qty, qty_wip, qty_schedule_delivery, temuan_ng, keputusan, status, informasi_problem, tindakan, catatan, created_by,
                ird_id, ird_results, ird_overall_judgment, label_tag_conform,
                foto_dokumen_ird, foto_dokumen_label, ird_inspected_by, ird_approved_by
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
            $stmt->execute([
                $tanggal_waktu, $type_outgoing, $kode_part_id, $kode_part, $customer_id, $operator_name, $no_lot,
                $kedatangan_data, $qty_delivery, $sampling_qty, $qty_wip, $qty_schedule_delivery, $temuan_ng, $keputusan, $status, $informasi_problem, $tindakan, $catatan, $currentUser['id'],
                $ird_id, $ird_results, $ird_overall_judgment, $label_tag_conform,
                $foto_dokumen_ird, $foto_dokumen_label, $ird_inspected_by, $ird_approved_by
            ]);
            jsonResponse(['success' => true, 'message' => 'Laporan Outgoing baru berhasil disimpan.', 'id' => $pdo->lastInsertId()]);
        }
        break;

    case 'upload_doc':
        if (empty($_FILES['file']) || $_FILES['file']['error'] !== UPLOAD_ERR_OK) {
            jsonResponse(['success' => false, 'message' => 'File tidak ditemukan atau terjadi kesalahan saat upload.'], 400);
        }
        $file = $_FILES['file'];
        $uploadDir = __DIR__ . '/../uploads/outgoing';
        if (!is_dir($uploadDir)) {
            mkdir($uploadDir, 0777, true);
        }
        $ext = strtolower(pathinfo($file['name'], PATHINFO_EXTENSION)) ?: 'jpg';
        $filename = 'oqc_' . time() . '_' . mt_rand(1000, 9999) . '.' . $ext;
        $destPath = $uploadDir . '/' . $filename;
        if (move_uploaded_file($file['tmp_name'], $destPath)) {
            jsonResponse([
                'success' => true,
                'file_path' => 'uploads/outgoing/' . $filename,
                'file_name' => $file['name'],
                'message' => 'Dokumen berhasil diupload.'
            ]);
        } else {
            jsonResponse(['success' => false, 'message' => 'Gagal memindahkan file upload.'], 500);
        }
        break;

    case 'delete':
        if (!isEditorRole($currentUser['role'])) {
            jsonResponse(['success' => false, 'message' => 'Akses ditolak.'], 403);
        }
        $id = (int)($data['id'] ?? 0);
        $stmt = $pdo->prepare("DELETE FROM laporan_outgoing WHERE id = ?");
        $stmt->execute([$id]);
        jsonResponse(['success' => true, 'message' => 'Laporan Outgoing berhasil dihapus.']);
        break;

    default:
        jsonResponse(['success' => false, 'message' => 'Invalid action.'], 400);
}

