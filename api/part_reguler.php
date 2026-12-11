<?php
// api/part_reguler.php - Database Part Reguler CRUD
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
        $status = trim($_GET['status'] ?? '');
        $sql = "SELECT pr.*, c.nama_customer 
                FROM parts_reguler pr 
                LEFT JOIN customers c ON pr.customer_id = c.id 
                WHERE 1=1";
        $params = [];
        if ($search) {
            $sql .= " AND (pr.kode_part LIKE ? OR pr.nama_part LIKE ? OR pr.nomor_part LIKE ? OR pr.kode_mold LIKE ? OR c.nama_customer LIKE ?)";
            $kw = "%{$search}%";
            $params = [$kw, $kw, $kw, $kw, $kw];
        }
        if ($status) {
            $sql .= " AND pr.status_pengecekan = ?";
            $params[] = $status;
        }
        $sql .= " ORDER BY pr.nama_part ASC";
        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        jsonResponse(['success' => true, 'data' => $stmt->fetchAll()]);
        break;

    case 'save':
        if (!$canEdit) {
            jsonResponse(['success' => false, 'message' => 'Anda tidak memiliki hak akses untuk mengedit Part Reguler!'], 403);
        }
        $id = !empty($data['id']) ? (int)$data['id'] : null;
        $nama_part = trim($data['nama_part'] ?? '');
        $nomor_part = trim($data['nomor_part'] ?? '');
        $type = trim($data['type'] ?? '');
        $customer_id = !empty($data['customer_id']) ? (int)$data['customer_id'] : null;
        $kode_mold = trim($data['kode_mold'] ?? '');
        $status_pengecekan = trim($data['status_pengecekan'] ?? 'Aktif');

        if (!$nama_part || !$nomor_part || !$kode_mold) {
            jsonResponse(['success' => false, 'message' => 'Nama Part, Nomor Part, dan Kode Mold wajib diisi!'], 400);
        }

        // Automatic format: "Nama Part | Kode Mold | Type"
        $kode_part = "{$nama_part} | {$kode_mold} | {$type}";

        if ($id) {
            $stmt = $pdo->prepare("UPDATE parts_reguler SET kode_part=?, nama_part=?, nomor_part=?, type=?, customer_id=?, kode_mold=?, status_pengecekan=? WHERE id=?");
            $stmt->execute([$kode_part, $nama_part, $nomor_part, $type, $customer_id, $kode_mold, $status_pengecekan, $id]);
            jsonResponse(['success' => true, 'message' => 'Part Reguler berhasil diperbarui.', 'kode_part' => $kode_part]);
        } else {
            $stmt = $pdo->prepare("INSERT INTO parts_reguler (kode_part, nama_part, nomor_part, type, customer_id, kode_mold, status_pengecekan) VALUES (?, ?, ?, ?, ?, ?, ?)");
            $stmt->execute([$kode_part, $nama_part, $nomor_part, $type, $customer_id, $kode_mold, $status_pengecekan]);
            jsonResponse(['success' => true, 'message' => 'Part Reguler baru berhasil ditambahkan.', 'kode_part' => $kode_part]);
        }
        break;

    case 'import_batch':
        if (!$canEdit) {
            jsonResponse(['success' => false, 'message' => 'Anda tidak memiliki hak akses untuk mengimpor Part Reguler!'], 403);
        }
        $rows = $data['rows'] ?? [];
        if (!is_array($rows) || empty($rows)) {
            jsonResponse(['success' => false, 'message' => 'Data baris Excel kosong atau format tidak sesuai!'], 400);
        }

        $imported = 0;
        $updated = 0;
        $skipped = 0;

        $pdo->beginTransaction();
        try {
            $findCustStmt = $pdo->prepare("SELECT id FROM customers WHERE LOWER(nama_customer) = LOWER(?)");
            $newCustStmt = $pdo->prepare("INSERT INTO customers (nama_customer) VALUES (?)");
            $checkPartStmt = $pdo->prepare("
    SELECT id
    FROM parts_reguler
    WHERE LOWER(kode_part) = LOWER(?)
       OR (
            LOWER(nomor_part) = LOWER(?)
            AND LOWER(kode_mold) = LOWER(?)
       )
    ORDER BY CASE
        WHEN LOWER(kode_part) = LOWER(?) THEN 0
        ELSE 1
    END
    LIMIT 1
");
            $updatePartStmt = $pdo->prepare("
    UPDATE parts_reguler
    SET kode_part=?, nama_part=?, nomor_part=?, type=?,
        customer_id=?, kode_mold=?, status_pengecekan=?
    WHERE id=?
");
            $insertPartStmt = $pdo->prepare("INSERT INTO parts_reguler (kode_part, nama_part, nomor_part, type, customer_id, kode_mold, status_pengecekan) VALUES (?, ?, ?, ?, ?, ?, ?)");

            foreach ($rows as $row) {
                $nama_part = trim($row['nama_part'] ?? $row['Nama Part'] ?? $row['Nama'] ?? '');
                $nomor_part = trim($row['nomor_part'] ?? $row['Nomor Part'] ?? $row['Part Number'] ?? '');
                $kode_mold = trim($row['kode_mold'] ?? $row['Kode Mold'] ?? $row['Mold'] ?? '');
                $type = trim($row['type'] ?? $row['Type'] ?? 'PLASTIC');
                $custName = trim($row['customer'] ?? $row['Customer'] ?? $row['Nama Customer'] ?? '');
                $status = trim($row['status_pengecekan'] ?? $row['Status'] ?? 'Aktif');

                if (!$nama_part || !$nomor_part || !$kode_mold) {
                    $skipped++;
                    continue;
                }

                // Match or create customer
                $customer_id = null;
                if ($custName) {
                    $findCustStmt->execute([$custName]);
                    $customer_id = $findCustStmt->fetchColumn();
                    if (!$customer_id) {
                        $newCustStmt->execute([$custName]);
                        $customer_id = $pdo->lastInsertId();
                    }
                }

                // Auto format: "Nama Part | Kode Mold | Type"
                $kode_part = "{$nama_part} | {$kode_mold} | {$type}";

                // Check duplicate by nomor_part + kode_mold
                $checkPartStmt->execute([
    $kode_part,
    $nomor_part,
    $kode_mold,
    $kode_part
]);
$existingId = $checkPartStmt->fetchColumn();

if ($existingId) {
    $updatePartStmt->execute([
        $kode_part,
        $nama_part,
        $nomor_part,
        $type,
        $customer_id,
        $kode_mold,
        $status,
        $existingId
    ]);
    $updated++;
} else {
                    $insertPartStmt->execute([$kode_part, $nama_part, $nomor_part, $type, $customer_id, $kode_mold, $status]);
                    $imported++;
                }
            }
            $pdo->commit();
            jsonResponse([
                'success' => true,
                'message' => "Import selesai! {$imported} part reguler baru ditambahkan, {$updated} diperbarui, {$skipped} dilewati.",
                'imported' => $imported,
                'updated' => $updated,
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
        $stmt = $pdo->prepare("DELETE FROM parts_reguler WHERE id = ?");
        $stmt->execute([$id]);
        jsonResponse(['success' => true, 'message' => 'Part Reguler berhasil dihapus.']);
        break;

    default:
        jsonResponse(['success' => false, 'message' => 'Invalid action.'], 400);
}

