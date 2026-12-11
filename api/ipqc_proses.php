<?php
// api/ipqc_proses.php - Laporan Harian IPQC Proses (Mesin MC 01-35)
require_once __DIR__ . '/../config/db.php';

header('Content-Type: application/json; charset=utf-8');

$currentUser = requireAuth($pdo);
$action = $_GET['action'] ?? $_POST['action'] ?? 'get_grid';

$rawInput = file_get_contents('php://input');
$jsonInput = json_decode($rawInput, true) ?: [];
$data = array_merge($_POST, $jsonInput);

$isPrivileged = in_array($currentUser['role'], ['Admin', 'Leader QC', 'QA', 'QT', 'Kabag']);
$canEdit = in_array($currentUser['role'], ['Admin', 'Leader QC', 'QA', 'QT', 'IPQC']);

switch ($action) {
    case 'get_grid':
        // Date handling:
        // Rule: "Data yang sudah diisi oleh MP QC tidak dapat dilihat lagi pada esok hari nya"
        $today = date('Y-m-d');
        if ($isPrivileged) {
            $selectedDate = !empty($_GET['tanggal']) ? $_GET['tanggal'] : $today;
        } else {
            // Operator MP QC can only view today's active checking grid
            $selectedDate = $today;
        }

        // Determine list of MCs
        // If regular QC, start with their assigned MCs from database Manpower QC
        $assignedMcs = is_array($currentUser['line_mc']) ? $currentUser['line_mc'] : [];
        if ($isPrivileged || empty($assignedMcs)) {
            // By default MC 01 - 35
            $allMcs = array_map(fn($i) => sprintf("MC %02d", $i), range(1, 35));
            $baseMcs = $allMcs;
        } else {
            $baseMcs = $assignedMcs;
        }

        // Fetch all part records recorded on this date
        $stmt = $pdo->prepare("
            SELECT ip.*, pr.kode_part, pr.nama_part, pr.nomor_part, pr.type, pr.kode_mold, c.nama_customer,
                   mp.nama_mp as prod_nama, mp.kode_operator, u.nama_mp as qc_nama, u.stamp as qc_stamp,
                   (SELECT id FROM ird_items WHERE item_id = ip.kode_part_id AND LOWER(tipe_ird) = 'process' AND status = 'Aktif' ORDER BY id DESC LIMIT 1) as master_ird_id
            FROM ipqc_proses ip
            JOIN parts_reguler pr ON ip.kode_part_id = pr.id
            LEFT JOIN customers c ON pr.customer_id = c.id
            LEFT JOIN manpower_prod mp ON ip.mp_prod_id = mp.id
            LEFT JOIN users u ON ip.mp_qc_id = u.id
            WHERE ip.tanggal = ?
            ORDER BY ip.id ASC
        ");
        $stmt->execute([$selectedDate]);
        $rows = $stmt->fetchAll();

        // Organize parts by MC number
        $partsByMc = [];
        $recordedMcs = [];
        foreach ($rows as $row) {
            $mc = $row['mc_number'];
            $recordedMcs[$mc] = true;
            $row['validation_data'] = json_decode($row['validation_data'] ?: '{}', true);
            $row['periode_awal'] = json_decode($row['periode_awal'] ?: '{}', true);
            $row['periode_tengah'] = json_decode($row['periode_tengah'] ?: '{}', true);
            $row['periode_akhir'] = json_decode($row['periode_akhir'] ?: '{}', true);
            $row['temuan_ng'] = json_decode($row['temuan_ng'] ?: '[]', true);
            $row['ird_results'] = json_decode($row['ird_results'] ?: '[]', true);
            $partsByMc[$mc][] = $row;
        }

        // Merge MCs: base MCs + any extra MC recorded in database for this date
        $combinedMcs = array_values(array_unique(array_merge($baseMcs, array_keys($recordedMcs))));
        usort($combinedMcs, function ($a, $b) {
            $parseMc = function ($s) {
                if (preg_match('/^MC[\s\-]*(\d+)(?:\s*([A-Z0-9\-]+))?/i', trim($s), $m)) {
                    return [(int)$m[1], strtoupper(trim($m[2] ?? '')), $s];
                }
                return [999999, strtoupper($s), $s];
            };
            $pa = $parseMc($a);
            $pb = $parseMc($b);
            if ($pa[0] !== $pb[0]) return $pa[0] <=> $pb[0];
            if ($pa[1] !== $pb[1]) return strcmp($pa[1], $pb[1]);
            return strcmp($pa[2], $pb[2]);
        });

        // Build grid item for each MC
        $grid = [];
        foreach ($combinedMcs as $mc) {
            $parts = $partsByMc[$mc] ?? [];
            
            // Determine Color Status:
            // Putih (uninspected): 0 parts checked
            // Kuning (in_progress): parts exist, but periods (awal, tengah, akhir) not fully filled or Open
            // Hijau (completed): all periods filled OR status is Close
            $statusColor = 'white'; // default
            if (count($parts) > 0) {
                $allCompleted = true;
                foreach ($parts as $p) {
                    if ($p['status'] === 'Close') {
                        continue;
                    }
                    $hasAwal = !empty($p['periode_awal']['qty']) && !empty($p['periode_awal']['timestamp']);
                    $hasTengah = !empty($p['periode_tengah']['qty']) && !empty($p['periode_tengah']['timestamp']);
                    $hasAkhir = !empty($p['periode_akhir']['qty']) && !empty($p['periode_akhir']['timestamp']);

                    if (!($hasAwal && $hasTengah && $hasAkhir)) {
                        $allCompleted = false;
                        break;
                    }
                }
                $statusColor = $allCompleted ? 'green' : 'yellow';
            }

            $grid[] = [
                'mc_number' => $mc,
                'status_color' => $statusColor, // 'white', 'yellow', 'green'
                'total_parts' => count($parts),
                'parts' => $parts
            ];
        }

        jsonResponse([
            'success' => true,
            'date' => $selectedDate,
            'is_today' => ($selectedDate === $today),
            'grid' => $grid
        ]);
        break;

    case 'get_next_validation_no':
    $mc_number = trim($_GET['mc_number'] ?? '');
    $month = (int)date('m');
    $year = (int)date('Y');

    if (!$mc_number) {
        jsonResponse([
            'success' => false,
            'message' => 'Nomor MC wajib dikirim.'
        ], 400);
    }

    $stmt = $pdo->prepare("
        SELECT validation_data
        FROM ipqc_proses
        WHERE has_validation = 1
          AND mc_number = ?
          AND strftime('%m', tanggal) = ?
          AND strftime('%Y', tanggal) = ?
    ");
    $stmt->execute([
        $mc_number,
        sprintf('%02d', $month),
        (string)$year
    ]);

    $rows = $stmt->fetchAll(PDO::FETCH_COLUMN);
    $maxSeq = 0;

    foreach ($rows as $vdJson) {
        $vd = json_decode($vdJson, true);
        $no = $vd['no_validasi'] ?? '';

        if (preg_match('/^(\d{3})\/MC\d{2}\/VALIDQC\//', $no, $match)) {
            $seq = (int)$match[1];
            if ($seq > $maxSeq) {
                $maxSeq = $seq;
            }
        }
    }

    $bulanRomawi = [
        1 => 'I', 2 => 'II', 3 => 'III', 4 => 'IV',
        5 => 'V', 6 => 'VI', 7 => 'VII', 8 => 'VIII',
        9 => 'IX', 10 => 'X', 11 => 'XI', 12 => 'XII'
    ];

    $nextSeq = $maxSeq + 1;
    $noValidasi = sprintf(
        "%03d/%s/VALIDQC/%s/%d",
        $nextSeq,
        str_replace(' ', '', $mc_number),
        $bulanRomawi[$month],
        $year
    );

    jsonResponse([
        'success' => true,
        'no_validasi' => $noValidasi
    ]);
    break;

case 'save_part':
    case 'save_parts':
        if (!$canEdit) {
            jsonResponse([
                'success' => false,
                'message' => 'Anda tidak memiliki wewenang untuk menyimpan data IPQC!'
            ], 403);
        }

        $partsToSave = ($action === 'save_parts' && isset($data['parts']) && is_array($data['parts']))
            ? $data['parts']
            : [$data];

        if (empty($partsToSave)) {
            jsonResponse([
                'success' => false,
                'message' => 'Tidak ada data part yang akan disimpan.'
            ], 400);
        }

        $idempotencyKey = $data['idempotency_token'] ?? '';
        if ($idempotencyKey && isset($_SESSION['last_ipqc_token']) && $_SESSION['last_ipqc_token'] === $idempotencyKey) {
            jsonResponse([
                'success' => false,
                'message' => 'Permintaan penyimpanan duplikat berhasil dicegah.'
            ], 429);
        }

        // Validasi seluruh part sebelum penyimpanan
        foreach ($partsToSave as $index => $part) {
            if (empty($part['mc_number']) || empty($part['kode_part_id'])) {
                jsonResponse([
                    'success' => false,
                    'message' => 'Kode Part wajib dipilih pada Part ke-' . ($index + 1) . '.'
                ], 400);
            }
        }

        $savedIds = [];
        try {
            $pdo->beginTransaction();

            foreach ($partsToSave as $part) {
                $id = !empty($part['id']) ? (int)$part['id'] : null;
                $tanggal = !empty($part['tanggal']) ? $part['tanggal'] : date('Y-m-d');
                $mc_number = trim($part['mc_number'] ?? '');
                $kode_part_id = (int)($part['kode_part_id'] ?? 0);
                $no_lot = trim($part['no_lot'] ?? '');
                $mp_prod_id = !empty($part['mp_prod_id']) ? (int)$part['mp_prod_id'] : null;
                $mp_qc_id = $currentUser['id'];

                $has_validation = !empty($part['has_validation']) ? 1 : 0;
                $valArr = is_array($part['validation_data'] ?? null)
                    ? $part['validation_data']
                    : (json_decode($part['validation_data'] ?? '{}', true) ?: []);

                if ($has_validation) {
                    $existingVal = [];
                    if ($partId) {
                        $evStmt = $pdo->prepare("SELECT validation_data FROM ipqc_proses WHERE id = ?");
                        $evStmt->execute([$partId]);
                        $existingVal = json_decode($evStmt->fetchColumn() ?: '{}', true) ?: [];
                    }
                    $valArr['dibuat_by'] = $currentUser['nama_mp'] ?? '';
                    $valArr['dibuat_ttd'] = $currentUser['ttd_photo'] ?? '';
                    $valArr['dibuat_at'] = $existingVal['dibuat_at'] ?? date('Y-m-d H:i:s');

                    if (($existingVal['diketahui_status'] ?? '') === 'approved') {
                        $valArr['diketahui_status'] = 'approved';
                        $valArr['diketahui_by'] = $existingVal['diketahui_by'] ?? '';
                        $valArr['diketahui_ttd'] = $existingVal['diketahui_ttd'] ?? '';
                        $valArr['diketahui_at'] = $existingVal['diketahui_at'] ?? '';
                        $valArr['diketahui_note'] = '';
                    } else {
                        $stabFinished = !empty($valArr['kestabilan_data']['waktu_selesai'] ?? '');
                        $reqStatus = $valArr['diketahui_status'] ?? '';
                        $valArr['diketahui_status'] = ($stabFinished || $reqStatus === 'pending_leader') ? 'pending_leader' : 'in_progress';
                        $valArr['diketahui_by'] = '';
                        $valArr['diketahui_ttd'] = '';
                        $valArr['diketahui_at'] = '';
                        $valArr['diketahui_note'] = '';
                    }
                }
                $validation_data = json_encode($valArr, JSON_UNESCAPED_UNICODE);

                $periode_awal = $part['periode_awal'] ?? [];
                if (!empty($periode_awal['qty']) && !empty($periode_awal['no_box']) && empty($periode_awal['timestamp'])) {
                    $periode_awal['timestamp'] = date('H:i:s');
                }

                $periode_tengah = $part['periode_tengah'] ?? [];
                if (!empty($periode_tengah['qty']) && !empty($periode_tengah['no_box']) && empty($periode_tengah['timestamp'])) {
                    $periode_tengah['timestamp'] = date('H:i:s');
                }

                $periode_akhir = $part['periode_akhir'] ?? [];
                if (!empty($periode_akhir['qty']) && !empty($periode_akhir['no_box']) && empty($periode_akhir['timestamp'])) {
                    $periode_akhir['timestamp'] = date('H:i:s');
                }

                $temuan_ng = is_array($part['temuan_ng'] ?? null)
                    ? json_encode($part['temuan_ng'], JSON_UNESCAPED_UNICODE)
                    : ($part['temuan_ng'] ?? '[]');

                $informasi_problem = trim($part['informasi_problem'] ?? '');
                $tindakan = trim($part['tindakan'] ?? '');
                $status = trim($part['status'] ?? 'Open');
                $alasan_close = trim($part['alasan_close'] ?? '');

                $ird_id = !empty($part['ird_id']) ? (int)$part['ird_id'] : null;
                $ird_results = is_array($part['ird_results'] ?? null)
                    ? json_encode($part['ird_results'], JSON_UNESCAPED_UNICODE)
                    : ($part['ird_results'] ?? '[]');
                $ird_overall_judgment = trim($part['ird_overall_judgment'] ?? 'OK');

                if ($id) {
                    $stmt = $pdo->prepare("
                        UPDATE ipqc_proses SET
                            tanggal=?, mc_number=?, kode_part_id=?, no_lot=?, mp_prod_id=?,
                            has_validation=?, validation_data=?,
                            periode_awal=?, periode_tengah=?, periode_akhir=?,
                            temuan_ng=?, informasi_problem=?, tindakan=?, status=?, alasan_close=?,
                            ird_id=?, ird_results=?, ird_overall_judgment=?
                        WHERE id=?
                    ");
                    $stmt->execute([
                        $tanggal, $mc_number, $kode_part_id, $no_lot, $mp_prod_id,
                        $has_validation, $validation_data,
                        json_encode($periode_awal, JSON_UNESCAPED_UNICODE),
                        json_encode($periode_tengah, JSON_UNESCAPED_UNICODE),
                        json_encode($periode_akhir, JSON_UNESCAPED_UNICODE),
                        $temuan_ng, $informasi_problem, $tindakan, $status, $alasan_close,
                        $ird_id, $ird_results, $ird_overall_judgment,
                        $id
                    ]);
                    $savedIds[] = $id;
                } else {
                    $stmt = $pdo->prepare("
                        INSERT INTO ipqc_proses (
                            tanggal, mc_number, kode_part_id, no_lot, mp_prod_id, mp_qc_id,
                            has_validation, validation_data,
                            periode_awal, periode_tengah, periode_akhir,
                            temuan_ng, informasi_problem, tindakan, status, alasan_close,
                            ird_id, ird_results, ird_overall_judgment
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    ");
                    $stmt->execute([
                        $tanggal, $mc_number, $kode_part_id, $no_lot, $mp_prod_id, $mp_qc_id,
                        $has_validation, $validation_data,
                        json_encode($periode_awal, JSON_UNESCAPED_UNICODE),
                        json_encode($periode_tengah, JSON_UNESCAPED_UNICODE),
                        json_encode($periode_akhir, JSON_UNESCAPED_UNICODE),
                        $temuan_ng, $informasi_problem, $tindakan, $status, $alasan_close,
                        $ird_id, $ird_results, $ird_overall_judgment
                    ]);
                    $savedIds[] = (int)$pdo->lastInsertId();
                }
            }

            $pdo->commit();
            if ($idempotencyKey) {
                $_SESSION['last_ipqc_token'] = $idempotencyKey;
            }

            jsonResponse([
                'success' => true,
                'message' => count($savedIds) . ' data part berhasil disimpan.',
                'ids' => $savedIds
            ]);
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            jsonResponse([
                'success' => false,
                'message' => 'Penyimpanan dibatalkan: ' . $e->getMessage()
            ], 500);
        }
        break;

    case 'close_planning':
        // Rule: "Jika MC terdapat perubahan planning part, maka status pengecekan close dengan terdapat alasan."
        $mc_number = trim($data['mc_number'] ?? '');
        $tanggal = !empty($data['tanggal']) ? $data['tanggal'] : date('Y-m-d');
        $alasan = trim($data['alasan'] ?? 'Perubahan Planning Part');

        if (!$mc_number) {
            jsonResponse(['success' => false, 'message' => 'Nomor MC wajib disertakan!'], 400);
        }

        $stmt = $pdo->prepare("UPDATE ipqc_proses SET status = 'Close', alasan_close = ? WHERE mc_number = ? AND tanggal = ?");
        $stmt->execute([$alasan, $mc_number, $tanggal]);

        jsonResponse(['success' => true, 'message' => 'Status pengecekan ' . $mc_number . ' telah di-Close dengan alasan perubahan planning.']);
        break;

    case 'kestabilan_approval_list':
        $statusFilter = trim($_GET['status'] ?? '');
        $sql = "SELECT ip.*, pr.kode_part, pr.nama_part, pr.nomor_part, c.nama_customer, u.nama_mp as qc_nama
                FROM ipqc_proses ip
                JOIN parts_reguler pr ON ip.kode_part_id = pr.id
                LEFT JOIN customers c ON pr.customer_id = c.id
                LEFT JOIN users u ON ip.mp_qc_id = u.id
                WHERE ip.has_validation = 1
                ORDER BY ip.tanggal DESC, ip.id DESC";
        $rows = $pdo->query($sql)->fetchAll();
        $out = [];
        foreach ($rows as $r) {
            $r['validation_data'] = json_decode($r['validation_data'] ?: '{}', true);
            $r['temuan_ng'] = json_decode($r['temuan_ng'] ?: '[]', true);
            $st = $r['validation_data']['diketahui_status'] ?? 'in_progress';
            if ($st === 'in_progress' && $statusFilter !== 'all') {
                continue;
            }
            $r['diketahui_status'] = $st;
            if ($statusFilter && $statusFilter !== 'all' && $st !== $statusFilter) {
                continue;
            }
            $out[] = $r;
        }
        jsonResponse(['success' => true, 'data' => $out]);
        break;

    case 'submit_kestabilan':
        $id = (int)($data['id'] ?? 0);
        if (!$id) {
            jsonResponse(['success' => false, 'message' => 'ID Part tidak valid.'], 400);
        }
        $stmt = $pdo->prepare("SELECT validation_data FROM ipqc_proses WHERE id = ?");
        $stmt->execute([$id]);
        $rawVal = $stmt->fetchColumn();
        if ($rawVal === false) {
            jsonResponse(['success' => false, 'message' => 'Data part tidak ditemukan.'], 404);
        }
        $valArr = json_decode($rawVal ?: '{}', true) ?: [];
        $valArr['kestabilan_data'] = $data['kestabilan_data'] ?? ($valArr['kestabilan_data'] ?? []);
        $valArr['kestabilan_persen'] = $data['kestabilan_persen'] ?? ($valArr['kestabilan_persen'] ?? '0');
        $valArr['kestabilan_note'] = $data['kestabilan_note'] ?? ($valArr['kestabilan_note'] ?? '');
        $valArr['dibuat_by'] = $currentUser['nama_mp'] ?? ($valArr['dibuat_by'] ?? '');
        $valArr['dibuat_ttd'] = $currentUser['ttd_photo'] ?? ($valArr['dibuat_ttd'] ?? '');
        if (empty($valArr['dibuat_at'])) {
            $valArr['dibuat_at'] = date('Y-m-d H:i:s');
        }
        if (($valArr['diketahui_status'] ?? '') !== 'approved') {
            $valArr['diketahui_status'] = 'pending_leader';
            $valArr['diketahui_by'] = '';
            $valArr['diketahui_ttd'] = '';
            $valArr['diketahui_at'] = '';
            $valArr['diketahui_note'] = '';
        }
        $upd = $pdo->prepare("UPDATE ipqc_proses SET has_validation = 1, validation_data = ? WHERE id = ?");
        $upd->execute([json_encode($valArr, JSON_UNESCAPED_UNICODE), $id]);
        jsonResponse(['success' => true, 'message' => 'Kestabilan selesai & dikirim ke Approval Leader!']);
        break;

    case 'kestabilan_approve_action':
        if (!in_array($currentUser['role'], ['Leader QC', 'Admin', 'QA', 'QT'])) {
            jsonResponse(['success' => false, 'message' => 'Hanya Leader QC / QA yang berhak menandatangani (Diketahui) Kestabilan Proses!'], 403);
        }
        $id = (int)($data['id'] ?? 0);
        $decision = trim($data['decision'] ?? '');
        $note = trim($data['note'] ?? '');
        if (!$id || !in_array($decision, ['approve', 'reject'])) {
            jsonResponse(['success' => false, 'message' => 'Parameter approval tidak valid.'], 400);
        }
        $stmt = $pdo->prepare("SELECT validation_data FROM ipqc_proses WHERE id = ?");
        $stmt->execute([$id]);
        $rawVal = $stmt->fetchColumn();
        if ($rawVal === false) {
            jsonResponse(['success' => false, 'message' => 'Data IPQC Proses tidak ditemukan.'], 404);
        }
        $valArr = json_decode($rawVal ?: '{}', true) ?: [];
        if ($decision === 'approve') {
            $valArr['diketahui_status'] = 'approved';
            $valArr['diketahui_by'] = $currentUser['nama_mp'];
            $valArr['diketahui_ttd'] = $currentUser['ttd_photo'] ?? '';
            $valArr['diketahui_at'] = date('Y-m-d H:i:s');
            $valArr['diketahui_note'] = '';
            $upd = $pdo->prepare("UPDATE ipqc_proses SET validation_data = ? WHERE id = ?");
            $upd->execute([json_encode($valArr, JSON_UNESCAPED_UNICODE), $id]);
            jsonResponse(['success' => true, 'message' => 'Data Kestabilan Proses telah ditandatangani (Diketahui) oleh Leader.']);
        } else {
            if (!$note) $note = 'Perlu revisi data validasi / kestabilan.';
            $valArr['diketahui_status'] = 'rejected';
            $valArr['diketahui_by'] = '';
            $valArr['diketahui_ttd'] = '';
            $valArr['diketahui_at'] = '';
            $valArr['diketahui_note'] = $note;
            $upd = $pdo->prepare("UPDATE ipqc_proses SET validation_data = ? WHERE id = ?");
            $upd->execute([json_encode($valArr, JSON_UNESCAPED_UNICODE), $id]);
            jsonResponse(['success' => true, 'message' => 'Data Kestabilan dikembalikan ke QC untuk direvisi.']);
        }
        break;

    case 'upload_validation_photo':
        if (!$canEdit) {
            jsonResponse(['success' => false, 'message' => 'Akses ditolak.'], 403);
        }
        if (empty($_FILES['photo']['tmp_name'])) {
            jsonResponse(['success' => false, 'message' => 'File foto tidak ditemukan.'], 400);
        }
        $file = $_FILES['photo'];
        $ext = strtolower(pathinfo($file['name'], PATHINFO_EXTENSION));
        if (!in_array($ext, ['jpg', 'jpeg', 'png', 'webp'])) {
            jsonResponse(['success' => false, 'message' => 'Format foto harus JPG, PNG, atau WEBP.'], 400);
        }
        if ($file['size'] > 8 * 1024 * 1024) {
            jsonResponse(['success' => false, 'message' => 'Ukuran foto maksimal 8 MB.'], 400);
        }
        $uploadDir = __DIR__ . '/../uploads/validasi/';
        if (!is_dir($uploadDir)) {
            mkdir($uploadDir, 0777, true);
        }
        $filename = 'val_' . time() . '_' . bin2hex(random_bytes(4)) . '.' . $ext;
        if (move_uploaded_file($file['tmp_name'], $uploadDir . $filename)) {
            jsonResponse(['success' => true, 'url' => 'uploads/validasi/' . $filename]);
        } else {
            jsonResponse(['success' => false, 'message' => 'Gagal menyimpan file foto validasi.'], 500);
        }
        break;

    case 'delete_part':
        if (!$canEdit) {
            jsonResponse(['success' => false, 'message' => 'Akses ditolak.'], 403);
        }
        $id = (int)($data['id'] ?? 0);
        $stmt = $pdo->prepare("DELETE FROM ipqc_proses WHERE id = ?");
        $stmt->execute([$id]);
        jsonResponse(['success' => true, 'message' => 'Data part pada MC berhasil dihapus.']);
        break;

    default:
        jsonResponse(['success' => false, 'message' => 'Invalid action.'], 400);
}

