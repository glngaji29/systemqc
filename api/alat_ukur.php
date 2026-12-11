
<?php
// api/alat_ukur.php - Database Alat Ukur dan Master Jenis

require_once __DIR__ . '/../config/db.php';

header('Content-Type: application/json; charset=utf-8');

$currentUser = requireAuth($pdo);
$action = $_GET['action'] ?? $_POST['action'] ?? 'list';

$rawInput = file_get_contents('php://input');
$jsonInput = json_decode($rawInput, true) ?: [];
$data = array_merge($_POST, $jsonInput);

$canEdit = isEditorRole($currentUser['role']);

function alatUkurValidateDate($date) {
    if ($date === '' || $date === null) return true;

    $d = DateTime::createFromFormat('Y-m-d', $date);
    return $d && $d->format('Y-m-d') === $date;
}

switch ($action) {

    // =================================
    // LIST JENIS ALAT UKUR
    // =================================
    case 'jenis_list':
        $search = trim($_GET['search'] ?? '');

        $sql = "
            SELECT
                j.id,
                j.nama_jenis,
                j.created_at,
                COUNT(a.id) AS jumlah_alat
            FROM alat_ukur_jenis j
            LEFT JOIN alat_ukur a ON a.jenis_id = j.id
        ";

        $params = [];

        if ($search !== '') {
            $sql .= " WHERE j.nama_jenis LIKE ?";
            $params[] = "%{$search}%";
        }

        $sql .= "
            GROUP BY j.id
            ORDER BY j.nama_jenis ASC
        ";

        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);

        jsonResponse([
            'success' => true,
            'data' => $stmt->fetchAll()
        ]);
        break;

    // =================================
    // TAMBAH / EDIT JENIS
    // =================================
    case 'jenis_save':
        if (!$canEdit) {
            jsonResponse([
                'success' => false,
                'message' => 'Anda tidak memiliki hak akses.'
            ], 403);
        }

        $id = (int)($data['id'] ?? 0);
        $nama = trim($data['nama_jenis'] ?? '');

        if ($nama === '') {
            jsonResponse([
                'success' => false,
                'message' => 'Nama jenis alat ukur wajib diisi.'
            ], 400);
        }

        $check = $pdo->prepare("
            SELECT id FROM alat_ukur_jenis
            WHERE nama_jenis = ? COLLATE NOCASE
              AND id != ?
        ");
        $check->execute([$nama, $id]);

        if ($check->fetchColumn()) {
            jsonResponse([
                'success' => false,
                'message' => 'Jenis alat ukur sudah terdaftar.'
            ], 409);
        }

        if ($id > 0) {
            $stmt = $pdo->prepare("
                UPDATE alat_ukur_jenis
                SET nama_jenis = ?
                WHERE id = ?
            ");
            $stmt->execute([$nama, $id]);

            if ($stmt->rowCount() === 0) {
                $exists = $pdo->prepare(
                    "SELECT id FROM alat_ukur_jenis WHERE id = ?"
                );
                $exists->execute([$id]);

                if (!$exists->fetchColumn()) {
                    jsonResponse([
                        'success' => false,
                        'message' => 'Jenis alat ukur tidak ditemukan.'
                    ], 404);
                }
            }

            jsonResponse([
                'success' => true,
                'message' => 'Jenis alat ukur berhasil diperbarui.'
            ]);
        }

        $stmt = $pdo->prepare("
            INSERT INTO alat_ukur_jenis (nama_jenis)
            VALUES (?)
        ");
        $stmt->execute([$nama]);

        jsonResponse([
            'success' => true,
            'message' => 'Jenis alat ukur berhasil ditambahkan.',
            'id' => $pdo->lastInsertId()
        ]);
        break;

    // =================================
    // HAPUS JENIS
    // =================================
    case 'jenis_delete':
        if (!$canEdit) {
            jsonResponse([
                'success' => false,
                'message' => 'Akses ditolak.'
            ], 403);
        }

        $id = (int)($data['id'] ?? 0);

        $check = $pdo->prepare("
            SELECT COUNT(*) FROM alat_ukur
            WHERE jenis_id = ?
        ");
        $check->execute([$id]);

        if ((int)$check->fetchColumn() > 0) {
            jsonResponse([
                'success' => false,
                'message' => 'Jenis tidak dapat dihapus karena masih memiliki data alat ukur.'
            ], 409);
        }

        $stmt = $pdo->prepare("
            DELETE FROM alat_ukur_jenis WHERE id = ?
        ");
        $stmt->execute([$id]);

        jsonResponse([
            'success' => true,
            'message' => 'Jenis alat ukur berhasil dihapus.'
        ]);
        break;

    // =================================
    // LIST REGISTRASI ALAT UKUR
    // =================================
    case 'list':
        $search = trim($_GET['search'] ?? '');
        $jenisId = (int)($_GET['jenis_id'] ?? 0);

        $sql = "
            SELECT
                a.*,
                j.nama_jenis
            FROM alat_ukur a
            INNER JOIN alat_ukur_jenis j
                ON j.id = a.jenis_id
            WHERE 1=1
        ";

        $params = [];

        if ($jenisId > 0) {
            $sql .= " AND a.jenis_id = ?";
            $params[] = $jenisId;
        }

        if ($search !== '') {
            $sql .= "
                AND (
                    a.nama_alat_ukur LIKE ? OR
                    a.merk LIKE ? OR
                    a.serial_no LIKE ? OR
                    a.kode LIKE ? OR
                    a.dept LIKE ? OR
                    a.pic LIKE ? OR
                    j.nama_jenis LIKE ?
                )
            ";

            $kw = "%{$search}%";

            for ($i = 0; $i < 7; $i++) {
                $params[] = $kw;
            }
        }

        $sql .= "
            ORDER BY j.nama_jenis ASC, a.nama_alat_ukur ASC,
            a.kode ASC
        ";

        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);

        jsonResponse([
            'success' => true,
            'data' => $stmt->fetchAll()
        ]);
        break;

    // =================================
    // DETAIL ALAT UKUR
    // =================================
    case 'detail':
        $id = (int)($_GET['id'] ?? 0);

        $stmt = $pdo->prepare("
            SELECT a.*, j.nama_jenis
            FROM alat_ukur a
            INNER JOIN alat_ukur_jenis j
                ON j.id = a.jenis_id
            WHERE a.id = ?
        ");
        $stmt->execute([$id]);

        $row = $stmt->fetch();

        if (!$row) {
            jsonResponse([
                'success' => false,
                'message' => 'Data alat ukur tidak ditemukan.'
            ], 404);
        }

        jsonResponse([
            'success' => true,
            'data' => $row
        ]);
        break;

    // =================================
    // TAMBAH / EDIT REGISTRASI
    // =================================
    case 'save':
        if (!$canEdit) {
            jsonResponse([
                'success' => false,
                'message' => 'Anda tidak memiliki hak akses untuk mengedit Alat Ukur.'
            ], 403);
        }

        $id = (int)($data['id'] ?? 0);
        $jenisId = (int)($data['jenis_id'] ?? 0);

        $nama = trim($data['nama_alat_ukur'] ?? '');
        $merk = trim($data['merk'] ?? '');
        $serial = trim($data['serial_no'] ?? '');
        $dateReg = trim($data['date_reg'] ?? '');
        $kode = trim($data['kode'] ?? '');
        $dept = trim($data['dept'] ?? '');
        $pic = trim($data['pic'] ?? '');
        $ketelitian = trim($data['ketelitian'] ?? '');
        $penyimpangan = trim($data['std_penyimpangan'] ?? '');

        $layak = trim($data['status_layak_pakai'] ?? 'Ya');
        $kalibrasi = trim($data['status_kalibrasi'] ?? 'Tidak');

        if (
            $jenisId <= 0 ||
            $nama === '' ||
            $kode === ''
        ) {
            jsonResponse([
                'success' => false,
                'message' => 'Jenis alat ukur, Nama Alat Ukur, dan Kode wajib diisi.'
            ], 400);
        }

        if (!in_array($layak, ['Ya', 'Tidak'], true)) {
            jsonResponse([
                'success' => false,
                'message' => 'Status Layak Pakai hanya boleh Ya atau Tidak.'
            ], 400);
        }

        if (!in_array($kalibrasi, ['Ya', 'Tidak'], true)) {
            jsonResponse([
                'success' => false,
                'message' => 'Status Kalibrasi hanya boleh Ya atau Tidak.'
            ], 400);
        }

        if (!alatUkurValidateDate($dateReg)) {
            jsonResponse([
                'success' => false,
                'message' => 'Format Date Reg harus YYYY-MM-DD.'
            ], 400);
        }

        $jenisCheck = $pdo->prepare("
            SELECT id FROM alat_ukur_jenis WHERE id = ?
        ");
        $jenisCheck->execute([$jenisId]);

        if (!$jenisCheck->fetchColumn()) {
            jsonResponse([
                'success' => false,
                'message' => 'Jenis alat ukur tidak ditemukan.'
            ], 400);
        }

        $duplicate = $pdo->prepare("
            SELECT id FROM alat_ukur
            WHERE LOWER(kode) = LOWER(?)
              AND id != ?
        ");
        $duplicate->execute([$kode, $id]);

        if ($duplicate->fetchColumn()) {
            jsonResponse([
                'success' => false,
                'message' => 'Kode alat ukur sudah digunakan.'
            ], 409);
        }

        if ($id > 0) {
            $stmt = $pdo->prepare("
                UPDATE alat_ukur SET
                    jenis_id = ?,
                    nama_alat_ukur = ?,
                    merk = ?,
                    serial_no = ?,
                    date_reg = ?,
                    kode = ?,
                    dept = ?,
                    pic = ?,
                    ketelitian = ?,
                    std_penyimpangan = ?,
                    status_layak_pakai = ?,
                    status_kalibrasi = ?
                WHERE id = ?
            ");

            $stmt->execute([
                $jenisId, $nama, $merk, $serial,
                $dateReg ?: null, $kode, $dept, $pic,
                $ketelitian, $penyimpangan,
                $layak, $kalibrasi, $id
            ]);

            $exists = $pdo->prepare(
                "SELECT id FROM alat_ukur WHERE id = ?"
            );
            $exists->execute([$id]);

            if (!$exists->fetchColumn()) {
                jsonResponse([
                    'success' => false,
                    'message' => 'Data alat ukur tidak ditemukan.'
                ], 404);
            }

            jsonResponse([
                'success' => true,
                'message' => 'Data alat ukur berhasil diperbarui.'
            ]);
        }

        $stmt = $pdo->prepare("
            INSERT INTO alat_ukur (
                jenis_id,
                nama_alat_ukur,
                merk,
                serial_no,
                date_reg,
                kode,
                dept,
                pic,
                ketelitian,
                std_penyimpangan,
                status_layak_pakai,
                status_kalibrasi
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ");

        $stmt->execute([
            $jenisId, $nama, $merk, $serial,
            $dateReg ?: null, $kode, $dept, $pic,
            $ketelitian, $penyimpangan,
            $layak, $kalibrasi
        ]);

        jsonResponse([
            'success' => true,
            'message' => 'Data alat ukur berhasil ditambahkan.',
            'id' => $pdo->lastInsertId()
        ]);
        break;

    // =================================
    // HAPUS REGISTRASI ALAT UKUR
    // =================================
    case 'delete':
        if (!$canEdit) {
            jsonResponse([
                'success' => false,
                'message' => 'Akses ditolak.'
            ], 403);
        }

        $id = (int)($data['id'] ?? 0);

        $stmt = $pdo->prepare(
            "DELETE FROM alat_ukur WHERE id = ?"
        );
        $stmt->execute([$id]);

        if ($stmt->rowCount() === 0) {
            jsonResponse([
                'success' => false,
                'message' => 'Data alat ukur tidak ditemukan.'
            ], 404);
        }

        jsonResponse([
            'success' => true,
            'message' => 'Data alat ukur berhasil dihapus.'
        ]);
        break;

    // =================================
    // IMPORT BATCH ALAT UKUR
    // =================================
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
            $jenisFind = $pdo->prepare("
                SELECT id FROM alat_ukur_jenis
                WHERE nama_jenis = ? COLLATE NOCASE
            ");

            $duplicate = $pdo->prepare("
                SELECT id FROM alat_ukur
                WHERE LOWER(kode) = LOWER(?)
            ");

            $insert = $pdo->prepare("
                INSERT INTO alat_ukur (
                    jenis_id,
                    nama_alat_ukur,
                    merk,
                    serial_no,
                    date_reg,
                    kode,
                    dept,
                    pic,
                    ketelitian,
                    std_penyimpangan,
                    status_layak_pakai,
                    status_kalibrasi
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ");

            foreach ($rows as $row) {
                $jenis = trim($row['jenis'] ?? $row['Jenis'] ?? $row['Nama Jenis'] ?? '');
                $nama = trim($row['nama_alat_ukur'] ?? $row['Nama Alat Ukur'] ?? '');
                $merk = trim($row['merk'] ?? $row['Merk'] ?? '');
                $serial = trim($row['serial_no'] ?? $row['Serial No.'] ?? '');
                $dateReg = trim($row['date_reg'] ?? $row['Date Reg'] ?? '');
                $kode = trim($row['kode'] ?? $row['Kode'] ?? '');
                $dept = trim($row['dept'] ?? $row['Dept'] ?? '');
                $pic = trim($row['pic'] ?? $row['PIC'] ?? '');
                $ketelitian = trim($row['ketelitian'] ?? $row['Ketelitian'] ?? '');
                $penyimpangan = trim($row['std_penyimpangan'] ?? $row['Std Penyimpangan'] ?? '');
                $layak = trim($row['status_layak_pakai'] ?? $row['Status Layak Pakai'] ?? 'Ya');
                $kalibrasi = trim($row['status_kalibrasi'] ?? $row['Status Kalibrasi'] ?? 'Tidak');

                if (
                    $jenis === '' || $nama === '' || $kode === '' ||
                    !in_array($layak, ['Ya', 'Tidak'], true) ||
                    !in_array($kalibrasi, ['Ya', 'Tidak'], true) ||
                    !alatUkurValidateDate($dateReg)
                ) {
                    $skipped++;
                    continue;
                }

                $jenisFind->execute([$jenis]);
                $jenisId = $jenisFind->fetchColumn();

                if (!$jenisId) {
                    $skipped++;
                    continue;
                }

                $duplicate->execute([$kode]);

                if ($duplicate->fetchColumn()) {
                    $skipped++;
                    continue;
                }

                $insert->execute([
                    $jenisId, $nama, $merk, $serial,
                    $dateReg ?: null, $kode, $dept, $pic,
                    $ketelitian, $penyimpangan,
                    $layak, $kalibrasi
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
