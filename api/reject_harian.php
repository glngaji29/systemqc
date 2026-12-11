<?php
// api/reject_harian.php - Daftar Reject Harian CRUD
require_once __DIR__ . '/../config/db.php';

header('Content-Type: application/json; charset=utf-8');

$currentUser = requireAuth($pdo);
$action = $_GET['action'] ?? $_POST['action'] ?? 'list';

$rawInput = file_get_contents('php://input');
$jsonInput = json_decode($rawInput, true) ?: [];
$data = array_merge($_POST, $jsonInput);

switch ($action) {
    case 'list':
        $search = trim($_GET['search'] ?? '');
        $date = trim($_GET['tanggal'] ?? '');
        $status = trim($_GET['status'] ?? '');

        $sql = "SELECT dr.*, c.nama_customer 
                FROM daftar_reject dr 
                LEFT JOIN customers c ON dr.customer_id = c.id 
                WHERE 1=1";
        $params = [];
        if ($date) {
            $sql .= " AND dr.tanggal = ?";
            $params[] = $date;
        }
        if ($status) {
            $sql .= " AND dr.status = ?";
            $params[] = $status;
        }
        if ($search) {
            $sql .= " AND (dr.kode_part LIKE ? OR dr.no_lot LIKE ? OR c.nama_customer LIKE ? OR dr.jenis_ng LIKE ?)";
            $kw = "%{$search}%";
            $params = array_merge($params, [$kw, $kw, $kw, $kw]);
        }
        $sql .= " ORDER BY dr.tanggal DESC, dr.id DESC";

        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        jsonResponse(['success' => true, 'data' => $stmt->fetchAll()]);
        break;

    case 'save':
        $id = !empty($data['id']) ? (int)$data['id'] : null;
        $tanggal = !empty($data['tanggal']) ? $data['tanggal'] : date('Y-m-d');
        $customer_id = !empty($data['customer_id']) ? (int)$data['customer_id'] : null;
        $kode_part = trim($data['kode_part'] ?? '');
        $no_lot = trim($data['no_lot'] ?? '');
        $qty_reject = (float)($data['qty_reject'] ?? 0);
        $jenis_ng = trim($data['jenis_ng'] ?? '');
        $penyebab = trim($data['penyebab'] ?? '');
        $penanganan = trim($data['penanganan'] ?? '');
        $pic = trim($data['pic'] ?? $currentUser['nama_mp']);
        $status = trim($data['status'] ?? 'Open');

        if (!$kode_part || !$jenis_ng) {
            jsonResponse(['success' => false, 'message' => 'Kode Part dan Jenis NG wajib diisi!'], 400);
        }

        if ($id) {
            $stmt = $pdo->prepare("UPDATE daftar_reject SET 
                tanggal=?, customer_id=?, kode_part=?, no_lot=?, qty_reject=?, 
                jenis_ng=?, penyebab=?, penanganan=?, pic=?, status=? WHERE id=?");
            $stmt->execute([
                $tanggal, $customer_id, $kode_part, $no_lot, $qty_reject,
                $jenis_ng, $penyebab, $penanganan, $pic, $status, $id
            ]);
            jsonResponse(['success' => true, 'message' => 'Data Reject Harian berhasil diperbarui.']);
        } else {
            $stmt = $pdo->prepare("INSERT INTO daftar_reject (
                tanggal, customer_id, kode_part, no_lot, qty_reject,
                jenis_ng, penyebab, penanganan, pic, status
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
            $stmt->execute([
                $tanggal, $customer_id, $kode_part, $no_lot, $qty_reject,
                $jenis_ng, $penyebab, $penanganan, $pic, $status
            ]);
            jsonResponse(['success' => true, 'message' => 'Data Reject Harian baru berhasil disimpan.']);
        }
        break;

    case 'delete':
        if (!isEditorRole($currentUser['role'])) {
            jsonResponse(['success' => false, 'message' => 'Akses ditolak.'], 403);
        }
        $id = (int)($data['id'] ?? 0);
        $stmt = $pdo->prepare("DELETE FROM daftar_reject WHERE id = ?");
        $stmt->execute([$id]);
        jsonResponse(['success' => true, 'message' => 'Data Reject Harian berhasil dihapus.']);
        break;

    default:
        jsonResponse(['success' => false, 'message' => 'Invalid action.'], 400);
}

