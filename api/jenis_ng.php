<?php
// api/jenis_ng.php - Database Jenis NG CRUD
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
        $sql = "SELECT * FROM jenis_ng";
        $params = [];
        if ($search) {
            $sql .= " WHERE nama_ng LIKE ?";
            $params[] = "%{$search}%";
        }
        $sql .= " ORDER BY nama_ng ASC";
        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        jsonResponse(['success' => true, 'data' => $stmt->fetchAll()]);
        break;

    case 'save':
        if (!$canEdit) {
            jsonResponse(['success' => false, 'message' => 'Anda tidak memiliki hak akses untuk mengedit Jenis NG!'], 403);
        }
        $id = !empty($data['id']) ? (int)$data['id'] : null;
        $nama_ng = trim($data['nama_ng'] ?? '');

        if (!$nama_ng) {
            jsonResponse(['success' => false, 'message' => 'Nama Jenis NG wajib diisi!'], 400);
        }

        if ($id) {
            $stmt = $pdo->prepare("UPDATE jenis_ng SET nama_ng=? WHERE id=?");
            $stmt->execute([$nama_ng, $id]);
            jsonResponse(['success' => true, 'message' => 'Jenis NG berhasil diperbarui.']);
        } else {
            $stmt = $pdo->prepare("INSERT INTO jenis_ng (nama_ng) VALUES (?)");
            $stmt->execute([$nama_ng]);
            jsonResponse(['success' => true, 'message' => 'Jenis NG baru berhasil ditambahkan.']);
        }
        break;

    case 'import_batch':
        if (!$canEdit) {
            jsonResponse(['success' => false, 'message' => 'Anda tidak memiliki hak akses untuk mengimpor Jenis NG!'], 403);
        }
        $rows = $data['rows'] ?? [];
        if (!is_array($rows) || empty($rows)) {
            jsonResponse(['success' => false, 'message' => 'Data baris Excel kosong atau format tidak sesuai!'], 400);
        }

        $imported = 0;
        $skipped = 0;

        $pdo->beginTransaction();
        try {
            $checkStmt = $pdo->prepare("SELECT id FROM jenis_ng WHERE LOWER(nama_ng) = LOWER(?)");
            $insertStmt = $pdo->prepare("INSERT INTO jenis_ng (nama_ng) VALUES (?)");

            foreach ($rows as $row) {
                $nama = trim($row['nama_ng'] ?? $row['Nama Jenis NG'] ?? $row['Jenis NG'] ?? $row['Defect'] ?? $row['Nama'] ?? '');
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
                'message' => "Import selesai! {$imported} jenis NG berhasil ditambahkan, {$skipped} dilewati (duplikat/kosong).",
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
        $stmt = $pdo->prepare("DELETE FROM jenis_ng WHERE id = ?");
        $stmt->execute([$id]);
        jsonResponse(['success' => true, 'message' => 'Jenis NG berhasil dihapus.']);
        break;

    default:
        jsonResponse(['success' => false, 'message' => 'Invalid action.'], 400);
}

