<?php
// api/ird.php - Database IRD Item (Inspection Result Data - Incoming, Process, Final Inspection)
require_once __DIR__ . '/../config/db.php';

header('Content-Type: application/json; charset=utf-8');

$currentUser = requireAuth($pdo);
$action = $_GET['action'] ?? $_POST['action'] ?? 'list';

$rawInput = file_get_contents('php://input');
$jsonInput = json_decode($rawInput, true) ?: [];
$data = array_merge($_POST, $jsonInput);

$canEdit = isEditorRole($currentUser['role']) || $currentUser['role'] === 'Incoming QC';

switch ($action) {
    // -------------------------------------------------------------
    // 1. LIST IRD ITEMS
    // -------------------------------------------------------------
    case 'list':
        $tipe = trim($_GET['tipe_ird'] ?? 'Incoming');
        $search = trim($_GET['search'] ?? '');
        $kategori = trim($_GET['kategori'] ?? '');
        $supplierId = !empty($_GET['supplier_id']) ? (int)$_GET['supplier_id'] : null;

        
        $sql = "SELECT i.*,
                    ii.kode_item as incoming_kode_item,
                    ii.nama_item as incoming_nama_item,
                    ii.nomor_item as incoming_nomor_item,
                    pr.kode_part as reguler_kode_part,
                    pr.nama_part as reguler_nama_part,
                    pr.nomor_part as reguler_nomor_part,
                    pr.kode_mold as reguler_kode_mold,
                    pr.type as reguler_type,
                    c.nama_customer as reguler_customer,
                    s.nama_supplier as live_supplier_name
                FROM ird_items i
                LEFT JOIN incoming_items ii
                    ON i.item_id = ii.id
                    AND LOWER(i.tipe_ird) = 'incoming'
                LEFT JOIN parts_reguler pr
                    ON i.item_id = pr.id
                    AND LOWER(i.tipe_ird) IN ('process', 'final', 'export')
                LEFT JOIN customers c
                    ON pr.customer_id = c.id
                LEFT JOIN suppliers s
                    ON i.supplier_id = s.id
                WHERE 1=1";

        $params = [];

        if ($tipe) {
            $sql .= " AND LOWER(i.tipe_ird) = LOWER(?)";
            $params[] = $tipe;
        }
        if ($search) {
            $sql .= " AND (i.product_name LIKE ? OR i.product_no LIKE ? OR i.kode_item LIKE ? OR i.supplier_name LIKE ? OR i.form_code LIKE ?)";
            $kw = "%{$search}%";
            $params = array_merge($params, [$kw, $kw, $kw, $kw, $kw]);
        }
        if ($kategori) {
            $sql .= " AND i.kategori = ?";
            $params[] = $kategori;
        }
        if ($supplierId) {
            $sql .= " AND i.supplier_id = ?";
            $params[] = $supplierId;
        }

        $sql .= " ORDER BY i.id DESC";
        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        $rows = $stmt->fetchAll();

        foreach ($rows as &$r) {
            $r['illustrations'] = json_decode($r['illustrations'] ?: '[]', true);
            $r['point_checks'] = json_decode($r['point_checks'] ?: '[]', true);
            if (!empty($r['live_supplier_name'])) {
                $r['supplier_name'] = $r['live_supplier_name'];
            }
            if (in_array(strtolower($r['tipe_ird']), ['process', 'final', 'export'], true)) {
                $r['product_name'] = $r['reguler_nama_part'] ?: $r['product_name'];
                $r['product_no'] = $r['reguler_nomor_part'] ?: $r['product_no'];
                $r['kode_item'] = $r['reguler_kode_part'] ?: $r['kode_item'];
                if (!empty($r['reguler_customer'])) {
                    $r['supplier_name'] = $r['reguler_customer'];
                }
            }
        }

        jsonResponse(['success' => true, 'data' => $rows]);
        break;


    // -------------------------------------------------------------
    // 2. GET SINGLE IRD ITEM
    // -------------------------------------------------------------
    case 'get':
        $id = (int)($_GET['id'] ?? 0);
        if (!$id) {
            jsonResponse(['success' => false, 'message' => 'ID IRD tidak valid!'], 400);
        }

        $stmt = $pdo->prepare("SELECT * FROM ird_items WHERE id = ?");
        $stmt->execute([$id]);
        $row = $stmt->fetch();

        if (!$row) {
            jsonResponse(['success' => false, 'message' => 'Data IRD tidak ditemukan!'], 404);
        }

        $row['illustrations'] = json_decode($row['illustrations'] ?: '[]', true);
        $row['point_checks'] = json_decode($row['point_checks'] ?: '[]', true);
        $row['kolom_revisi'] = json_decode($row['kolom_revisi'] ?: '[]', true);

        jsonResponse(['success' => true, 'data' => $row]);
        break;

    // -------------------------------------------------------------
    // 3. GET IRD BY ITEM ID (FOR INCOMING / PROCESS / FINAL AUTO-PULL)
    // -------------------------------------------------------------
    case 'get_by_item':
        $itemId = (int)($_GET['item_id'] ?? 0);
        $tipe = trim($_GET['tipe_ird'] ?? 'Incoming');
        $kodePart = trim($_GET['kode_part'] ?? '');

        $row = null;
        if ($itemId > 0) {
            $stmt = $pdo->prepare("SELECT * FROM ird_items WHERE item_id = ? AND LOWER(tipe_ird) = LOWER(?) AND status = 'Aktif' ORDER BY id DESC LIMIT 1");
            $stmt->execute([$itemId, $tipe]);
            $row = $stmt->fetch();
        }

        if (!$row && $itemId > 0) {
            if (strtolower($tipe) === 'incoming') {
                $itemQuery = $pdo->prepare("SELECT nama_item FROM incoming_items WHERE id = ?");
                $itemQuery->execute([$itemId]);
                $itemName = $itemQuery->fetchColumn();
                if ($itemName) {
                    $nameStmt = $pdo->prepare("SELECT * FROM ird_items WHERE LOWER(product_name) = LOWER(?) AND LOWER(tipe_ird) = LOWER(?) AND status = 'Aktif' ORDER BY id DESC LIMIT 1");
                    $nameStmt->execute([$itemName, $tipe]);
                    $row = $nameStmt->fetch();
                }
            } else {
                // Process or Final: check parts_reguler
                $partQuery = $pdo->prepare("SELECT nama_part, nomor_part, kode_part FROM parts_reguler WHERE id = ?");
                $partQuery->execute([$itemId]);
                $pData = $partQuery->fetch();
                if ($pData) {
                    $pStmt = $pdo->prepare("SELECT * FROM ird_items WHERE (LOWER(product_name) = LOWER(?) OR LOWER(product_no) = LOWER(?) OR LOWER(kode_item) = LOWER(?)) AND LOWER(tipe_ird) = LOWER(?) AND status = 'Aktif' ORDER BY id DESC LIMIT 1");
                    $pStmt->execute([$pData['nama_part'], $pData['nomor_part'], $pData['kode_part'], $tipe]);
                    $row = $pStmt->fetch();
                }
            }
        }

        if (!$row && $kodePart) {
            $partStmt = $pdo->prepare("SELECT * FROM ird_items WHERE (kode_item LIKE ? OR product_name LIKE ? OR product_no LIKE ?) AND LOWER(tipe_ird) = LOWER(?) AND status = 'Aktif' ORDER BY id DESC LIMIT 1");
            $kw = "%{$kodePart}%";
            $partStmt->execute([$kw, $kw, $kw, $tipe]);
            $row = $partStmt->fetch();
        }

        if ($row) {
            $row['illustrations'] = json_decode($row['illustrations'] ?: '[]', true);
            $row['point_checks'] = json_decode($row['point_checks'] ?: '[]', true);
            jsonResponse(['success' => true, 'found' => true, 'data' => $row]);
        } else {
            jsonResponse(['success' => true, 'found' => false, 'data' => null]);
        }
        break;

    // -------------------------------------------------------------
    // 4. SAVE / UPDATE IRD ITEM
    // -------------------------------------------------------------
    case 'save':
        if (!$canEdit) {
            jsonResponse(['success' => false, 'message' => 'Anda tidak memiliki hak akses untuk mengedit Database IRD!'], 403);
        }

        $id = !empty($data['id']) ? (int)$data['id'] : null;
        $tipe_ird = trim($data['tipe_ird'] ?? 'Incoming');
        $item_id = !empty($data['item_id']) ? (int)$data['item_id'] : null;
        $product_name = trim($data['product_name'] ?? '');
        $product_no = trim($data['product_no'] ?? '-');
        $supplier_id = !empty($data['supplier_id']) ? (int)$data['supplier_id'] : null;
        $supplier_name = trim($data['supplier_name'] ?? '');
        $kategori = trim($data['kategori'] ?? 'Material');
        $form_code = trim($data['form_code'] ?? 'FORM-QC-01 REV.03');
        $rev_no = trim($data['rev_no'] ?? '00');
        $rev_note = trim($data['rev_note'] ?? 'Pembuatan Pertama');
        $rev_date = !empty($data['rev_date']) ? $data['rev_date'] : date('Y-m-d');
        $prepared_by = trim($data['prepared_by'] ?? ($currentUser['nama_mp'] ?? 'QC'));
        $approved_by = trim($data['approved_by'] ?? 'RAIZY');
        $inspected_by = trim($data['inspected_by'] ?? ($currentUser['nama_mp'] ?? 'SOLIKHIN'));
        $instrument_inspection = trim($data['instrument_inspection'] ?? 'Visual');
        $note = trim($data['note'] ?? '');
        $status = trim($data['status'] ?? 'Aktif');
        $hal = trim($data['hal'] ?? '1/1');
        $mesin_tonase = trim($data['mesin_tonase'] ?? '');
        $proses_name = trim($data['proses_name'] ?? 'Injection');
        $form_tanggal = trim($data['form_tanggal'] ?? '');
        $kolom_revisi = $data['kolom_revisi'] ?? [];
        $kolomRevisiJson = is_array($kolom_revisi) ? json_encode($kolom_revisi) : ($kolom_revisi ?: '[]');

        if (!$product_name) {
            jsonResponse(['success' => false, 'message' => 'Nama Produk (Product Name) wajib diisi!'], 400);
        }

        // Auto resolve supplier details if supplier_id given
        if ($supplier_id && empty($supplier_name)) {
            $supQ = $pdo->prepare("SELECT nama_supplier FROM suppliers WHERE id = ?");
            $supQ->execute([$supplier_id]);
            $supplier_name = $supQ->fetchColumn() ?: '';
        }

        // Auto resolve item code if item_id given
        
        $kode_item = trim($data['kode_item'] ?? '');

        if ($item_id && strtolower($tipe_ird) === 'process') {

            $partQ = $pdo->prepare("
                SELECT pr.*, c.nama_customer
                FROM parts_reguler pr
                LEFT JOIN customers c ON pr.customer_id = c.id
                WHERE pr.id = ?
                LIMIT 1
            ");
            $partQ->execute([$item_id]);
            $partData = $partQ->fetch(PDO::FETCH_ASSOC);

            if (!$partData) {
                jsonResponse([
                    'success' => false,
                    'message' => 'Part tidak ditemukan di Database Part Reguler.'
                ], 404);
            }

            if (strtolower($partData['status_pengecekan'] ?? '') !== 'aktif') {
                jsonResponse([
                    'success' => false,
                    'message' => 'Part yang dipilih tidak berstatus Aktif.'
                ], 400);
            }

            $product_name = $partData['nama_part'];
            $product_no = $partData['nomor_part'];
            $kode_item = $partData['kode_part'];
            $supplier_id = null;
            $supplier_name = $partData['nama_customer'] ?: '-';
            $kategori = 'Part';

        } elseif ($item_id && strtolower($tipe_ird) === 'incoming') {

            $itQ = $pdo->prepare("
                SELECT * FROM incoming_items WHERE id = ?
            ");
            $itQ->execute([$item_id]);
            $itData = $itQ->fetch(PDO::FETCH_ASSOC);

            if ($itData) {
                $kode_item = $itData['kode_item'];

                if (empty($kategori)) {
                    $kategori = $itData['kategori'];
                }

                if (!$supplier_id && $itData['supplier_id']) {
                    $supplier_id = $itData['supplier_id'];
                }
            }
        }

        if (empty($product_name)) {
            jsonResponse([
                'success' => false,
                'message' => 'Nama Produk wajib diisi atau dipilih.'
            ], 400);
        }

        if (empty($kode_item)) {
            $kode_item = "{$product_name} | {$product_no} | {$supplier_name}";
        }

        
        // Point checks JSON - Incoming, Process, and Final
        $point_checks = $data['point_checks'] ?? [];

        if (!is_array($point_checks) || empty($point_checks)) {
            jsonResponse([
                'success' => false,
                'message' => 'Minimal harus ada satu point pemeriksaan.'
            ], 400);
        }

        foreach ($point_checks as $index => &$point) {
            $point['no'] = $index + 1;
            $point['item_checked'] = trim($point['item_checked'] ?? ($point['point_name'] ?? ''));
            $point['methode'] = trim($point['methode'] ?? '');
            $point['standard'] = trim($point['standard'] ?? '');
            $point['category'] = !empty($point['category']) ? trim($point['category']) : 'Dimensi';
            $point['period'] = !empty($point['period']) ? trim($point['period']) : 'N1';
            $point['sample_count'] = (int)($point['sample_count'] ?? 5);
            if (!isset($point['sub_points']) || !is_array($point['sub_points'])) {
                $point['sub_points'] = [];
            }
        }
        unset($point);

        $pointChecksJson = json_encode(
            $point_checks,
            JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES
        );

        // Illustrations JSON
        $illustrations = $data['illustrations'] ?? [];
        if (!is_array($illustrations)) $illustrations = [];
        $illustrationsJson = json_encode($illustrations);

        if ($id) {
            $stmt = $pdo->prepare("UPDATE ird_items SET 
                tipe_ird=?, item_id=?, kode_item=?, product_name=?, product_no=?,
                supplier_id=?, supplier_name=?, kategori=?, form_code=?, rev_no=?,
                rev_note=?, rev_date=?, prepared_by=?, approved_by=?, inspected_by=?,
                instrument_inspection=?, note=?, illustrations=?, point_checks=?, status=?,
                hal=?, mesin_tonase=?, proses_name=?, form_tanggal=?, kolom_revisi=?,
                updated_at=CURRENT_TIMESTAMP
                WHERE id=?");
            $stmt->execute([
                $tipe_ird, $item_id, $kode_item, $product_name, $product_no,
                $supplier_id, $supplier_name, $kategori, $form_code, $rev_no,
                $rev_note, $rev_date, $prepared_by, $approved_by, $inspected_by,
                $instrument_inspection, $note, $illustrationsJson, $pointChecksJson, $status,
                $hal, $mesin_tonase, $proses_name, $form_tanggal, $kolomRevisiJson,
                $id
            ]);
            jsonResponse(['success' => true, 'message' => 'Master IRD Item berhasil diperbarui.', 'id' => $id]);
        } else {
            $stmt = $pdo->prepare("INSERT INTO ird_items (
                tipe_ird, item_id, kode_item, product_name, product_no,
                supplier_id, supplier_name, kategori, form_code, rev_no,
                rev_note, rev_date, prepared_by, approved_by, inspected_by,
                instrument_inspection, note, illustrations, point_checks, status,
                hal, mesin_tonase, proses_name, form_tanggal, kolom_revisi
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
            $stmt->execute([
                $tipe_ird, $item_id, $kode_item, $product_name, $product_no,
                $supplier_id, $supplier_name, $kategori, $form_code, $rev_no,
                $rev_note, $rev_date, $prepared_by, $approved_by, $inspected_by,
                $instrument_inspection, $note, $illustrationsJson, $pointChecksJson, $status,
                $hal, $mesin_tonase, $proses_name, $form_tanggal, $kolomRevisiJson
            ]);
            $newId = $pdo->lastInsertId();
            jsonResponse(['success' => true, 'message' => 'Master IRD Item baru berhasil dibuat.', 'id' => $newId]);
        }
        break;

    // -------------------------------------------------------------
    // 5. UPLOAD ILLUSTRATION IMAGE
    // -------------------------------------------------------------
    case 'upload_illustration':
        if (!$canEdit) {
            jsonResponse(['success' => false, 'message' => 'Anda tidak memiliki hak akses upload gambar!'], 403);
        }

        if (empty($_FILES['image']) || $_FILES['image']['error'] !== UPLOAD_ERR_OK) {
            jsonResponse(['success' => false, 'message' => 'File gambar tidak ditemukan atau terjadi kesalahan saat upload!'], 400);
        }

        $file = $_FILES['image'];
        $allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/jpg'];
        $finfo = finfo_open(FILEINFO_MIME_TYPE);
        $mime = finfo_file($finfo, $file['tmp_name']);
        finfo_close($finfo);

        if (!in_array($mime, $allowedTypes)) {
            jsonResponse(['success' => false, 'message' => 'Hanya format gambar JPG, PNG, atau WEBP yang diperbolehkan!'], 400);
        }

        $uploadDir = __DIR__ . '/../uploads/ird';
        if (!is_dir($uploadDir)) {
            mkdir($uploadDir, 0777, true);
        }

        $ext = strtolower(pathinfo($file['name'], PATHINFO_EXTENSION)) ?: 'jpg';
        $filename = 'ird_' . time() . '_' . mt_rand(1000, 9999) . '.' . $ext;
        $destPath = $uploadDir . '/' . $filename;

        if (move_uploaded_file($file['tmp_name'], $destPath)) {
            jsonResponse([
                'success' => true,
                'file_path' => 'uploads/ird/' . $filename,
                'file_name' => $file['name'],
                'message' => 'Foto ilustrasi berhasil diupload!'
            ]);
        } else {
            jsonResponse(['success' => false, 'message' => 'Gagal memindahkan file upload.'], 500);
        }
        break;

    // -------------------------------------------------------------
    // 6. DUPLICATE IRD ITEM
    // -------------------------------------------------------------
    case 'duplicate':
        if (!$canEdit) {
            jsonResponse(['success' => false, 'message' => 'Akses ditolak!'], 403);
        }

        $id = (int)($data['id'] ?? 0);
        $targetItemId = !empty($data['target_item_id']) ? (int)$data['target_item_id'] : null;

        $stmt = $pdo->prepare("SELECT * FROM ird_items WHERE id = ?");
        $stmt->execute([$id]);
        $source = $stmt->fetch();

        if (!$source) {
            jsonResponse(['success' => false, 'message' => 'Data IRD sumber tidak ditemukan!'], 404);
        }

        $newProductName = $source['product_name'] . ' (Copy)';
        $newProductNo = $source['product_no'];
        $newSupplierId = $source['supplier_id'];
        $newSupplierName = $source['supplier_name'];
        $newKodeItem = $source['kode_item'];

        if ($targetItemId) {
            $tgtQ = $pdo->prepare("SELECT * FROM incoming_items WHERE id = ?");
            $tgtQ->execute([$targetItemId]);
            $tgtItem = $tgtQ->fetch();
            if ($tgtItem) {
                $newProductName = $tgtItem['nama_item'];
                $newProductNo = $tgtItem['nomor_item'];
                $newSupplierId = $tgtItem['supplier_id'];
                $newKodeItem = $tgtItem['kode_item'];
                if ($newSupplierId) {
                    $supQ = $pdo->prepare("SELECT nama_supplier FROM suppliers WHERE id = ?");
                    $supQ->execute([$newSupplierId]);
                    $newSupplierName = $supQ->fetchColumn() ?: $newSupplierName;
                }
            }
        }

        $insStmt = $pdo->prepare("INSERT INTO ird_items (
            tipe_ird, item_id, kode_item, product_name, product_no,
            supplier_id, supplier_name, kategori, form_code, rev_no,
            rev_note, rev_date, prepared_by, approved_by, inspected_by,
            instrument_inspection, note, illustrations, point_checks, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");

        $insStmt->execute([
            $source['tipe_ird'],
            $targetItemId ?: $source['item_id'],
            $newKodeItem,
            $newProductName,
            $newProductNo,
            $newSupplierId,
            $newSupplierName,
            $source['kategori'],
            $source['form_code'],
            '00',
            'Duplikasi dari ' . $source['product_name'],
            date('Y-m-d'),
            $currentUser['nama_mp'],
            $source['approved_by'],
            $source['inspected_by'],
            $source['instrument_inspection'],
            $source['note'],
            $source['illustrations'],
            $source['point_checks'],
            'Aktif'
        ]);

        $newId = $pdo->lastInsertId();
        jsonResponse([
            'success' => true,
            'message' => "IRD berhasil diduplikasi menjadi [{$newProductName}]!",
            'new_id' => $newId
        ]);
        break;

    // -------------------------------------------------------------
    // 7. DELETE IRD ITEM
    // -------------------------------------------------------------
    case 'delete':
        if (!isEditorRole($currentUser['role'])) {
            jsonResponse(['success' => false, 'message' => 'Hanya Admin/QA/Leader yang dapat menghapus Master IRD!'], 403);
        }

        $id = (int)($data['id'] ?? 0);
        if (!$id) {
            jsonResponse(['success' => false, 'message' => 'ID IRD tidak valid!'], 400);
        }

        $delStmt = $pdo->prepare("DELETE FROM ird_items WHERE id = ?");
        $delStmt->execute([$id]);

        jsonResponse(['success' => true, 'message' => 'Master IRD Item berhasil dihapus.']);
        break;

    // -------------------------------------------------------------
    // 8. COMPILED SHEET DATA (FOR FORM-QC-01, FORM-QC-02, FORM-QC-03)
    // -------------------------------------------------------------
    case 'sheet_data':
        $reportId = !empty($_GET['report_id']) ? (int)$_GET['report_id'] : null;
        $reportType = trim($_GET['report_type'] ?? 'incoming'); // 'incoming', 'ipqc_proses', 'ipqc_assy', 'outgoing'
        $irdId = !empty($_GET['ird_id']) ? (int)$_GET['ird_id'] : null;

        $report = null;
        $ird = null;

        if ($reportId) {
            if ($reportType === 'ipqc_proses') {
                $rStmt = $pdo->prepare("
                    SELECT ip.*, pr.kode_part, pr.nama_part, pr.nomor_part, pr.type, pr.kode_mold,
                           c.nama_customer, mp.nama_mp as prod_nama, u.nama_mp as qc_nama, u.stamp as qc_stamp
                    FROM ipqc_proses ip
                    JOIN parts_reguler pr ON ip.kode_part_id = pr.id
                    LEFT JOIN customers c ON pr.customer_id = c.id
                    LEFT JOIN manpower_prod mp ON ip.mp_prod_id = mp.id
                    LEFT JOIN users u ON ip.mp_qc_id = u.id
                    WHERE ip.id = ?
                ");
                $rStmt->execute([$reportId]);
                $report = $rStmt->fetch();
                if ($report) {
                    $report['validation_data'] = json_decode($report['validation_data'] ?: '{}', true);
                    $report['periode_awal'] = json_decode($report['periode_awal'] ?: '{}', true);
                    $report['periode_tengah'] = json_decode($report['periode_tengah'] ?: '{}', true);
                    $report['periode_akhir'] = json_decode($report['periode_akhir'] ?: '{}', true);
                    $report['temuan_ng'] = json_decode($report['temuan_ng'] ?: '[]', true);
                    $report['ird_results'] = json_decode($report['ird_results'] ?: '[]', true);
                    if (!empty($report['ird_id'])) {
                        $irdId = (int)$report['ird_id'];
                    } else {
                        $fIrd = $pdo->prepare("SELECT id FROM ird_items WHERE item_id = ? AND LOWER(tipe_ird) = 'process' AND status = 'Aktif' ORDER BY id DESC LIMIT 1");
                        $fIrd->execute([$report['kode_part_id']]);
                        $irdId = $fIrd->fetchColumn();
                        if (!$irdId) {
                            $fFallback = $pdo->query("SELECT id FROM ird_items WHERE LOWER(tipe_ird) = 'process' AND status = 'Aktif' ORDER BY id DESC LIMIT 1");
                            $irdId = $fFallback->fetchColumn();
                        }
                    }
                }
            } elseif ($reportType === 'ipqc_assy') {
                $rStmt = $pdo->prepare("
                    SELECT ia.*, pr.kode_part, pr.nama_part, pr.nomor_part, pr.type, pr.kode_mold,
                           c.nama_customer, mp.nama_mp as prod_nama, u.nama_mp as qc_nama, u.stamp as qc_stamp
                    FROM ipqc_assy ia
                    JOIN parts_reguler pr ON ia.kode_part_id = pr.id
                    LEFT JOIN customers c ON pr.customer_id = c.id
                    LEFT JOIN manpower_prod mp ON ia.mp_prod_id = mp.id
                    LEFT JOIN users u ON ia.mp_qc_id = u.id
                    WHERE ia.id = ?
                ");
                $rStmt->execute([$reportId]);
                $report = $rStmt->fetch();
                if ($report) {
                    $report['periode_awal'] = json_decode($report['periode_awal'] ?: '{}', true);
                    $report['periode_tengah'] = json_decode($report['periode_tengah'] ?: '{}', true);
                    $report['periode_akhir'] = json_decode($report['periode_akhir'] ?: '{}', true);
                    $report['temuan_ng'] = json_decode($report['temuan_ng'] ?: '[]', true);
                    $report['ird_results'] = json_decode($report['ird_results'] ?: '[]', true);
                    if (!empty($report['ird_id'])) {
                        $irdId = (int)$report['ird_id'];
                    } else {
                        $fIrd = $pdo->prepare("SELECT id FROM ird_items WHERE item_id = ? AND LOWER(tipe_ird) = 'process' AND status = 'Aktif' ORDER BY id DESC LIMIT 1");
                        $fIrd->execute([$report['kode_part_id']]);
                        $irdId = $fIrd->fetchColumn();
                        if (!$irdId) {
                            $fFallback = $pdo->query("SELECT id FROM ird_items WHERE LOWER(tipe_ird) = 'process' AND status = 'Aktif' ORDER BY id DESC LIMIT 1");
                            $irdId = $fFallback->fetchColumn();
                        }
                    }
                }
            } elseif ($reportType === 'outgoing') {
                $rStmt = $pdo->prepare("
                    SELECT lo.*, c.nama_customer, u.nama_mp as qc_nama
                    FROM laporan_outgoing lo
                    LEFT JOIN customers c ON lo.customer_id = c.id
                    LEFT JOIN users u ON lo.created_by = u.id
                    WHERE lo.id = ?
                ");
                $rStmt->execute([$reportId]);
                $report = $rStmt->fetch();
                if ($report) {
                    $report['temuan_ng'] = json_decode($report['temuan_ng'] ?: '[]', true);
                    $report['ird_results'] = json_decode($report['ird_results'] ?: '[]', true);
                    if (!empty($report['ird_id'])) {
                        $irdId = (int)$report['ird_id'];
                    } else {
                        $targetOutTipe = (($report['type_outgoing'] ?? '') === 'export') ? 'export' : 'final';
                        $fIrd = $pdo->prepare("SELECT id FROM ird_items WHERE (kode_item LIKE ? OR product_name LIKE ?) AND LOWER(tipe_ird) = ? AND status = 'Aktif' ORDER BY id DESC LIMIT 1");
                        $kw = "%{$report['kode_part']}%";
                        $fIrd->execute([$kw, $kw, $targetOutTipe]);
                        $irdId = $fIrd->fetchColumn();
                        if (!$irdId && $targetOutTipe === 'export') {
                            $fIrd->execute([$kw, $kw, 'final']);
                            $irdId = $fIrd->fetchColumn();
                        }
                        if (!$irdId) {
                            $fFallback = $pdo->prepare("SELECT id FROM ird_items WHERE LOWER(tipe_ird) = ? AND status = 'Aktif' ORDER BY id DESC LIMIT 1");
                            $fFallback->execute([$targetOutTipe]);
                            $irdId = $fFallback->fetchColumn();
                        }
                    }
                }
            } else {
                // Incoming
                $rStmt = $pdo->prepare("
                    SELECT li.*, ii.kode_item, ii.nama_item, ii.nomor_item, ii.kategori, s.nama_supplier 
                    FROM laporan_incoming li
                    LEFT JOIN incoming_items ii ON li.incoming_item_id = ii.id
                    LEFT JOIN suppliers s ON ii.supplier_id = s.id
                    WHERE li.id = ?
                ");
                $rStmt->execute([$reportId]);
                $report = $rStmt->fetch();

                if ($report) {
                    $report['problem_items'] = json_decode($report['problem_items'] ?: '[]', true);
                    $report['ird_results'] = json_decode($report['ird_results'] ?: '[]', true);
                    if (!empty($report['ird_id'])) {
                        $irdId = (int)$report['ird_id'];
                    } else {
                        $findIrd = $pdo->prepare("SELECT id FROM ird_items WHERE item_id = ? AND LOWER(tipe_ird) = 'incoming' LIMIT 1");
                        $findIrd->execute([$report['incoming_item_id']]);
                        $irdId = $findIrd->fetchColumn();
                    }
                }
            }
        }

        if ($irdId) {
            $iStmt = $pdo->prepare("SELECT * FROM ird_items WHERE id = ?");
            $iStmt->execute([$irdId]);
            $ird = $iStmt->fetch();
            if ($ird) {
                $ird['illustrations'] = json_decode($ird['illustrations'] ?: '[]', true);
                $ird['point_checks'] = json_decode($ird['point_checks'] ?: '[]', true);
                $ird['kolom_revisi'] = json_decode($ird['kolom_revisi'] ?: '[]', true);
            }
        }

        if (!$ird && !$report) {
            jsonResponse(['success' => false, 'message' => 'Data IRD atau Laporan tidak ditemukan!'], 404);
        }

        jsonResponse([
            'success' => true,
            'report_type' => $reportType,
            'ird' => $ird,
            'report' => $report
        ]);
        break;

    default:
        jsonResponse(['success' => false, 'message' => 'Aksi tidak dikenal.'], 404);
        break;
}
