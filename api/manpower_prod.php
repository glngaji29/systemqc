<?php
// api/manpower_prod.php - Manpower Produksi CRUD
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
        $roleFilter = trim($_GET['role'] ?? '');
        $sql = "SELECT * FROM manpower_prod WHERE 1=1";
        $params = [];
        if ($search) {
            $sql .= " AND (nama_mp LIKE ? OR kode_operator LIKE ?)";
            $kw = "%{$search}%";
            $params[] = $kw;
            $params[] = $kw;
        }
        if ($roleFilter) {
            $sql .= " AND role = ?";
            $params[] = $roleFilter;
        }
        $sql .= " ORDER BY id ASC";
        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        jsonResponse(['success' => true, 'data' => $stmt->fetchAll()]);
        break;

    case 'save':
        if (!$canEdit) {
            jsonResponse(['success' => false, 'message' => 'Anda tidak memiliki hak akses untuk mengedit Manpower Produksi!'], 403);
        }
        $id = !empty($data['id']) ? (int)$data['id'] : null;
        $nama_mp = trim($data['nama_mp'] ?? '');
        $kode_operator = trim($data['kode_operator'] ?? '');
        $role = trim($data['role'] ?? 'injection');

        if (!$nama_mp || !$kode_operator) {
            jsonResponse(['success' => false, 'message' => 'Nama MP dan Kode Operator wajib diisi!'], 400);
        }

        if ($id) {
            $stmt = $pdo->prepare("UPDATE manpower_prod SET nama_mp=?, kode_operator=?, role=? WHERE id=?");
            $stmt->execute([$nama_mp, $kode_operator, $role, $id]);
            jsonResponse(['success' => true, 'message' => 'Data Manpower Produksi berhasil diperbarui.']);
        } else {
            $stmt = $pdo->prepare("INSERT INTO manpower_prod (nama_mp, kode_operator, role) VALUES (?, ?, ?)");
            $stmt->execute([$nama_mp, $kode_operator, $role]);
            jsonResponse(['success' => true, 'message' => 'Manpower Produksi baru berhasil disimpan.']);
        }
        break;

    case 'import_batch':
        if (!$canEdit) {
            jsonResponse(['success' => false, 'message' => 'Anda tidak memiliki hak akses untuk mengimpor Manpower Produksi!'], 403);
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
            $checkStmt = $pdo->prepare("SELECT id FROM manpower_prod WHERE LOWER(kode_operator) = LOWER(?)");
            $updateStmt = $pdo->prepare("UPDATE manpower_prod SET nama_mp=?, role=? WHERE id=?");
            $insertStmt = $pdo->prepare("INSERT INTO manpower_prod (nama_mp, kode_operator, role) VALUES (?, ?, ?)");

            foreach ($rows as $row) {
                $nama = trim($row['nama_mp'] ?? $row['Nama MP'] ?? $row['Nama Operator'] ?? $row['Nama'] ?? '');
                $kode = trim($row['kode_operator'] ?? $row['Kode Operator'] ?? $row['Kode'] ?? $row['NIK'] ?? '');
                $r = trim($row['role'] ?? $row['Role'] ?? $row['Bagian'] ?? 'injection');

                $rLower = strtolower($r);
                $role = (strpos($rLower, 'asy') !== false || strpos($rLower, 'assy') !== false) ? 'assy' : 'injection';

                if (!$nama || !$kode) {
                    $skipped++;
                    continue;
                }

                $checkStmt->execute([$kode]);
                $existingId = $checkStmt->fetchColumn();

                if ($existingId) {
                    $updateStmt->execute([$nama, $role, $existingId]);
                    $updated++;
                } else {
                    $insertStmt->execute([$nama, $kode, $role]);
                    $imported++;
                }
            }
            $pdo->commit();
            jsonResponse([
                'success' => true,
                'message' => "Import selesai! {$imported} operator baru ditambahkan, {$updated} diperbarui, {$skipped} dilewati.",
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
        $stmt = $pdo->prepare("DELETE FROM manpower_prod WHERE id = ?");
        $stmt->execute([$id]);
        jsonResponse(['success' => true, 'message' => 'Data Manpower Produksi berhasil dihapus.']);
        break;

    default:
        jsonResponse(['success' => false, 'message' => 'Invalid action.'], 400);
}

