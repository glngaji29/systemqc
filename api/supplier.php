<?php
// api/supplier.php - Database Supplier CRUD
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
        $kategori = trim($_GET['kategori'] ?? '');
        $sql = "SELECT * FROM suppliers WHERE 1=1";
        $params = [];
        if ($search) {
            $sql .= " AND (nama_supplier LIKE ? OR kategori LIKE ?)";
            $kw = "%{$search}%";
            $params[] = $kw;
            $params[] = $kw;
        }
        if ($kategori) {
            $sql .= " AND kategori = ?";
            $params[] = $kategori;
        }
        $sql .= " ORDER BY nama_supplier ASC";
        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        jsonResponse(['success' => true, 'data' => $stmt->fetchAll()]);
        break;

    case 'save':
        if (!$canEdit) {
            jsonResponse(['success' => false, 'message' => 'Anda tidak memiliki hak akses untuk mengedit Supplier!'], 403);
        }
        $id = !empty($data['id']) ? (int)$data['id'] : null;
        $nama_supplier = trim($data['nama_supplier'] ?? '');
        $kategori = trim($data['kategori'] ?? 'Material'); // Material, Subpart, Part

        if (!$nama_supplier) {
            jsonResponse(['success' => false, 'message' => 'Nama Supplier wajib diisi!'], 400);
        }

        if ($id) {
            $stmt = $pdo->prepare("UPDATE suppliers SET nama_supplier=?, kategori=? WHERE id=?");
            $stmt->execute([$nama_supplier, $kategori, $id]);
            jsonResponse(['success' => true, 'message' => 'Data Supplier berhasil diperbarui.']);
        } else {
            $stmt = $pdo->prepare("INSERT INTO suppliers (nama_supplier, kategori) VALUES (?, ?)");
            $stmt->execute([$nama_supplier, $kategori]);
            jsonResponse(['success' => true, 'message' => 'Supplier baru berhasil ditambahkan.']);
        }
        break;

    case 'import_batch':
        if (!$canEdit) {
            jsonResponse(['success' => false, 'message' => 'Anda tidak memiliki hak akses untuk mengimpor Supplier!'], 403);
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
            $checkStmt = $pdo->prepare("SELECT id FROM suppliers WHERE LOWER(nama_supplier) = LOWER(?)");
            $updateStmt = $pdo->prepare("UPDATE suppliers SET kategori = ? WHERE id = ?");
            $insertStmt = $pdo->prepare("INSERT INTO suppliers (nama_supplier, kategori) VALUES (?, ?)");

            foreach ($rows as $row) {
                $nama = trim($row['nama_supplier'] ?? $row['Nama Supplier'] ?? $row['Supplier'] ?? $row['Nama'] ?? '');
                $kat = trim($row['kategori'] ?? $row['Kategori'] ?? $row['Kategori Supplier'] ?? 'Material');

                // Standardize category
                $katLower = strtolower($kat);
                if (strpos($katLower, 'sub') !== false) {
                    $kat = 'Subpart';
                } elseif (strpos($katLower, 'mat') !== false) {
                    $kat = 'Material';
                } elseif (strpos($katLower, 'part') !== false) {
                    $kat = 'Part';
                } else {
                    $kat = 'Material';
                }

                if (!$nama) {
                    $skipped++;
                    continue;
                }

                $checkStmt->execute([$nama]);
                $existingId = $checkStmt->fetchColumn();

                if ($existingId) {
                    $updateStmt->execute([$kat, $existingId]);
                    $updated++;
                } else {
                    $insertStmt->execute([$nama, $kat]);
                    $imported++;
                }
            }
            $pdo->commit();
            jsonResponse([
                'success' => true,
                'message' => "Import selesai! {$imported} supplier baru ditambahkan, {$updated} diperbarui, {$skipped} dilewati.",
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
        $stmt = $pdo->prepare("DELETE FROM suppliers WHERE id = ?");
        $stmt->execute([$id]);
        jsonResponse(['success' => true, 'message' => 'Data Supplier berhasil dihapus.']);
        break;

    default:
        jsonResponse(['success' => false, 'message' => 'Invalid action.'], 400);
}

