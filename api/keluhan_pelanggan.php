<?php
// api/keluhan_pelanggan.php - Daftar Keluhan Pelanggan CRUD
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

        $sql = "SELECT kp.*, c.nama_customer 
                FROM keluhan_pelanggan kp 
                LEFT JOIN customers c ON kp.customer_id = c.id 
                WHERE 1=1";
        $params = [];
        if ($date) {
            $sql .= " AND kp.tanggal = ?";
            $params[] = $date;
        }
        if ($status) {
            $sql .= " AND kp.status = ?";
            $params[] = $status;
        }
        if ($search) {
            $sql .= " AND (kp.kode_part LIKE ? OR kp.no_lot LIKE ? OR c.nama_customer LIKE ? OR kp.uraian LIKE ?)";
            $kw = "%{$search}%";
            $params = array_merge($params, [$kw, $kw, $kw, $kw]);
        }
        $sql .= " ORDER BY kp.tanggal DESC, kp.id DESC";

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
        $uraian = trim($data['uraian'] ?? '');
        $qty_komplain = (float)($data['qty_komplain'] ?? 0);
        $investigasi = trim($data['investigasi'] ?? '');
        $tindakan = trim($data['tindakan'] ?? '');
        $pic = trim($data['pic'] ?? $currentUser['nama_mp']);
        $status = trim($data['status'] ?? 'Open');

        if (!$kode_part || !$uraian) {
            jsonResponse(['success' => false, 'message' => 'Kode Part dan Uraian Keluhan wajib diisi!'], 400);
        }

        if ($id) {
            $stmt = $pdo->prepare("UPDATE keluhan_pelanggan SET 
                tanggal=?, customer_id=?, kode_part=?, no_lot=?, uraian=?, 
                qty_komplain=?, investigasi=?, tindakan=?, pic=?, status=? WHERE id=?");
            $stmt->execute([
                $tanggal, $customer_id, $kode_part, $no_lot, $uraian,
                $qty_komplain, $investigasi, $tindakan, $pic, $status, $id
            ]);
            jsonResponse(['success' => true, 'message' => 'Data Keluhan Pelanggan berhasil diperbarui.']);
        } else {
            $stmt = $pdo->prepare("INSERT INTO keluhan_pelanggan (
                tanggal, customer_id, kode_part, no_lot, uraian,
                qty_komplain, investigasi, tindakan, pic, status
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
            $stmt->execute([
                $tanggal, $customer_id, $kode_part, $no_lot, $uraian,
                $qty_komplain, $investigasi, $tindakan, $pic, $status
            ]);
            jsonResponse(['success' => true, 'message' => 'Keluhan Pelanggan baru berhasil dicatat.']);
        }
        break;

    case 'delete':
        if (!isEditorRole($currentUser['role'])) {
            jsonResponse(['success' => false, 'message' => 'Akses ditolak.'], 403);
        }
        $id = (int)($data['id'] ?? 0);
        $stmt = $pdo->prepare("DELETE FROM keluhan_pelanggan WHERE id = ?");
        $stmt->execute([$id]);
        jsonResponse(['success' => true, 'message' => 'Data Keluhan Pelanggan berhasil dihapus.']);
        break;

    default:
        jsonResponse(['success' => false, 'message' => 'Invalid action.'], 400);
}

