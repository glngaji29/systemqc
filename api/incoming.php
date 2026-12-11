<?php
// api/incoming.php - Database Incoming Items & Laporan Harian Incoming
require_once __DIR__ . '/../config/db.php';
// Tambahkan kolom nomor_surat_jalan jika belum tersedia
$columns = $pdo->query("PRAGMA table_info(laporan_incoming)")
               ->fetchAll(PDO::FETCH_ASSOC);

$hasSuratJalan = false;

foreach ($columns as $column) {
    if ($column['name'] === 'nomor_surat_jalan') {
        $hasSuratJalan = true;
        break;
    }
}

if (!$hasSuratJalan) {
    $pdo->exec("
        ALTER TABLE laporan_incoming
        ADD COLUMN nomor_surat_jalan TEXT DEFAULT ''
    ");
}

// Pastikan seluruh kolom laporan tersedia SEBELUM action diproses.
// Sebelumnya migrasi dokumen_ird/dokumen_coa berada setelah switch,
// sehingga tidak pernah dijalankan karena jsonResponse() selalu exit.
$columns = $pdo->query("PRAGMA table_info(laporan_incoming)")->fetchAll(PDO::FETCH_ASSOC);
$columnNames = array_column($columns, 'name');
if (!in_array('dokumen_ird', $columnNames, true)) {
    $pdo->exec("ALTER TABLE laporan_incoming ADD COLUMN dokumen_ird TEXT NOT NULL DEFAULT 'T'");
}
if (!in_array('dokumen_coa', $columnNames, true)) {
    $pdo->exec("ALTER TABLE laporan_incoming ADD COLUMN dokumen_coa TEXT NOT NULL DEFAULT 'T'");
}

header('Content-Type: application/json; charset=utf-8');

$currentUser = requireAuth($pdo);
$action = $_GET['action'] ?? $_POST['action'] ?? 'items_list';

$rawInput = file_get_contents('php://input');
$jsonInput = json_decode($rawInput, true) ?: [];
$data = array_merge($_POST, $jsonInput);

$canEdit = isEditorRole($currentUser['role']);

switch ($action) {
    // ==========================================
    // 1. DATABASE INCOMING ITEMS
    // ==========================================
    case 'items_list':
        $search = trim($_GET['search'] ?? '');
        $kategori = trim($_GET['kategori'] ?? '');
        $sql = "SELECT ii.*, s.nama_supplier 
                FROM incoming_items ii 
                LEFT JOIN suppliers s ON ii.supplier_id = s.id 
                WHERE 1=1";
        $params = [];
        if ($search) {
            $sql .= " AND (ii.kode_item LIKE ? OR ii.nama_item LIKE ? OR ii.nomor_item LIKE ? OR s.nama_supplier LIKE ?)";
            $kw = "%{$search}%";
            $params = [$kw, $kw, $kw, $kw];
        }
        if ($kategori) {
            $sql .= " AND ii.kategori = ?";
            $params[] = $kategori;
        }
        $sql .= " ORDER BY ii.nama_item ASC";
        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        jsonResponse(['success' => true, 'data' => $stmt->fetchAll()]);
        break;

    case 'item_save':
        if (!$canEdit) {
            jsonResponse(['success' => false, 'message' => 'Anda tidak memiliki hak akses untuk mengedit Database Incoming!'], 403);
        }
        $id = !empty($data['id']) ? (int)$data['id'] : null;
        $nama_item = trim($data['nama_item'] ?? '');
        $nomor_item = trim($data['nomor_item'] ?? '');
        $type_item = trim($data['type_item'] ?? '');
        $kategori = trim($data['kategori'] ?? 'Material'); // Material, Subpart, Part
        $supplier_id = !empty($data['supplier_id']) ? (int)$data['supplier_id'] : null;

        if (!$nama_item || !$nomor_item || !$supplier_id) {
            jsonResponse(['success' => false, 'message' => 'Nama Item, Nomor Item, dan Supplier wajib diisi!'], 400);
        }

        // Get supplier name
        $sStmt = $pdo->prepare("SELECT nama_supplier FROM suppliers WHERE id = ?");
        $sStmt->execute([$supplier_id]);
        $supplierName = $sStmt->fetchColumn() ?: 'Unknown Supplier';

        // Auto format: "Nama item | Nomor Item | Supplier"
        $kode_item = "{$nama_item} | {$nomor_item} | {$supplierName}";

        if ($id) {
            $stmt = $pdo->prepare("UPDATE incoming_items SET kode_item=?, nama_item=?, nomor_item=?, type_item=?, kategori=?, supplier_id=? WHERE id=?");
            $stmt->execute([$kode_item, $nama_item, $nomor_item, $type_item, $kategori, $supplier_id, $id]);
            jsonResponse(['success' => true, 'message' => 'Item Incoming berhasil diperbarui.', 'kode_item' => $kode_item]);
        } else {
            $stmt = $pdo->prepare("INSERT INTO incoming_items (kode_item, nama_item, nomor_item, type_item, kategori, supplier_id) VALUES (?, ?, ?, ?, ?, ?)");
            $stmt->execute([$kode_item, $nama_item, $nomor_item, $type_item, $kategori, $supplier_id]);
            jsonResponse(['success' => true, 'message' => 'Item Incoming baru berhasil ditambahkan.', 'kode_item' => $kode_item]);
        }
        break;

    case 'items_import_batch':
        if (!$canEdit) {
            jsonResponse(['success' => false, 'message' => 'Anda tidak memiliki hak akses untuk mengimpor Item Incoming!'], 403);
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
            $findSupStmt = $pdo->prepare("SELECT id, nama_supplier FROM suppliers WHERE LOWER(nama_supplier) = LOWER(?)");
            $newSupStmt = $pdo->prepare("INSERT INTO suppliers (nama_supplier, kategori) VALUES (?, ?)");
            $checkItemStmt = $pdo->prepare("SELECT id FROM incoming_items WHERE LOWER(nomor_item) = LOWER(?) AND supplier_id = ?");
            $updateItemStmt = $pdo->prepare("UPDATE incoming_items SET kode_item=?, nama_item=?, type_item=?, kategori=? WHERE id=?");
            $insertItemStmt = $pdo->prepare("INSERT INTO incoming_items (kode_item, nama_item, nomor_item, type_item, kategori, supplier_id) VALUES (?, ?, ?, ?, ?, ?)");

            foreach ($rows as $row) {
                $nama_item = trim($row['nama_item'] ?? $row['Nama Item'] ?? $row['Nama'] ?? '');
                $nomor_item = trim($row['nomor_item'] ?? $row['Nomor Item'] ?? $row['Part Number'] ?? $row['Kode'] ?? '');
                $type_item = trim($row['type_item'] ?? $row['Type Item'] ?? $row['Type'] ?? '');
                $kategori = trim($row['kategori'] ?? $row['Kategori'] ?? 'Material');
                $supName = trim($row['supplier'] ?? $row['Supplier'] ?? $row['Nama Supplier'] ?? '');

                if (!$nama_item || !$nomor_item || !$supName) {
                    $skipped++;
                    continue;
                }

                // Standardize category
                $kLower = strtolower($kategori);
                if (strpos($kLower, 'sub') !== false) {
                    $kategori = 'Subpart';
                } elseif (strpos($kLower, 'part') !== false) {
                    $kategori = 'Part';
                } else {
                    $kategori = 'Material';
                }

                // Match or create supplier
                $findSupStmt->execute([$supName]);
                $supRow = $findSupStmt->fetch();
                if ($supRow) {
                    $supplier_id = $supRow['id'];
                    $cleanSupName = $supRow['nama_supplier'];
                } else {
                    $newSupStmt->execute([$supName, $kategori]);
                    $supplier_id = $pdo->lastInsertId();
                    $cleanSupName = $supName;
                }

                // Auto formatted code: "Nama item | Nomor Item | Supplier"
                $kode_item = "{$nama_item} | {$nomor_item} | {$cleanSupName}";

                // Check duplicate by nomor_item + supplier_id
                $checkItemStmt->execute([$nomor_item, $supplier_id]);
                $existingId = $checkItemStmt->fetchColumn();

                if ($existingId) {
                    $updateItemStmt->execute([$kode_item, $nama_item, $type_item, $kategori, $existingId]);
                    $updated++;
                } else {
                    $insertItemStmt->execute([$kode_item, $nama_item, $nomor_item, $type_item, $kategori, $supplier_id]);
                    $imported++;
                }
            }
            $pdo->commit();
            jsonResponse([
                'success' => true,
                'message' => "Import selesai! {$imported} item incoming baru ditambahkan, {$updated} diperbarui, {$skipped} dilewati.",
                'imported' => $imported,
                'updated' => $updated,
                'skipped' => $skipped
            ]);
        } catch (Exception $e) {
            $pdo->rollBack();
            jsonResponse(['success' => false, 'message' => 'Gagal mengimpor: ' . $e->getMessage()], 500);
        }
        break;

    case 'item_delete':
        if (!$canEdit) {
            jsonResponse(['success' => false, 'message' => 'Akses ditolak.'], 403);
        }
        $id = (int)($data['id'] ?? 0);
        $stmt = $pdo->prepare("DELETE FROM incoming_items WHERE id = ?");
        $stmt->execute([$id]);
        jsonResponse(['success' => true, 'message' => 'Item Incoming berhasil dihapus.']);
        break;

    // ==========================================
    // 2. LAPORAN HARIAN INCOMING
    // ==========================================
    case 'reports_list':
        $search = trim($_GET['search'] ?? '');
        $date = trim($_GET['tanggal'] ?? '');
        $status = trim($_GET['status'] ?? '');

        $sql = "SELECT li.*, ii.kode_item, ii.nama_item, ii.nomor_item, ii.kategori, ii.supplier_id, s.nama_supplier, u.nama_mp as created_by_name,
                (SELECT id FROM ird_items WHERE item_id = li.incoming_item_id AND LOWER(tipe_ird) = 'incoming' ORDER BY id DESC LIMIT 1) as master_ird_id
                FROM laporan_incoming li 
                JOIN incoming_items ii ON li.incoming_item_id = ii.id 
                LEFT JOIN suppliers s ON ii.supplier_id = s.id 
                LEFT JOIN users u ON li.created_by = u.id 
                WHERE 1=1";
        $params = [];
        if ($date) {
            $sql .= " AND DATE(li.tanggal_waktu) = ?";
            $params[] = $date;
        }
        if ($status) {
            $sql .= " AND li.status = ?";
            $params[] = $status;
        }
        if ($search) {
            $sql .= " AND (
    ii.nama_item LIKE ?
    OR ii.nomor_item LIKE ?
    OR s.nama_supplier LIKE ?
    OR li.no_lot LIKE ?
    OR li.nomor_surat_jalan LIKE ?
)";
            $kw = "%{$search}%";
            $params = array_merge($params, [$kw, $kw, $kw, $kw, $kw]);
        }
        $sql .= " ORDER BY li.id DESC";

        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        $reports = $stmt->fetchAll();

        foreach ($reports as &$r) {
            $r['problem_items'] = json_decode($r['problem_items'] ?: '[]', true);
            $r['ird_results'] = json_decode($r['ird_results'] ?: '[]', true);
        }
        jsonResponse(['success' => true, 'data' => $reports]);
        break;

    case 'report_save':
        // Check submission idempotency / anti-double submission token if provided
        $idempotencyKey = $data['idempotency_token'] ?? '';
        if ($idempotencyKey && isset($_SESSION['last_incoming_token']) && $_SESSION['last_incoming_token'] === $idempotencyKey) {
            jsonResponse(['success' => false, 'message' => 'Data ini sudah terkirim (duplikat dicegah).'], 429);
        }
        if ($idempotencyKey) {
            $_SESSION['last_incoming_token'] = $idempotencyKey;
        }

        $id = !empty($data['id']) ? (int)$data['id'] : null;
        $tanggal_waktu = !empty($data['tanggal_waktu']) ? $data['tanggal_waktu'] : date('Y-m-d H:i:s');
        $incoming_item_id = (int)($data['incoming_item_id'] ?? 0);
        $no_lot = trim($data['no_lot'] ?? '');
        $nomor_surat_jalan = trim($data['nomor_surat_jalan'] ?? '');
        $dokumen_ird = ($data['dokumen_ird'] ?? 'T') === 'Y' ? 'Y' : 'T';
        $dokumen_coa = ($data['dokumen_coa'] ?? 'T') === 'Y' ? 'Y' : 'T';
        $qty_total = (float)($data['qty_total'] ?? 0);
        $satuan = trim($data['satuan'] ?? 'pcs'); // pcs or kg
        $problem_items = is_array($data['problem_items'] ?? null) ? $data['problem_items'] : [];
        $informasi_masalah = trim($data['informasi_masalah'] ?? '');
        $tindakan = trim($data['tindakan'] ?? '');
        $status = trim($data['status'] ?? 'Open');

        // IRD fields
        $ird_id = !empty($data['ird_id']) ? (int)$data['ird_id'] : null;
        $ird_results = is_array($data['ird_results'] ?? null) ? $data['ird_results'] : [];
        $irdResultsJson = json_encode($ird_results);
        $ird_overall_judgment = trim($data['ird_overall_judgment'] ?? 'OK');
        $ird_instrument = trim($data['ird_instrument'] ?? '');
        $ird_note = trim($data['ird_note'] ?? '');

        $hasIrdResults = !empty($ird_results);
        $ird_inspected_by = $hasIrdResults ? ($currentUser['nama_mp'] ?? '') : '';
        $ird_inspected_ttd = $hasIrdResults ? ($currentUser['ttd_photo'] ?? '') : '';
        $ird_inspected_at = $hasIrdResults ? date('Y-m-d H:i:s') : '';
        $ird_approved_by = '';
        $ird_approved_ttd = '';
        $ird_approved_at = '';
        $ird_approval_status = $hasIrdResults ? 'pending_kabag' : '';
        $ird_approval_note = '';

        // Auto set dokumen_ird to 'Y' if IRD results are present
        if ($hasIrdResults) {
            $dokumen_ird = 'Y';
        }

        if (!$incoming_item_id || !$no_lot || !$nomor_surat_jalan) {
            jsonResponse([
                'success' => false,
                'message' => 'Kode Item, No. Lot, dan No. Surat Jalan wajib diisi!'
            ], 400);
        }

        // Get Item details
        $itemStmt = $pdo->prepare("SELECT ii.*, s.nama_supplier FROM incoming_items ii LEFT JOIN suppliers s ON ii.supplier_id = s.id WHERE ii.id = ?");
        $itemStmt->execute([$incoming_item_id]);
        $itemData = $itemStmt->fetch();

        if (!$itemData) {
            jsonResponse(['success' => false, 'message' => 'Item Incoming tidak ditemukan!'], 404);
        }

        $problemItemsJson = json_encode($problem_items);
        $hasProblem = false;
        $totalNgQty = 0;
        $firstProblemName = '';

        foreach ($problem_items as $pi) {
            if (!empty($pi['jenis_ng']) && (!empty($pi['qty']) && (float)$pi['qty'] > 0)) {
                $hasProblem = true;
                $totalNgQty += (float)$pi['qty'];
                if (!$firstProblemName) {
                    $firstProblemName = $pi['jenis_ng'];
                }
            }
        }

        $autoProblemSupplierId = null;

        if ($id) {
            // Check authorization to edit
            if (!isEditorRole($currentUser['role']) && $currentUser['role'] !== 'Incoming QC') {
                jsonResponse(['success' => false, 'message' => 'Anda tidak memiliki wewenang untuk mengedit laporan ini.'], 403);
            }
            $chkStmt = $pdo->prepare("SELECT ird_id, ird_results, ird_overall_judgment, ird_instrument, ird_note, ird_inspected_by, ird_inspected_ttd, ird_inspected_at, ird_approved_by, ird_approved_ttd, ird_approved_at, ird_approval_status, ird_approval_note, dokumen_ird FROM laporan_incoming WHERE id = ?");
            $chkStmt->execute([$id]);
            $existingRow = $chkStmt->fetch();
            if ($existingRow && ($existingRow['ird_approval_status'] ?? '') === 'approved') {
                // Laporan masih bisa diedit, tetapi data & status approval IRD tetap terkunci
                $ird_id = $existingRow['ird_id'];
                $irdResultsJson = $existingRow['ird_results'];
                $ird_overall_judgment = $existingRow['ird_overall_judgment'];
                $ird_instrument = $existingRow['ird_instrument'];
                $ird_note = $existingRow['ird_note'];
                $ird_inspected_by = $existingRow['ird_inspected_by'];
                $ird_inspected_ttd = $existingRow['ird_inspected_ttd'];
                $ird_inspected_at = $existingRow['ird_inspected_at'];
                $ird_approved_by = $existingRow['ird_approved_by'];
                $ird_approved_ttd = $existingRow['ird_approved_ttd'];
                $ird_approved_at = $existingRow['ird_approved_at'];
                $ird_approval_status = 'approved';
                $ird_approval_note = $existingRow['ird_approval_note'];
                if (($existingRow['dokumen_ird'] ?? '') === 'Y') {
                    $dokumen_ird = 'Y';
                }
            }
            $stmt = $pdo->prepare("
    UPDATE laporan_incoming SET
        tanggal_waktu=?,
        incoming_item_id=?,
        no_lot=?,
        nomor_surat_jalan=?,
        dokumen_ird=?,
        dokumen_coa=?,
        qty_total=?,
        satuan=?,
        problem_items=?,
        informasi_masalah=?,
        tindakan=?,
        status=?,
        ird_id=?,
        ird_results=?,
        ird_overall_judgment=?,
        ird_instrument=?,
        ird_note=?,
        ird_inspected_by=?,
        ird_inspected_ttd=?,
        ird_inspected_at=?,
        ird_approved_by=?,
        ird_approved_ttd=?,
        ird_approved_at=?,
        ird_approval_status=?,
        ird_approval_note=?
    WHERE id=?
");

$stmt->execute([
    $tanggal_waktu,
    $incoming_item_id,
    $no_lot,
    $nomor_surat_jalan,
    $dokumen_ird,
    $dokumen_coa,
    $qty_total,
    $satuan,
    $problemItemsJson,
    $informasi_masalah,
    $tindakan,
    $status,
    $ird_id,
    $irdResultsJson,
    $ird_overall_judgment,
    $ird_instrument,
    $ird_note,
    $ird_inspected_by,
    $ird_inspected_ttd,
    $ird_inspected_at,
    $ird_approved_by,
    $ird_approved_ttd,
    $ird_approved_at,
    $ird_approval_status,
    $ird_approval_note,
    $id
]);
            $reportId = $id;
        } else {
            $stmt = $pdo->prepare("
    INSERT INTO laporan_incoming (
        tanggal_waktu,
        incoming_item_id,
        no_lot,
        nomor_surat_jalan,
        dokumen_ird,
        dokumen_coa,
        qty_total,
        satuan,
        problem_items,
        informasi_masalah,
        tindakan,
        status,
        created_by,
        ird_id,
        ird_results,
        ird_overall_judgment,
        ird_instrument,
        ird_note,
        ird_inspected_by,
        ird_inspected_ttd,
        ird_inspected_at,
        ird_approved_by,
        ird_approved_ttd,
        ird_approved_at,
        ird_approval_status,
        ird_approval_note
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
");

$stmt->execute([
    $tanggal_waktu,
    $incoming_item_id,
    $no_lot,
    $nomor_surat_jalan,
    $dokumen_ird,
    $dokumen_coa,
    $qty_total,
    $satuan,
    $problemItemsJson,
    $informasi_masalah,
    $tindakan,
    $status,
    $currentUser['id'],
    $ird_id,
    $irdResultsJson,
    $ird_overall_judgment,
    $ird_instrument,
    $ird_note,
    $ird_inspected_by,
    $ird_inspected_ttd,
    $ird_inspected_at,
    $ird_approved_by,
    $ird_approved_ttd,
    $ird_approved_at,
    $ird_approval_status,
    $ird_approval_note
]);
            $reportId = $pdo->lastInsertId();
        }

        // ==========================================================
        // SINKRONISASI LAPORAN INCOMING KE PROBLEM SUPPLIER
        // Setiap jenis defect menjadi satu baris tersendiri.
        // ==========================================================

        $autoProblemSupplierIds = [];

        // Kelompokkan Qty berdasarkan jenis defect.
        $defectMap = [];

        foreach ($problem_items as $pi) {
            $jenisNg = trim($pi['jenis_ng'] ?? '');
            $qtyNg = (float)($pi['qty'] ?? 0);

            if ($jenisNg === '' || $qtyNg <= 0) {
                continue;
            }

            if (!isset($defectMap[$jenisNg])) {
                $defectMap[$jenisNg] = 0;
            }

            $defectMap[$jenisNg] += $qtyNg;
        }

        if (!empty($defectMap)) {

            $pdo->beginTransaction();

            try {

                foreach ($defectMap as $jenisNg => $qtyNg) {

                    // Cari data Problem Supplier yang berasal
                    // dari laporan Incoming yang sedang disimpan.
                    $findStmt = $pdo->prepare("
                        SELECT id
                        FROM problem_supplier
                        WHERE laporan_incoming_id = ?
                          AND problem = ?
                        LIMIT 1
                    ");

                    $findStmt->execute([$reportId, $jenisNg]);
                    $existingId = $findStmt->fetchColumn();

                    if ($existingId) {

                        // Update informasi dasar saja.
                        // Corrective Action, foto, IMS, dan status
                        // tidak diubah agar tindak lanjut tetap aman.
                        $updateStmt = $pdo->prepare("
                            UPDATE problem_supplier
                            SET
                                tanggal_waktu = ?,
                                supplier_id = ?,
                                incoming_item_id = ?,
                                nomor_item = ?,
                                kategori = ?,
                                no_lot = ?,
                                problem = ?,
                                qty = ?
                            WHERE id = ?
                        ");

                        $updateStmt->execute([
                            $tanggal_waktu,
                            $itemData['supplier_id'],
                            $incoming_item_id,
                            $itemData['nomor_item'],
                            $itemData['kategori'],
                            $no_lot,
                            $jenisNg,
                            $qtyNg,
                            $existingId
                        ]);

                        $autoProblemSupplierIds[] = (int)$existingId;

                    } else {

                        // Data baru dari laporan Incoming.
                        $insertStmt = $pdo->prepare("
                            INSERT INTO problem_supplier (
                                laporan_incoming_id,
                                tanggal_waktu,
                                supplier_id,
                                incoming_item_id,
                                nomor_item,
                                kategori,
                                no_lot,
                                problem,
                                foto_ilustrasi,
                                qty,
                                freq_problem,
                                tanggal_problem_terakhir,
                                nama_operator,
                                lokasi_problem,
                                action_type,
                                action_detail,
                                ims_detail,
                                status
                            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, '', ?, 1, NULL, ?, 'Incoming QC Area', 'Return', '{}', '{}', 'Open')
                        ");

                        $insertStmt->execute([
                            $reportId,
                            $tanggal_waktu,
                            $itemData['supplier_id'],
                            $incoming_item_id,
                            $itemData['nomor_item'],
                            $itemData['kategori'],
                            $no_lot,
                            $jenisNg,
                            $qtyNg,
                            $currentUser['nama_mp']
                        ]);

                        $autoProblemSupplierIds[] = (int)$pdo->lastInsertId();
                    }
                }

                $pdo->commit();

            } catch (Exception $e) {

                if ($pdo->inTransaction()) {
                    $pdo->rollBack();
                }

                throw $e;
            }
        }

        jsonResponse([
    'success' => true,
    'message' => 'Laporan Harian Incoming berhasil disimpan!' .
        (!empty($autoProblemSupplierIds)
            ? ' Problem Supplier berhasil disinkronkan.'
            : ''),
    'id' => $reportId,
    'has_problem' => !empty($defectMap),
    'problem_supplier_ids' => $autoProblemSupplierIds
]);
        break;

    case 'ird_approval_list':
        $statusFilter = trim($_GET['status'] ?? '');
        $sql = "SELECT li.*, ii.kode_item, ii.nama_item, ii.nomor_item, ii.kategori, s.nama_supplier, u.nama_mp as created_by_name
                FROM laporan_incoming li
                JOIN incoming_items ii ON li.incoming_item_id = ii.id
                LEFT JOIN suppliers s ON ii.supplier_id = s.id
                LEFT JOIN users u ON li.created_by = u.id
                WHERE (li.dokumen_ird = 'Y' OR (li.ird_results IS NOT NULL AND li.ird_results != '' AND li.ird_results != '[]'))";
        $params = [];
        if ($statusFilter && $statusFilter !== 'all') {
            if ($statusFilter === 'pending_kabag') {
                $sql .= " AND (li.ird_approval_status = 'pending_kabag' OR li.ird_approval_status IS NULL OR li.ird_approval_status = '')";
            } else {
                $sql .= " AND li.ird_approval_status = ?";
                $params[] = $statusFilter;
            }
        }
        $sql .= " ORDER BY CASE WHEN (li.ird_approval_status = 'pending_kabag' OR li.ird_approval_status IS NULL OR li.ird_approval_status = '') THEN 0 ELSE 1 END, li.tanggal_waktu DESC, li.id DESC";
        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        $rows = $stmt->fetchAll();
        foreach ($rows as &$r) {
            $r['ird_results'] = json_decode($r['ird_results'] ?: '[]', true);
            $r['problem_items'] = json_decode($r['problem_items'] ?: '[]', true);
            if (empty($r['ird_approval_status'])) {
                $r['ird_approval_status'] = 'pending_kabag';
            }
        }
        jsonResponse(['success' => true, 'data' => $rows]);
        break;

    case 'ird_approve_action':
        if (!in_array($currentUser['role'], ['Kabag', 'Admin', 'Leader QC', 'QA', 'QT'])) {
            jsonResponse(['success' => false, 'message' => 'Hanya Kabag / Leader / QA yang berhak melakukan approval IRD!'], 403);
        }
        $id = (int)($data['id'] ?? 0);
        $decision = trim($data['decision'] ?? ''); // 'approve' or 'reject'
        $note = trim($data['note'] ?? '');

        if (!$id || !in_array($decision, ['approve', 'reject'])) {
            jsonResponse(['success' => false, 'message' => 'Parameter approval tidak valid.'], 400);
        }

        if ($decision === 'approve') {
            $stmt = $pdo->prepare("UPDATE laporan_incoming SET ird_approval_status = 'approved', ird_approved_by = ?, ird_approved_ttd = ?, ird_approved_at = ?, ird_approval_note = '' WHERE id = ?");
            $stmt->execute([
                $currentUser['nama_mp'],
                $currentUser['ttd_photo'] ?? '',
                date('Y-m-d H:i:s'),
                $id
            ]);
            jsonResponse(['success' => true, 'message' => 'IRD berhasil di-Approve dan dikunci.']);
        } else {
            if (!$note) {
                $note = 'Perlu revisi oleh QC Incoming.';
            }
            $stmt = $pdo->prepare("UPDATE laporan_incoming SET ird_approval_status = 'rejected', ird_approved_by = '', ird_approved_ttd = '', ird_approved_at = '', ird_approval_note = ? WHERE id = ?");
            $stmt->execute([$note, $id]);
            jsonResponse(['success' => true, 'message' => 'IRD ditolak dan notifikasi revisi dikirim ke Laporan Harian Incoming.']);
        }
        break;

    case 'report_delete':
        if (!isEditorRole($currentUser['role'])) {
            jsonResponse(['success' => false, 'message' => 'Akses ditolak.'], 403);
        }
        $id = (int)($data['id'] ?? 0);
        $stmt = $pdo->prepare("DELETE FROM laporan_incoming WHERE id = ?");
        $stmt->execute([$id]);
        jsonResponse(['success' => true, 'message' => 'Laporan Incoming berhasil dihapus.']);
        break;

    default:
        jsonResponse(['success' => false, 'message' => 'Invalid action.'], 400);
}

