<?php
// api/part_export.php - Database Part Export CRUD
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
        $sql = "SELECT * FROM parts_export WHERE 1=1";
        $params = [];
        if ($search) {
            $sql .= " AND (kode_part LIKE ? OR nama_part LIKE ? OR nomor_part LIKE ? OR type LIKE ? OR kategori LIKE ?)";
            $kw = "%{$search}%";
            $params = [$kw, $kw, $kw, $kw, $kw];
        }
        $sql .= " ORDER BY nama_part ASC";
        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        jsonResponse(['success' => true, 'data' => $stmt->fetchAll()]);
        break;

    case 'save':
        if (!$canEdit) {
            jsonResponse(['success' => false, 'message' => 'Anda tidak memiliki hak akses untuk mengedit Part Export!'], 403);
        }
        $id = !empty($data['id']) ? (int)$data['id'] : null;
        $nama_part = trim($data['nama_part'] ?? '');
        $nomor_part = trim($data['nomor_part'] ?? '');
        $type = trim($data['type'] ?? '');
        $kategori = trim($data['kategori'] ?? '');
        $status_pengecekan = trim($data['status_pengecekan'] ?? 'Aktif');

        if (!$nama_part || !$nomor_part) {
            jsonResponse(['success' => false, 'message' => 'Nama Part dan Nomor Part wajib diisi!'], 400);
        }

        // Automatic format: "Nama Part | Nomor Part | Type | Kategori"
        $kode_part = "{$nama_part} | {$nomor_part} | {$type} | {$kategori}";

        if ($id) {
            $stmt = $pdo->prepare("UPDATE parts_export SET kode_part=?, nama_part=?, nomor_part=?, type=?, kategori=?, status_pengecekan=? WHERE id=?");
            $stmt->execute([$kode_part, $nama_part, $nomor_part, $type, $kategori, $status_pengecekan, $id]);
            jsonResponse(['success' => true, 'message' => 'Part Export berhasil diperbarui.', 'kode_part' => $kode_part]);
        } else {
            $stmt = $pdo->prepare("INSERT INTO parts_export (kode_part, nama_part, nomor_part, type, kategori, status_pengecekan) VALUES (?, ?, ?, ?, ?, ?)");
            $stmt->execute([$kode_part, $nama_part, $nomor_part, $type, $kategori, $status_pengecekan]);
            jsonResponse(['success' => true, 'message' => 'Part Export baru berhasil ditambahkan.', 'kode_part' => $kode_part]);
        }
        break;

    case 'import_batch':
        if (!$canEdit) {
            jsonResponse(['success' => false, 'message' => 'Anda tidak memiliki hak akses untuk mengimpor Part Export!'], 403);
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
            $checkPartStmt = $pdo->prepare("SELECT id FROM parts_export WHERE LOWER(nomor_part) = LOWER(?)");
            $updatePartStmt = $pdo->prepare("UPDATE parts_export SET kode_part=?, nama_part=?, type=?, kategori=?, status_pengecekan=? WHERE id=?");
            $insertPartStmt = $pdo->prepare("INSERT INTO parts_export (kode_part, nama_part, nomor_part, type, kategori, status_pengecekan) VALUES (?, ?, ?, ?, ?, ?)");

            foreach ($rows as $row) {
                $nama_part = trim($row['nama_part'] ?? $row['Nama Part'] ?? $row['Nama'] ?? '');
                $nomor_part = trim($row['nomor_part'] ?? $row['Nomor Part'] ?? $row['Part Number'] ?? '');
                $type = trim($row['type'] ?? $row['Type'] ?? 'INJECTION');
                $kategori = trim($row['kategori'] ?? $row['Kategori'] ?? 'BODY PARTS');
                $status = trim($row['status_pengecekan'] ?? $row['Status'] ?? 'Aktif');

                if (!$nama_part || !$nomor_part) {
                    $skipped++;
                    continue;
                }

                // Auto format: "Nama Part | Nomor Part | Type | Kategori"
                $kode_part = "{$nama_part} | {$nomor_part} | {$type} | {$kategori}";

                $checkPartStmt->execute([$nomor_part]);
                $existingId = $checkPartStmt->fetchColumn();

                if ($existingId) {
                    $updatePartStmt->execute([$kode_part, $nama_part, $type, $kategori, $status, $existingId]);
                    $updated++;
                } else {
                    $insertPartStmt->execute([$kode_part, $nama_part, $nomor_part, $type, $kategori, $status]);
                    $imported++;
                }
            }
            $pdo->commit();
            jsonResponse([
                'success' => true,
                'message' => "Import selesai! {$imported} part export baru ditambahkan, {$updated} diperbarui, {$skipped} dilewati.",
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
        $stmt = $pdo->prepare("DELETE FROM parts_export WHERE id = ?");
        $stmt->execute([$id]);
        jsonResponse(['success' => true, 'message' => 'Part Export berhasil dihapus.']);
        break;

    default:
        jsonResponse(['success' => false, 'message' => 'Invalid action.'], 400);
}

