
<?php
// api/consumable.php - Database Consumable CRUD

require_once __DIR__ . '/../config/db.php';

header('Content-Type: application/json; charset=utf-8');

$currentUser = requireAuth($pdo);
$action = $_GET['action'] ?? $_POST['action'] ?? 'list';

$rawInput = file_get_contents('php://input');
$jsonInput = json_decode($rawInput, true) ?: [];
$data = array_merge($_POST, $jsonInput);

$canEdit = isEditorRole($currentUser['role']);

$allowedTypes = ['Consumable', 'ATK', 'Alat Ukur'];

$pdo->exec("
    CREATE TABLE IF NOT EXISTS code_sequences (
        prefix TEXT PRIMARY KEY,
        last_number INTEGER NOT NULL DEFAULT 0
    )
");

function generateConsumableCode($pdo, $type) {
    $settings = [
        'Consumable' => ['prefix' => 'C', 'format' => 'C%02d'],
        'Alat Ukur'  => ['prefix' => 'AU', 'format' => 'AU%02d'],
        'ATK'        => ['prefix' => 'ATK', 'format' => 'ATK-%02d']
    ];

    if (!isset($settings[$type])) {
        throw new RuntimeException('Type tidak valid untuk pembuatan kode.');
    }

    $prefix = $settings[$type]['prefix'];
    $seq = $pdo->prepare("SELECT last_number FROM code_sequences WHERE prefix = ?");
    $seq->execute([$prefix]);
    $lastNumber = $seq->fetchColumn();

    if ($lastNumber === false) {
        $maxNumber = 0;
        $tables = ($prefix === 'AU') ? ['consumables', 'alat_ukur'] : ['consumables'];

        foreach ($tables as $table) {
            try {
                $codes = $pdo->query("SELECT kode FROM {$table}")->fetchAll(PDO::FETCH_COLUMN);
                foreach ($codes as $existingCode) {
                    if (preg_match('/^' . preg_quote($prefix, '/') . '-?(\\d+)$/i', trim((string)$existingCode), $match)) {
                        $maxNumber = max($maxNumber, (int)$match[1]);
                    }
                }
            } catch (PDOException $e) {
                // Abaikan jika tabel alat_ukur belum tersedia.
            }
        }

        $insertSeq = $pdo->prepare(
            "INSERT OR IGNORE INTO code_sequences (prefix, last_number) VALUES (?, ?)"
        );
        $insertSeq->execute([$prefix, $maxNumber]);
    }

    $update = $pdo->prepare("
        UPDATE code_sequences
        SET last_number = last_number + 1
        WHERE prefix = ?
    ");
    $update->execute([$prefix]);

    $get = $pdo->prepare("SELECT last_number FROM code_sequences WHERE prefix = ?");
    $get->execute([$prefix]);
    $nextNumber = (int)$get->fetchColumn();

    return sprintf($settings[$type]['format'], $nextNumber);
}

function consumableUploadPhoto($file) {
    if (!isset($file) || $file['error'] === UPLOAD_ERR_NO_FILE) {
        return null;
    }

    if ($file['error'] !== UPLOAD_ERR_OK) {
        throw new RuntimeException('Upload foto gagal. Kode error: ' . $file['error']);
    }

    if ($file['size'] > 5 * 1024 * 1024) {
        throw new RuntimeException('Ukuran foto maksimal 5 MB.');
    }

    $finfo = new finfo(FILEINFO_MIME_TYPE);
    $mime = $finfo->file($file['tmp_name']);

    $allowed = [
        'image/jpeg' => 'jpg',
        'image/png'  => 'png',
        'image/webp' => 'webp'
    ];

    if (!isset($allowed[$mime])) {
        throw new RuntimeException('Format foto harus JPG, PNG, atau WEBP.');
    }

    $baseDir = dirname(__DIR__);
    $uploadDir = $baseDir . '/uploads/consumables/';

    if (!is_dir($uploadDir) &&
        !mkdir($uploadDir, 0755, true) &&
        !is_dir($uploadDir)) {
        throw new RuntimeException('Folder upload tidak dapat dibuat.');
    }

    $fileName = bin2hex(random_bytes(16)) . '.' . $allowed[$mime];
    $destination = $uploadDir . $fileName;

    if (!move_uploaded_file($file['tmp_name'], $destination)) {
        throw new RuntimeException('Foto gagal disimpan.');
    }

    return 'uploads/consumables/' . $fileName;
}

function consumableDeletePhoto($relativePath) {
    if (!$relativePath) return;

    $baseDir = realpath(dirname(__DIR__));
    $fullPath = realpath(dirname(__DIR__) . '/' . $relativePath);

    if (
        $fullPath &&
        $baseDir &&
        strpos($fullPath, $baseDir . DIRECTORY_SEPARATOR . 'uploads' . DIRECTORY_SEPARATOR . 'consumables' . DIRECTORY_SEPARATOR) === 0 &&
        is_file($fullPath)
    ) {
        unlink($fullPath);
    }
}

switch ($action) {

    // =========================
    // LIST DATA
    // =========================
    case 'list':
        $search = trim($_GET['search'] ?? '');
        $type = trim($_GET['type'] ?? '');

        $sql = "SELECT * FROM consumables WHERE 1=1";
        $params = [];

        if ($search !== '') {
            $sql .= " AND (
                kode LIKE ? OR
                item LIKE ? OR
                merk LIKE ?
            )";
            $kw = "%{$search}%";
            array_push($params, $kw, $kw, $kw);
        }

        if ($type !== '') {
            $sql .= " AND type = ?";
            $params[] = $type;
        }

        $sql .= " ORDER BY item ASC";

        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);

        jsonResponse([
            'success' => true,
            'data' => $stmt->fetchAll()
        ]);
        break;

    // =========================
    // DETAIL DATA
    // =========================
    case 'detail':
        $id = (int)($_GET['id'] ?? 0);

        $stmt = $pdo->prepare(
            "SELECT * FROM consumables WHERE id = ?"
        );
        $stmt->execute([$id]);
        $row = $stmt->fetch();

        if (!$row) {
            jsonResponse([
                'success' => false,
                'message' => 'Data Consumable tidak ditemukan.'
            ], 404);
        }

        jsonResponse([
            'success' => true,
            'data' => $row
        ]);
        break;

    // =========================
    // SAVE / UPDATE
    // =========================
    case 'save':
        if (!$canEdit) {
            jsonResponse([
                'success' => false,
                'message' => 'Anda tidak memiliki hak akses untuk mengedit Consumable!'
            ], 403);
        }

        $id = !empty($data['id']) ? (int)$data['id'] : null;
        $kode = '';
        $item = trim($data['item'] ?? '');
        $merk = trim($data['merk'] ?? '');
        $type = trim($data['type'] ?? '');
        $uom = trim($data['uom'] ?? '');
        $hargaInput = trim((string)($data['harga'] ?? '0'));

        if ($item === '' || $type === '' || $uom === '') {
            jsonResponse([
                'success' => false,
                'message' => 'Item, Type, dan UoM wajib diisi!'
            ], 400);
        }

        if (!in_array($type, $allowedTypes, true)) {
            jsonResponse([
                'success' => false,
                'message' => 'Type harus Consumable, ATK, atau Alat Ukur.'
            ], 400);
        }

        $hargaNormalized = str_replace(',', '.', $hargaInput);

        if (!is_numeric($hargaNormalized) || (float)$hargaNormalized < 0) {
            jsonResponse([
                'success' => false,
                'message' => 'Harga harus berupa angka nol atau lebih.'
            ], 400);
        }

        $harga = (float)$hargaNormalized;

        $oldPhoto = '';

        if ($id) {
            $oldStmt = $pdo->prepare(
                "SELECT kode, lampiran FROM consumables WHERE id = ?"
            );
            $oldStmt->execute([$id]);
            $oldData = $oldStmt->fetch();

            if (!$oldData) {
                jsonResponse([
                    'success' => false,
                    'message' => 'Data Consumable tidak ditemukan.'
                ], 404);
            }

            // Kode lama tidak berubah ketika data diedit.
            $kode = $oldData['kode'];
            $oldPhoto = $oldData['lampiran'];
        }

        try {
            $newPhoto = consumableUploadPhoto($_FILES['lampiran'] ?? null);
            $photoPath = $newPhoto ?: ($oldPhoto ?: '');

            if ($id) {
                $stmt = $pdo->prepare("
                    UPDATE consumables
                    SET kode = ?, item = ?, merk = ?, type = ?,
                        uom = ?, harga = ?, lampiran = ?
                    WHERE id = ?
                ");

                $stmt->execute([
                    $kode, $item, $merk, $type,
                    $uom, $harga, $photoPath, $id
                ]);

                if ($newPhoto && $oldPhoto) {
                    consumableDeletePhoto($oldPhoto);
                }

                jsonResponse([
                    'success' => true,
                    'message' => 'Data Consumable berhasil diperbarui.'
                ]);
} else {
    $kode = generateConsumableCode($pdo, $type);

    $stmt = $pdo->prepare("
        INSERT INTO consumables
        (kode, item, merk, type, uom, harga, lampiran)
        VALUES (?, ?, ?, ?, ?, ?, ?)
    ");

    $stmt->execute([
        $kode, $item, $merk, $type,
        $uom, $harga, $photoPath
    ]);

    jsonResponse([
        'success' => true,
        'message' => 'Data berhasil ditambahkan dengan kode ' . $kode,
        'kode' => $kode,
        'id' => $pdo->lastInsertId()
    ]);
}

        } catch (PDOException $e) {
            if (isset($newPhoto) && $newPhoto) {
                consumableDeletePhoto($newPhoto);
            }

            if (strpos($e->getMessage(), 'UNIQUE') !== false) {
                jsonResponse([
                    'success' => false,
                    'message' => 'Kode Consumable sudah terdaftar.'
                ], 409);
            }

            jsonResponse([
                'success' => false,
                'message' => 'Gagal menyimpan data Consumable.'
            ], 500);

        } catch (Throwable $e) {
            jsonResponse([
                'success' => false,
                'message' => $e->getMessage()
            ], 400);
        }
        break;

    // =========================
    // DELETE
    // =========================
    case 'delete':
        if (!$canEdit) {
            jsonResponse([
                'success' => false,
                'message' => 'Akses ditolak.'
            ], 403);
        }

        $id = (int)($data['id'] ?? 0);

        if ($id <= 0) {
            jsonResponse([
                'success' => false,
                'message' => 'ID tidak valid.'
            ], 400);
        }

        $stmt = $pdo->prepare(
            "SELECT lampiran FROM consumables WHERE id = ?"
        );
        $stmt->execute([$id]);
        $photo = $stmt->fetchColumn();

        if ($photo === false) {
            jsonResponse([
                'success' => false,
                'message' => 'Data tidak ditemukan.'
            ], 404);
        }

        $delete = $pdo->prepare(
            "DELETE FROM consumables WHERE id = ?"
        );
        $delete->execute([$id]);

        if ($photo) {
            consumableDeletePhoto($photo);
        }

        jsonResponse([
            'success' => true,
            'message' => 'Data Consumable berhasil dihapus.'
        ]);
        break;

    // =========================
    // IMPORT BATCH
    // =========================
    case 'import_batch':
        if (!$canEdit) {
            jsonResponse([
                'success' => false,
                'message' => 'Akses import ditolak.'
            ], 403);
        }

        $rows = $data['rows'] ?? [];

        if (!is_array($rows) || empty($rows)) {
            jsonResponse([
                'success' => false,
                'message' => 'Data Excel kosong.'
            ], 400);
        }

        if (count($rows) > 5000) {
            jsonResponse([
                'success' => false,
                'message' => 'Maksimal 5.000 baris per import.'
            ], 400);
        }

        $imported = 0;
        $skipped = 0;

        $pdo->beginTransaction();

        try {
            $insert = $pdo->prepare("
                INSERT INTO consumables
                (kode, item, merk, type, uom, harga)
                VALUES (?, ?, ?, ?, ?, ?)
            ");

            foreach ($rows as $row) {
                $item = trim($row['item'] ?? $row['Item'] ?? '');
                $merk = trim($row['merk'] ?? $row['Merk'] ?? '');
                $type = trim($row['type'] ?? $row['Type'] ?? '');
                $uom = trim($row['uom'] ?? $row['UoM'] ?? '');
                $hargaRaw = trim((string)($row['harga'] ?? $row['Harga'] ?? '0'));

// Hilangkan Rp, spasi, dan karakter selain angka
$hargaRaw = preg_replace('/[^0-9]/', '', $hargaRaw);

$harga = $hargaRaw === '' ? 0 : (float)$hargaRaw;

                if (
    $item === '' ||
    $type === '' ||
    $uom === '' ||
    !in_array($type, $allowedTypes, true) ||
    $harga < 0
) {
    $skipped++;
    continue;
}

                $kode = generateConsumableCode($pdo, $type);

                $insert->execute([
                    $kode,
                    $item,
                    $merk,
                    $type,
                    $uom,
                    $harga
                ]);

                $imported++;
            }

            $pdo->commit();

            jsonResponse([
                'success' => true,
                'message' => "Import selesai: {$imported} data ditambahkan, {$skipped} dilewati.",
                'imported' => $imported,
                'skipped' => $skipped
            ]);

        } catch (Throwable $e) {
            $pdo->rollBack();

            jsonResponse([
                'success' => false,
                'message' => 'Import gagal. Tidak ada data yang disimpan.'
            ], 500);
        }
        break;

    default:
        jsonResponse([
            'success' => false,
            'message' => 'Action tidak dikenal.'
        ], 400);
}
