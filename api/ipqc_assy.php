<?php
// api/ipqc_assy.php - Laporan Harian IPQC Assy (Meja Assy 01-13)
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
        $today = date('Y-m-d');
        if ($isPrivileged) {
            $selectedDate = !empty($_GET['tanggal']) ? $_GET['tanggal'] : $today;
        } else {
            $selectedDate = $today;
        }

        $assignedTables = is_array($currentUser['line_assy']) ? $currentUser['line_assy'] : [];
        if ($isPrivileged || empty($assignedTables)) {
            $allTables = array_map(fn($i) => sprintf("Meja Assy %02d", $i), range(1, 13));
            $baseTables = $allTables;
        } else {
            $baseTables = $assignedTables;
        }

        $stmt = $pdo->prepare("
            SELECT ia.*, pr.kode_part, pr.nama_part, pr.nomor_part, pr.type, pr.kode_mold, c.nama_customer,
                   mp.nama_mp as prod_nama, mp.kode_operator, u.nama_mp as qc_nama, u.stamp as qc_stamp
            FROM ipqc_assy ia
            JOIN parts_reguler pr ON ia.kode_part_id = pr.id
            LEFT JOIN customers c ON pr.customer_id = c.id
            LEFT JOIN manpower_prod mp ON ia.mp_prod_id = mp.id
            LEFT JOIN users u ON ia.mp_qc_id = u.id
            WHERE ia.tanggal = ?
            ORDER BY ia.id ASC
        ");
        $stmt->execute([$selectedDate]);
        $rows = $stmt->fetchAll();

        $partsByMeja = [];
        $recordedTables = [];
        foreach ($rows as $row) {
            $meja = $row['meja_number'];
            $recordedTables[$meja] = true;
            $row['periode_awal'] = json_decode($row['periode_awal'] ?: '{}', true);
            $row['periode_tengah'] = json_decode($row['periode_tengah'] ?: '{}', true);
            $row['periode_akhir'] = json_decode($row['periode_akhir'] ?: '{}', true);
            $row['temuan_ng'] = json_decode($row['temuan_ng'] ?: '[]', true);
            $row['ird_results'] = json_decode($row['ird_results'] ?: '[]', true);
            $partsByMeja[$meja][] = $row;
        }

        $combinedTables = array_values(array_unique(array_merge($baseTables, array_keys($recordedTables))));
        usort($combinedTables, function ($a, $b) {
            $parseMeja = function ($s) {
                if (preg_match('/^Meja\s*Assy[\s\-]*(\d+)(?:\s*([A-Z0-9\-]+))?/i', trim($s), $m)) {
                    return [(int)$m[1], strtoupper(trim($m[2] ?? '')), $s];
                }
                return [999999, strtoupper($s), $s];
            };
            $pa = $parseMeja($a);
            $pb = $parseMeja($b);
            if ($pa[0] !== $pb[0]) return $pa[0] <=> $pb[0];
            if ($pa[1] !== $pb[1]) return strcmp($pa[1], $pb[1]);
            return strcmp($pa[2], $pb[2]);
        });

        $grid = [];
        foreach ($combinedTables as $meja) {
            $parts = $partsByMeja[$meja] ?? [];
            
            // Status Color: Putih, Kuning, Hijau
            $statusColor = 'white';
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
                'meja_number' => $meja,
                'status_color' => $statusColor,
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

    case 'save_part':
    case 'save_parts':
        if (!$canEdit) {
            jsonResponse(['success' => false, 'message' => 'Anda tidak memiliki wewenang untuk menyimpan data IPQC Assy!'], 403);
        }

        $partsToSave = ($action === 'save_parts' && isset($data['parts']) && is_array($data['parts']))
            ? $data['parts']
            : [$data];

        if (empty($partsToSave)) {
            jsonResponse(['success' => false, 'message' => 'Tidak ada data part yang akan disimpan.'], 400);
        }

        $idempotencyKey = $data['idempotency_token'] ?? '';
        if ($idempotencyKey && isset($_SESSION['last_ipqc_assy_token']) && $_SESSION['last_ipqc_assy_token'] === $idempotencyKey) {
            jsonResponse(['success' => false, 'message' => 'Data part ini baru saja tersimpan (duplikat dicegah).'], 429);
        }

        foreach ($partsToSave as $index => $part) {
            if (empty($part['meja_number']) || empty($part['kode_part_id'])) {
                jsonResponse(['success' => false, 'message' => 'Meja dan Kode Part wajib dipilih pada Part ke-' . ($index + 1) . '!'], 400);
            }
        }

        $savedIds = [];
        try {
            $pdo->beginTransaction();

            foreach ($partsToSave as $part) {
                $id = !empty($part['id']) ? (int)$part['id'] : null;
                $tanggal = !empty($part['tanggal']) ? $part['tanggal'] : date('Y-m-d');
                $meja_number = trim($part['meja_number'] ?? '');
                $kode_part_id = (int)($part['kode_part_id'] ?? 0);
                $no_lot = trim($part['no_lot'] ?? '');
                $mp_prod_id = !empty($part['mp_prod_id']) ? (int)$part['mp_prod_id'] : null;
                $mp_qc_id = $currentUser['id'];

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

                $temuan_ng = is_array($part['temuan_ng'] ?? null) ? json_encode($part['temuan_ng'], JSON_UNESCAPED_UNICODE) : ($part['temuan_ng'] ?? '[]');
                $informasi_problem = trim($part['informasi_problem'] ?? '');
                $tindakan = trim($part['tindakan'] ?? '');
                $status = trim($part['status'] ?? 'Open');
                $alasan_close = trim($part['alasan_close'] ?? '');

                if ($id) {
                    $stmt = $pdo->prepare("UPDATE ipqc_assy SET 
                        tanggal=?, meja_number=?, kode_part_id=?, no_lot=?, mp_prod_id=?, 
                        periode_awal=?, periode_tengah=?, periode_akhir=?,
                        temuan_ng=?, informasi_problem=?, tindakan=?, status=?, alasan_close=?
                        WHERE id=?");
                    $stmt->execute([
                        $tanggal, $meja_number, $kode_part_id, $no_lot, $mp_prod_id,
                        json_encode($periode_awal, JSON_UNESCAPED_UNICODE),
                        json_encode($periode_tengah, JSON_UNESCAPED_UNICODE),
                        json_encode($periode_akhir, JSON_UNESCAPED_UNICODE),
                        $temuan_ng, $informasi_problem, $tindakan, $status, $alasan_close, $id
                    ]);
                    $savedIds[] = $id;
                } else {
                    $stmt = $pdo->prepare("INSERT INTO ipqc_assy (
                        tanggal, meja_number, kode_part_id, no_lot, mp_prod_id, mp_qc_id,
                        periode_awal, periode_tengah, periode_akhir,
                        temuan_ng, informasi_problem, tindakan, status, alasan_close
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
                    $stmt->execute([
                        $tanggal, $meja_number, $kode_part_id, $no_lot, $mp_prod_id, $mp_qc_id,
                        json_encode($periode_awal, JSON_UNESCAPED_UNICODE),
                        json_encode($periode_tengah, JSON_UNESCAPED_UNICODE),
                        json_encode($periode_akhir, JSON_UNESCAPED_UNICODE),
                        $temuan_ng, $informasi_problem, $tindakan, $status, $alasan_close
                    ]);
                    $savedIds[] = (int)$pdo->lastInsertId();
                }
            }

            $pdo->commit();
            if ($idempotencyKey) {
                $_SESSION['last_ipqc_assy_token'] = $idempotencyKey;
            }
            jsonResponse([
                'success' => true,
                'message' => count($savedIds) > 1
                    ? count($savedIds) . ' data Part pada Meja Assy berhasil disimpan.'
                    : 'Data Part pada Meja Assy berhasil disimpan.',
                'ids' => $savedIds
            ]);
        } catch (Exception $e) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            jsonResponse(['success' => false, 'message' => 'Gagal menyimpan data: ' . $e->getMessage()], 500);
        }
        break;

    case 'close_planning':
        $meja_number = trim($data['meja_number'] ?? '');
        $tanggal = !empty($data['tanggal']) ? $data['tanggal'] : date('Y-m-d');
        $alasan = trim($data['alasan'] ?? 'Perubahan Planning Part');

        if (!$meja_number) {
            jsonResponse(['success' => false, 'message' => 'Nomor Meja wajib disertakan!'], 400);
        }

        $stmt = $pdo->prepare("UPDATE ipqc_assy SET status = 'Close', alasan_close = ? WHERE meja_number = ? AND tanggal = ?");
        $stmt->execute([$alasan, $meja_number, $tanggal]);

        jsonResponse(['success' => true, 'message' => 'Status pengecekan ' . $meja_number . ' telah di-Close dengan alasan perubahan planning.']);
        break;

    case 'delete_part':
        if (!$canEdit) {
            jsonResponse(['success' => false, 'message' => 'Akses ditolak.'], 403);
        }
        $id = (int)($data['id'] ?? 0);
        $stmt = $pdo->prepare("DELETE FROM ipqc_assy WHERE id = ?");
        $stmt->execute([$id]);
        jsonResponse(['success' => true, 'message' => 'Data part pada Meja berhasil dihapus.']);
        break;

    default:
        jsonResponse(['success' => false, 'message' => 'Invalid action.'], 400);
}

