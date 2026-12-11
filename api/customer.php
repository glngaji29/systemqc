<?php
// api/customer.php - Database Customer CRUD
require_once __DIR__ . '/../config/db.php';

header('Content-Type: application/json; charset=utf-8');

$currentUser = requireAuth($pdo);
$action = $_GET['action'] ?? $_POST['action'] ?? 'list';

$rawInput = file_get_contents('php://input');
$jsonInput = json_decode($rawInput, true) ?: [];
$data = array_merge($_POST, $jsonInput);

$canEdit = isEditorRole($currentUser['role']);

switch ($action) {
    case 'list':
        $search = trim($_GET['search'] ?? '');
        $sql = "SELECT * FROM customers";
        $params = [];
        if ($search) {
            $sql .= " WHERE nama_customer LIKE ?";
            $params[] = "%{$search}%";
        }
        $sql .= " ORDER BY nama_customer ASC";
        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        jsonResponse(['success' => true, 'data' => $stmt->fetchAll()]);
        break;

    case 'save':
        if (!$canEdit) {
            jsonResponse(['success' => false, 'message' => 'Anda tidak memiliki hak akses untuk mengedit Customer!'], 403);
        }
        $id = !empty($data['id']) ? (int)$data['id'] : null;
        $nama_customer = trim($data['nama_customer'] ?? '');

        if (!$nama_customer) {
            jsonResponse(['success' => false, 'message' => 'Nama Customer wajib diisi!'], 400);
        }

        if ($id) {
            $stmt = $pdo->prepare("UPDATE customers SET nama_customer=? WHERE id=?");
            $stmt->execute([$nama_customer, $id]);
            jsonResponse(['success' => true, 'message' => 'Customer berhasil diperbarui.']);
        } else {
            $stmt = $pdo->prepare("INSERT INTO customers (nama_customer) VALUES (?)");
            $stmt->execute([$nama_customer]);
            jsonResponse(['success' => true, 'message' => 'Customer baru berhasil ditambahkan.']);
        }
        break;

    case 'import_batch':
        if (!$canEdit) {
            jsonResponse(['success' => false, 'message' => 'Anda tidak memiliki hak akses untuk mengimpor Customer!'], 403);
        }
        $rows = $data['rows'] ?? [];
        if (!is_array($rows) || empty($rows)) {
            jsonResponse(['success' => false, 'message' => 'Data baris Excel kosong atau format tidak sesuai!'], 400);
        }

        $imported = 0;
        $skipped = 0;
        $errors = [];

        $pdo->beginTransaction();
        try {
            $checkStmt = $pdo->prepare("SELECT id FROM customers WHERE LOWER(nama_customer) = LOWER(?)");
            $insertStmt = $pdo->prepare("INSERT INTO customers (nama_customer) VALUES (?)");

            foreach ($rows as $index => $row) {
                $nama = trim($row['nama_customer'] ?? $row['Nama Customer'] ?? $row['Customer'] ?? $row['Nama'] ?? '');
                if (!$nama) {
                    $skipped++;
                    continue;
                }

                $checkStmt->execute([$nama]);
                $exists = $checkStmt->fetchColumn();

                if ($exists) {
                    $skipped++;
                } else {
                    $insertStmt->execute([$nama]);
                    $imported++;
                }
            }
            $pdo->commit();
            jsonResponse([
                'success' => true,
                'message' => "Import selesai! {$imported} customer berhasil ditambahkan, {$skipped} dilewati (duplikat/kosong).",
                'imported' => $imported,
                'skipped' => $skipped
            ]);
        } catch (Exception $e) {
            $pdo->rollBack();
            jsonResponse(['success' => false, 'message' => 'Gagal mengimpor: ' . $e->getMessage()], 500);
        }
        break;

    case 'delete':
        if (!$canEdit) {
            jsonResponse(['success' => false, 'message' => 'Akses ditolak.'], 403);
        }
        $id = (int)($data['id'] ?? 0);
        $stmt = $pdo->prepare("DELETE FROM customers WHERE id = ?");
        $stmt->execute([$id]);
        jsonResponse(['success' => true, 'message' => 'Customer berhasil dihapus.']);
        break;

    default:
        jsonResponse(['success' => false, 'message' => 'Invalid action.'], 400);
}

