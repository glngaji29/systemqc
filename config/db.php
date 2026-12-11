<?php
// config/db.php - Database configuration, schema auto-migration & seed data

$baseDir = dirname(__DIR__);
$dataDir = $baseDir . DIRECTORY_SEPARATOR . 'data';
$uploadDir = $baseDir . DIRECTORY_SEPARATOR . 'uploads';
$sessionDir = $dataDir . DIRECTORY_SEPARATOR . 'sessions';

if (!is_dir($dataDir)) {
    mkdir($dataDir, 0777, true);
}
if (!is_dir($uploadDir)) {
    mkdir($uploadDir, 0777, true);
}
if (!is_dir($sessionDir)) {
    mkdir($sessionDir, 0777, true);
}

if (session_status() === PHP_SESSION_NONE) {
    session_save_path($sessionDir);
    session_start();
}

$dbPath = $dataDir . DIRECTORY_SEPARATOR . 'systemqc.sqlite';

try {
    $pdo = new PDO("sqlite:" . $dbPath);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
    $pdo->exec("PRAGMA foreign_keys = ON;");
    $pdo->exec("PRAGMA journal_mode = WAL;");
} catch (PDOException $e) {
    die(json_encode(['success' => false, 'message' => 'Database connection failed: ' . $e->getMessage()]));
}

function generateMasterCode($pdo, $type) {
    $config = [
        'Consumable' => ['prefix' => 'C', 'format' => 'C%02d'],
        'Alat Ukur'  => ['prefix' => 'AU', 'format' => 'AU%02d'],
        'ATK'        => ['prefix' => 'ATK', 'format' => 'ATK-%02d']
    ];

    if (!isset($config[$type])) {
        throw new RuntimeException('Jenis kode tidak valid.');
    }

    $prefix = $config[$type]['prefix'];

    $stmt = $pdo->prepare("
        UPDATE code_sequences
        SET last_number = last_number + 1
        WHERE prefix = ?
        RETURNING last_number
    ");

    $stmt->execute([$prefix]);
    $number = $stmt->fetchColumn();

    if ($number === false) {
        throw new RuntimeException('Gagal membuat nomor kode otomatis.');
    }

    return sprintf($config[$type]['format'], $number);
}

// Function to initialize tables and initial seeds
function initDatabase($pdo) {
    // 1. Users / Manpower QC
    $pdo->exec("CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL,
        nama_mp TEXT NOT NULL,
        role TEXT NOT NULL,
        stamp TEXT DEFAULT '',
        line_mc TEXT DEFAULT '[]',
        line_assy TEXT DEFAULT '[]',
        permissions TEXT DEFAULT '[]',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )");

    // 2. Manpower Produksi
    $pdo->exec("CREATE TABLE IF NOT EXISTS manpower_prod (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nama_mp TEXT NOT NULL,
        kode_operator TEXT UNIQUE NOT NULL,
        role TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )");

    // 3. Customer
    $pdo->exec("CREATE TABLE IF NOT EXISTS customers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nama_customer TEXT UNIQUE NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )");

    // 4. Supplier
    $pdo->exec("CREATE TABLE IF NOT EXISTS suppliers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nama_supplier TEXT NOT NULL,
        kategori TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )");

    // 5. Database Incoming Items
    $pdo->exec("CREATE TABLE IF NOT EXISTS incoming_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        kode_item TEXT UNIQUE NOT NULL,
        nama_item TEXT NOT NULL,
        nomor_item TEXT NOT NULL,
        type_item TEXT DEFAULT '',
        kategori TEXT NOT NULL,
        supplier_id INTEGER,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (supplier_id) REFERENCES suppliers(id) ON DELETE SET NULL
    )");

    // 6. Database Part Reguler
    $pdo->exec("CREATE TABLE IF NOT EXISTS parts_reguler (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        kode_part TEXT UNIQUE NOT NULL,
        nama_part TEXT NOT NULL,
        nomor_part TEXT NOT NULL,
        type TEXT NOT NULL,
        customer_id INTEGER,
        kode_mold TEXT NOT NULL,
        status_pengecekan TEXT DEFAULT 'Aktif',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE SET NULL
    )");

    // 7. Database Part Export
    $pdo->exec("CREATE TABLE IF NOT EXISTS parts_export (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        kode_part TEXT UNIQUE NOT NULL,
        nama_part TEXT NOT NULL,
        nomor_part TEXT NOT NULL,
        type TEXT NOT NULL,
        kategori TEXT NOT NULL,
        status_pengecekan TEXT DEFAULT 'Aktif',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )");

    // 8. Database Jenis NG
    $pdo->exec("CREATE TABLE IF NOT EXISTS jenis_ng (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nama_ng TEXT UNIQUE NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )");

    // 9. Laporan Harian Incoming
    $pdo->exec("CREATE TABLE IF NOT EXISTS laporan_incoming (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        tanggal_waktu DATETIME NOT NULL,
        incoming_item_id INTEGER NOT NULL,
        no_lot TEXT NOT NULL,
        dokumen_pendukung TEXT DEFAULT '',
        qty_total REAL DEFAULT 0,
        satuan TEXT DEFAULT 'pcs',
        problem_items TEXT DEFAULT '[]',
        informasi_masalah TEXT DEFAULT '',
        tindakan TEXT DEFAULT '',
        status TEXT DEFAULT 'Open',
        created_by INTEGER,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (incoming_item_id) REFERENCES incoming_items(id),
        FOREIGN KEY (created_by) REFERENCES users(id)
    )");

    // 10. Daftar Problem Supplier
    $pdo->exec("CREATE TABLE IF NOT EXISTS problem_supplier (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        laporan_incoming_id INTEGER,
        tanggal_waktu DATETIME NOT NULL,
        supplier_id INTEGER NOT NULL,
        incoming_item_id INTEGER NOT NULL,
        nomor_item TEXT DEFAULT '',
        kategori TEXT DEFAULT '',
        no_lot TEXT DEFAULT '',
        problem TEXT NOT NULL,
        foto_ilustrasi TEXT DEFAULT '',
        qty REAL DEFAULT 0,
        freq_problem INTEGER DEFAULT 1,
        tanggal_problem_terakhir DATE,
        nama_operator TEXT DEFAULT '',
        lokasi_problem TEXT DEFAULT '',
        action_type TEXT DEFAULT 'Return',
        action_detail TEXT DEFAULT '{}',
        ims_detail TEXT DEFAULT '{}',
        status TEXT DEFAULT 'Open',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (supplier_id) REFERENCES suppliers(id),
        FOREIGN KEY (incoming_item_id) REFERENCES incoming_items(id)
    )");

    // 11. Laporan IPQC Proses (Mesin MC)
    $pdo->exec("CREATE TABLE IF NOT EXISTS ipqc_proses (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        tanggal DATE NOT NULL,
        mc_number TEXT NOT NULL,
        kode_part_id INTEGER NOT NULL,
        no_lot TEXT DEFAULT '',
        mp_prod_id INTEGER,
        mp_qc_id INTEGER,
        has_validation INTEGER DEFAULT 0,
        validation_data TEXT DEFAULT '{}',
        periode_awal TEXT DEFAULT '{}',
        periode_tengah TEXT DEFAULT '{}',
        periode_akhir TEXT DEFAULT '{}',
        temuan_ng TEXT DEFAULT '[]',
        informasi_problem TEXT DEFAULT '',
        tindakan TEXT DEFAULT '',
        status TEXT DEFAULT 'Open',
        alasan_close TEXT DEFAULT '',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (kode_part_id) REFERENCES parts_reguler(id),
        FOREIGN KEY (mp_prod_id) REFERENCES manpower_prod(id),
        FOREIGN KEY (mp_qc_id) REFERENCES users(id)
    )");

    // 12. Laporan IPQC Assy (Meja Assy)
    $pdo->exec("CREATE TABLE IF NOT EXISTS ipqc_assy (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        tanggal DATE NOT NULL,
        meja_number TEXT NOT NULL,
        kode_part_id INTEGER NOT NULL,
        no_lot TEXT DEFAULT '',
        mp_prod_id INTEGER,
        mp_qc_id INTEGER,
        periode_awal TEXT DEFAULT '{}',
        periode_tengah TEXT DEFAULT '{}',
        periode_akhir TEXT DEFAULT '{}',
        temuan_ng TEXT DEFAULT '[]',
        informasi_problem TEXT DEFAULT '',
        tindakan TEXT DEFAULT '',
        status TEXT DEFAULT 'Open',
        alasan_close TEXT DEFAULT '',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (kode_part_id) REFERENCES parts_reguler(id),
        FOREIGN KEY (mp_prod_id) REFERENCES manpower_prod(id),
        FOREIGN KEY (mp_qc_id) REFERENCES users(id)
    )");

    // 13. Laporan Outgoing (Reguler, Aji, Inoac, Export)
    $pdo->exec("CREATE TABLE IF NOT EXISTS laporan_outgoing (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        tanggal_waktu DATETIME NOT NULL,
        type_outgoing TEXT NOT NULL,
        kode_part TEXT NOT NULL,
        customer_id INTEGER,
        no_lot TEXT DEFAULT '',
        qty_delivery REAL DEFAULT 0,
        sampling_qty REAL DEFAULT 0,
        temuan_ng TEXT DEFAULT '[]',
        keputusan TEXT DEFAULT 'OK',
        status TEXT DEFAULT 'Close',
        catatan TEXT DEFAULT '',
        created_by INTEGER,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (customer_id) REFERENCES customers(id),
        FOREIGN KEY (created_by) REFERENCES users(id)
    )");

    // 14. Daftar Reject Harian
    $pdo->exec("CREATE TABLE IF NOT EXISTS daftar_reject (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        tanggal DATE NOT NULL,
        customer_id INTEGER,
        kode_part TEXT NOT NULL,
        no_lot TEXT DEFAULT '',
        qty_reject REAL DEFAULT 0,
        jenis_ng TEXT NOT NULL,
        penyebab TEXT DEFAULT '',
        penanganan TEXT DEFAULT '',
        pic TEXT DEFAULT '',
        status TEXT DEFAULT 'Open',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (customer_id) REFERENCES customers(id)
    )");

    // 15. Daftar Keluhan Pelanggan
    $pdo->exec("CREATE TABLE IF NOT EXISTS keluhan_pelanggan (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        tanggal DATE NOT NULL,
        customer_id INTEGER,
        kode_part TEXT NOT NULL,
        no_lot TEXT DEFAULT '',
        uraian TEXT NOT NULL,
        qty_komplain REAL DEFAULT 0,
        investigasi TEXT DEFAULT '',
        tindakan TEXT DEFAULT '',
        pic TEXT DEFAULT '',
        status TEXT DEFAULT 'Open',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (customer_id) REFERENCES customers(id)
    )");

    // 16. Corrective & Preventive Action (CAPA)
    $pdo->exec("CREATE TABLE IF NOT EXISTS capa (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        no_capa TEXT UNIQUE NOT NULL,
        tanggal DATE NOT NULL,
        sumber TEXT NOT NULL,
        deskripsi TEXT NOT NULL,
        root_cause TEXT DEFAULT '',
        corrective_action TEXT DEFAULT '',
        preventive_action TEXT DEFAULT '',
        pic TEXT DEFAULT '',
        target_selesai DATE,
        status TEXT DEFAULT 'Open',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )");

    
    // 17. Database Consumable
    $pdo->exec("CREATE TABLE IF NOT EXISTS consumables (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        kode TEXT NOT NULL UNIQUE,
        item TEXT NOT NULL,
        merk TEXT DEFAULT '',
        type TEXT NOT NULL,
        uom TEXT NOT NULL,
        harga REAL DEFAULT 0,
        lampiran TEXT DEFAULT '',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )");

    // 18. Master Jenis Alat Ukur (Dinamis)
    $pdo->exec("CREATE TABLE IF NOT EXISTS alat_ukur_jenis (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nama_jenis TEXT NOT NULL COLLATE NOCASE UNIQUE,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )");

    // 19. Database Registrasi Alat Ukur
    $pdo->exec("CREATE TABLE IF NOT EXISTS alat_ukur (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        jenis_id INTEGER NOT NULL,
        nama_alat_ukur TEXT NOT NULL,
        merk TEXT DEFAULT '',
        serial_no TEXT DEFAULT '',
        date_reg DATE,
        kode TEXT NOT NULL UNIQUE,
        dept TEXT DEFAULT '',
        pic TEXT DEFAULT '',
        ketelitian TEXT DEFAULT '',
        std_penyimpangan TEXT DEFAULT '',
        status_layak_pakai TEXT DEFAULT 'Ya',
        status_kalibrasi TEXT DEFAULT 'Tidak',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (jenis_id) REFERENCES alat_ukur_jenis(id)
            ON DELETE RESTRICT
    )");
    // 20. Sequence kode otomatis
$pdo->exec("
    CREATE TABLE IF NOT EXISTS code_sequences (
        prefix TEXT PRIMARY KEY,
        last_number INTEGER NOT NULL DEFAULT 0
    )
");
// Inisialisasi sequence berdasarkan kode yang sudah terdaftar
$prefixTables = [
    'C'   => ['consumables'],
    'AU'  => ['consumables', 'alat_ukur'],
    'ATK' => ['consumables']
];

foreach ($prefixTables as $prefix => $tables) {
    $maxNumber = 0;

    foreach ($tables as $table) {
        $rows = $pdo->query("SELECT kode FROM {$table}")->fetchAll(PDO::FETCH_COLUMN);

        foreach ($rows as $existingCode) {
            if (preg_match('/^' . preg_quote($prefix, '/') . '-?(\d+)$/i', $existingCode, $match)) {
                $maxNumber = max($maxNumber, (int)$match[1]);
            }
        }
    }

    $stmt = $pdo->prepare("
        INSERT OR IGNORE INTO code_sequences (prefix, last_number)
        VALUES (?, ?)
    ");
    $stmt->execute([$prefix, $maxNumber]);
}

    // Index untuk pencarian alat ukur berdasarkan jenis
    $pdo->exec("
        CREATE INDEX IF NOT EXISTS idx_alat_ukur_jenis
        ON alat_ukur(jenis_id)
    ");

    // 21. Database IRD Items (Inspection Result Data - Incoming, Process, Final Inspection)
    $pdo->exec("CREATE TABLE IF NOT EXISTS ird_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        tipe_ird TEXT NOT NULL DEFAULT 'Incoming',
        item_id INTEGER DEFAULT NULL,
        kode_item TEXT NOT NULL,
        product_name TEXT NOT NULL,
        product_no TEXT DEFAULT '',
        supplier_id INTEGER DEFAULT NULL,
        supplier_name TEXT DEFAULT '',
        kategori TEXT DEFAULT '',
        form_code TEXT DEFAULT 'FORM-QC-01 REV.03',
        rev_no TEXT DEFAULT '00',
        rev_note TEXT DEFAULT 'Pembuatan Pertama',
        rev_date DATE DEFAULT (CURRENT_DATE),
        prepared_by TEXT DEFAULT 'NUR C',
        approved_by TEXT DEFAULT 'RAIZY',
        inspected_by TEXT DEFAULT 'SOLIKHIN',
        instrument_inspection TEXT DEFAULT 'Visual',
        note TEXT DEFAULT '',
        illustrations TEXT DEFAULT '[]',
        point_checks TEXT DEFAULT '[]',
        status TEXT DEFAULT 'Aktif',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )");

    // Migration kolom tambahan di ird_items untuk Process & Final
    $colsIrd = array_column($pdo->query("PRAGMA table_info(ird_items)")->fetchAll(PDO::FETCH_ASSOC), 'name');
    if (!in_array('hal', $colsIrd, true)) {
        $pdo->exec("ALTER TABLE ird_items ADD COLUMN hal TEXT DEFAULT '1/1'");
    }
    if (!in_array('mesin_tonase', $colsIrd, true)) {
        $pdo->exec("ALTER TABLE ird_items ADD COLUMN mesin_tonase TEXT DEFAULT ''");
    }
    if (!in_array('proses_name', $colsIrd, true)) {
        $pdo->exec("ALTER TABLE ird_items ADD COLUMN proses_name TEXT DEFAULT 'Injection'");
    }
    if (!in_array('form_tanggal', $colsIrd, true)) {
        $pdo->exec("ALTER TABLE ird_items ADD COLUMN form_tanggal TEXT DEFAULT ''");
    }
    if (!in_array('kolom_revisi', $colsIrd, true)) {
        $pdo->exec("ALTER TABLE ird_items ADD COLUMN kolom_revisi TEXT DEFAULT '[]'");
    }

    // Migration kolom IRD di laporan_incoming
    $columns = $pdo->query("PRAGMA table_info(laporan_incoming)")->fetchAll(PDO::FETCH_ASSOC);
    $colNames = array_column($columns, 'name');
    if (!in_array('ird_id', $colNames, true)) {
        $pdo->exec("ALTER TABLE laporan_incoming ADD COLUMN ird_id INTEGER DEFAULT NULL");
    }
    if (!in_array('ird_results', $colNames, true)) {
        $pdo->exec("ALTER TABLE laporan_incoming ADD COLUMN ird_results TEXT DEFAULT '[]'");
    }
    if (!in_array('ird_overall_judgment', $colNames, true)) {
        $pdo->exec("ALTER TABLE laporan_incoming ADD COLUMN ird_overall_judgment TEXT DEFAULT 'OK'");
    }
    if (!in_array('ird_inspected_by', $colNames, true)) {
        $pdo->exec("ALTER TABLE laporan_incoming ADD COLUMN ird_inspected_by TEXT DEFAULT ''");
    }
    if (!in_array('ird_approved_by', $colNames, true)) {
        $pdo->exec("ALTER TABLE laporan_incoming ADD COLUMN ird_approved_by TEXT DEFAULT ''");
    }
    if (!in_array('foto_dokumen_ird', $colNames, true)) {
        $pdo->exec("ALTER TABLE laporan_incoming ADD COLUMN foto_dokumen_ird TEXT DEFAULT ''");
    }
    if (!in_array('foto_dokumen_coa', $colNames, true)) {
        $pdo->exec("ALTER TABLE laporan_incoming ADD COLUMN foto_dokumen_coa TEXT DEFAULT ''");
    }
    if (!in_array('ird_instrument', $colNames, true)) {
        $pdo->exec("ALTER TABLE laporan_incoming ADD COLUMN ird_instrument TEXT DEFAULT ''");
    }
    if (!in_array('ird_note', $colNames, true)) {
        $pdo->exec("ALTER TABLE laporan_incoming ADD COLUMN ird_note TEXT DEFAULT ''");
    }
    if (!in_array('ird_approval_status', $colNames, true)) {
        $pdo->exec("ALTER TABLE laporan_incoming ADD COLUMN ird_approval_status TEXT DEFAULT 'pending_kabag'");
    }
    if (!in_array('ird_approval_note', $colNames, true)) {
        $pdo->exec("ALTER TABLE laporan_incoming ADD COLUMN ird_approval_note TEXT DEFAULT ''");
    }
    if (!in_array('ird_inspected_at', $colNames, true)) {
        $pdo->exec("ALTER TABLE laporan_incoming ADD COLUMN ird_inspected_at TEXT DEFAULT ''");
    }
    if (!in_array('ird_approved_at', $colNames, true)) {
        $pdo->exec("ALTER TABLE laporan_incoming ADD COLUMN ird_approved_at TEXT DEFAULT ''");
    }
    if (!in_array('ird_inspected_ttd', $colNames, true)) {
        $pdo->exec("ALTER TABLE laporan_incoming ADD COLUMN ird_inspected_ttd TEXT DEFAULT ''");
    }
    if (!in_array('ird_approved_ttd', $colNames, true)) {
        $pdo->exec("ALTER TABLE laporan_incoming ADD COLUMN ird_approved_ttd TEXT DEFAULT ''");
    }

    // Migration kolom ttd_photo di users
    $colsUsers = array_column($pdo->query("PRAGMA table_info(users)")->fetchAll(PDO::FETCH_ASSOC), 'name');
    if (!in_array('ttd_photo', $colsUsers, true)) {
        $pdo->exec("ALTER TABLE users ADD COLUMN ttd_photo TEXT DEFAULT ''");
    }

    // Migration kolom IRD di ipqc_proses
    $colsProses = array_column($pdo->query("PRAGMA table_info(ipqc_proses)")->fetchAll(PDO::FETCH_ASSOC), 'name');
    if (!in_array('ird_id', $colsProses, true)) {
        $pdo->exec("ALTER TABLE ipqc_proses ADD COLUMN ird_id INTEGER DEFAULT NULL");
    }
    if (!in_array('ird_results', $colsProses, true)) {
        $pdo->exec("ALTER TABLE ipqc_proses ADD COLUMN ird_results TEXT DEFAULT '[]'");
    }
    if (!in_array('ird_overall_judgment', $colsProses, true)) {
        $pdo->exec("ALTER TABLE ipqc_proses ADD COLUMN ird_overall_judgment TEXT DEFAULT 'OK'");
    }

    // Migration kolom IRD di ipqc_assy
    $colsAssy = array_column($pdo->query("PRAGMA table_info(ipqc_assy)")->fetchAll(PDO::FETCH_ASSOC), 'name');
    if (!in_array('ird_id', $colsAssy, true)) {
        $pdo->exec("ALTER TABLE ipqc_assy ADD COLUMN ird_id INTEGER DEFAULT NULL");
    }
    if (!in_array('ird_results', $colsAssy, true)) {
        $pdo->exec("ALTER TABLE ipqc_assy ADD COLUMN ird_results TEXT DEFAULT '[]'");
    }
    if (!in_array('ird_overall_judgment', $colsAssy, true)) {
        $pdo->exec("ALTER TABLE ipqc_assy ADD COLUMN ird_overall_judgment TEXT DEFAULT 'OK'");
    }

    // Migration kolom IRD di laporan_outgoing
    $colsOut = array_column($pdo->query("PRAGMA table_info(laporan_outgoing)")->fetchAll(PDO::FETCH_ASSOC), 'name');
    if (!in_array('ird_id', $colsOut, true)) {
        $pdo->exec("ALTER TABLE laporan_outgoing ADD COLUMN ird_id INTEGER DEFAULT NULL");
    }
    if (!in_array('ird_results', $colsOut, true)) {
        $pdo->exec("ALTER TABLE laporan_outgoing ADD COLUMN ird_results TEXT DEFAULT '[]'");
    }
    if (!in_array('ird_overall_judgment', $colsOut, true)) {
        $pdo->exec("ALTER TABLE laporan_outgoing ADD COLUMN ird_overall_judgment TEXT DEFAULT 'OK'");
    }
    if (!in_array('label_tag_conform', $colsOut, true)) {
        $pdo->exec("ALTER TABLE laporan_outgoing ADD COLUMN label_tag_conform TEXT DEFAULT 'Yes'");
    }
    if (!in_array('foto_dokumen_ird', $colsOut, true)) {
        $pdo->exec("ALTER TABLE laporan_outgoing ADD COLUMN foto_dokumen_ird TEXT DEFAULT ''");
    }
    if (!in_array('foto_dokumen_label', $colsOut, true)) {
        $pdo->exec("ALTER TABLE laporan_outgoing ADD COLUMN foto_dokumen_label TEXT DEFAULT ''");
    }
    if (!in_array('ird_inspected_by', $colsOut, true)) {
        $pdo->exec("ALTER TABLE laporan_outgoing ADD COLUMN ird_inspected_by TEXT DEFAULT ''");
    }
    if (!in_array('ird_approved_by', $colsOut, true)) {
        $pdo->exec("ALTER TABLE laporan_outgoing ADD COLUMN ird_approved_by TEXT DEFAULT ''");
    }
    if (!in_array('kode_part_id', $colsOut, true)) {
        $pdo->exec("ALTER TABLE laporan_outgoing ADD COLUMN kode_part_id INTEGER DEFAULT NULL");
    }
    if (!in_array('kedatangan_data', $colsOut, true)) {
        $pdo->exec("ALTER TABLE laporan_outgoing ADD COLUMN kedatangan_data TEXT DEFAULT '[]'");
    }
    if (!in_array('operator_name', $colsOut, true)) {
        $pdo->exec("ALTER TABLE laporan_outgoing ADD COLUMN operator_name TEXT DEFAULT ''");
    }
    if (!in_array('informasi_problem', $colsOut, true)) {
        $pdo->exec("ALTER TABLE laporan_outgoing ADD COLUMN informasi_problem TEXT DEFAULT ''");
    }
    if (!in_array('tindakan', $colsOut, true)) {
        $pdo->exec("ALTER TABLE laporan_outgoing ADD COLUMN tindakan TEXT DEFAULT ''");
    }
    if (!in_array('qty_wip', $colsOut, true)) {
        $pdo->exec("ALTER TABLE laporan_outgoing ADD COLUMN qty_wip TEXT DEFAULT ''");
    }
    if (!in_array('qty_schedule_delivery', $colsOut, true)) {
        $pdo->exec("ALTER TABLE laporan_outgoing ADD COLUMN qty_schedule_delivery TEXT DEFAULT ''");
    }

    // Seed data IRD jika belum ada
    $irdCount = $pdo->query("SELECT COUNT(*) FROM ird_items")->fetchColumn();
    if ($irdCount == 0) {
        seedIrdData($pdo);
    }

    // Pastikan user yang sudah ada memiliki hak akses db_ird
    syncUserIrdPermissions($pdo);

    // Check if initial users exist, if not seed initial data
    $stmt = $pdo->query("SELECT COUNT(*) FROM users");
    if ($stmt->fetchColumn() == 0) {
        seedInitialData($pdo);
    }
}

// Function to seed initial IRD Data (from user sample reference)
function seedIrdData($pdo) {
    // 1. Pastikan supplier PT. ADYABINA PUTRAMAS ada
    $supStmt = $pdo->prepare("SELECT id FROM suppliers WHERE LOWER(nama_supplier) = LOWER(?)");
    $supStmt->execute(['PT. ADYABINA PUTRAMAS']);
    $supplierId = $supStmt->fetchColumn();
    if (!$supplierId) {
        $pdo->prepare("INSERT INTO suppliers (nama_supplier, kategori) VALUES (?, ?)")
            ->execute(['PT. ADYABINA PUTRAMAS', 'Material']);
        $supplierId = $pdo->lastInsertId();
    }

    // 2. Pastikan item incoming ABS TOYOLAC 450G-20S ada
    $itemStmt = $pdo->prepare("SELECT id FROM incoming_items WHERE LOWER(nama_item) = LOWER(?)");
    $itemStmt->execute(['ABS TOYOLAC 450G-20S']);
    $itemId = $itemStmt->fetchColumn();
    $kodeItem = 'ABS TOYOLAC 450G-20S | 450G-20S | PT. ADYABINA PUTRAMAS';
    if (!$itemId) {
        $pdo->prepare("INSERT INTO incoming_items (kode_item, nama_item, nomor_item, type_item, kategori, supplier_id) VALUES (?, ?, ?, ?, ?, ?)")
            ->execute([$kodeItem, 'ABS TOYOLAC 450G-20S', '450G-20S', 'FRTP RESIN', 'Material', $supplierId]);
        $itemId = $pdo->lastInsertId();
    }

    // 3. Masukkan Master IRD Incoming sesuai gambar user
    $illustrations = json_encode(['uploads/ird/toyolac_bag.jpg', 'uploads/ird/toyolac_label.jpg']);
    $pointChecks = json_encode([
        [
            'no' => 1,
            'item_checked' => 'Grade Material',
            'methode' => 'Visual',
            'standard' => 'ABS 450S-20S',
            'sample_count' => 5
        ],
        [
            'no' => 2,
            'item_checked' => 'Warna',
            'methode' => 'Visual',
            'standard' => 'NATURAL (compare sample material)',
            'sample_count' => 5
        ],
        [
            'no' => 3,
            'item_checked' => 'Kemasan',
            'methode' => 'Visual',
            'standard' => 'Tidak rusak/sobek',
            'sample_count' => 5
        ],
        [
            'no' => 4,
            'item_checked' => 'Kondisi Material',
            'methode' => 'Visual',
            'standard' => 'Tidak basah, Tidak kotor, Tidak terkontaminasi',
            'sample_count' => 5
        ],
        [
            'no' => 5,
            'item_checked' => 'CoA/Mill Sheet',
            'methode' => 'Visual',
            'standard' => 'Sesuai standar spec CoA',
            'sample_count' => 5
        ]
    ]);

    $insIrd = $pdo->prepare("INSERT INTO ird_items (
        tipe_ird, item_id, kode_item, product_name, product_no,
        supplier_id, supplier_name, kategori, form_code, rev_no,
        rev_note, rev_date, prepared_by, approved_by, inspected_by,
        instrument_inspection, note, illustrations, point_checks, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");

    $insIrd->execute([
        'Incoming',
        $itemId,
        $kodeItem,
        'ABS TOYOLAC 450G-20S',
        '-',
        $supplierId,
        'PT. ADYABINA PUTRAMAS',
        'Material',
        'FORM-QC-01 REV.03',
        '00',
        'Pembuatan Pertama',
        '2025-03-10',
        'NUR C',
        'RAIZY',
        'SOLIKHIN',
        'Visual',
        'Standar inspeksi visual untuk raw material biji plastik ABS Toyolac 450G-20S sesuai FORM-QC-01 REV.03.',
        $illustrations,
        $pointChecks,
        'Aktif'
    ]);
}

// Function to synchronize db_ird permission for existing users
function syncUserIrdPermissions($pdo) {
    try {
        $users = $pdo->query("SELECT id, role, permissions FROM users")->fetchAll();
        $upd = $pdo->prepare("UPDATE users SET permissions = ? WHERE id = ?");
        foreach ($users as $u) {
            $perms = json_decode($u['permissions'] ?: '[]', true);
            if (!is_array($perms)) $perms = [];
            
            $modified = false;
            // Admin, Leader, QA, QT, Kabag, Incoming QC, IPQC, OQC should all have db_ird
            if (in_array($u['role'], ['Admin', 'Leader QC', 'QA', 'QT', 'Kabag', 'Incoming QC', 'IPQC', 'OQC', 'OQC Aji', 'OQC Inoac', 'OQC Export'])) {
                if (!in_array('db_ird', $perms)) {
                    $perms[] = 'db_ird';
                    $modified = true;
                }
            }
            if (in_array($u['role'], ['Admin', 'Leader QC', 'QA', 'QT', 'Kabag'])) {
                if (!in_array('approval_ird', $perms)) {
                    $perms[] = 'approval_ird';
                    $modified = true;
                }
            }
            if ($modified) {
                $upd->execute([json_encode($perms), $u['id']]);
            }
        }
    } catch (Exception $e) {
        // Silent fail if table not ready
    }
}

// Function to seed initial data
function seedInitialData($pdo) {
    $allSections = [
        'dashboard',
        'db_mp_qc',
        'db_mp_prod',
        'db_customer',
        'db_supplier',
        'db_incoming',
        'db_ird',
        'db_part_reguler',
        'db_part_export',
        'db_jenis_ng',
        'db_consumable',
        'db_alat_ukur',
        'lap_incoming',
        'lap_ipqc_proses',
        'lap_ipqc_assy',
        'lap_oqc_reguler',
        'lap_oqc_aji',
        'lap_oqc_inoac',
        'lap_oqc_export',
        'daftar_reject',
        'daftar_problem_supplier',
        'daftar_keluhan_pelanggan',
        'corrective_action',
        'preventive_action'
    ];
    $allSectionsJson = json_encode($allSections);

    // Initial users
    $users = [
        [
            'username' => 'admin',
            'password' => password_hash('admin123', PASSWORD_DEFAULT),
            'nama_mp' => 'Administrator QC',
            'role' => 'Admin',
            'stamp' => 'QC-ADM',
            'line_mc' => json_encode(array_map(fn($i) => sprintf("MC %02d", $i), range(1, 35))),
            'line_assy' => json_encode(array_map(fn($i) => sprintf("Meja Assy %02d", $i), range(1, 13))),
            'permissions' => $allSectionsJson
        ],
        [
            'username' => 'leader',
            'password' => password_hash('leader123', PASSWORD_DEFAULT),
            'nama_mp' => 'Ahmad Fauzi',
            'role' => 'Leader QC',
            'stamp' => 'LDR-01',
            'line_mc' => json_encode(array_map(fn($i) => sprintf("MC %02d", $i), range(1, 35))),
            'line_assy' => json_encode(array_map(fn($i) => sprintf("Meja Assy %02d", $i), range(1, 13))),
            'permissions' => $allSectionsJson
        ],
        [
            'username' => 'qa',
            'password' => password_hash('qa123', PASSWORD_DEFAULT),
            'nama_mp' => 'Rina Wijaya',
            'role' => 'QA',
            'stamp' => 'QA-01',
            'line_mc' => json_encode(array_map(fn($i) => sprintf("MC %02d", $i), range(1, 35))),
            'line_assy' => json_encode(array_map(fn($i) => sprintf("Meja Assy %02d", $i), range(1, 13))),
            'permissions' => $allSectionsJson
        ],
        [
            'username' => 'qt',
            'password' => password_hash('qt123', PASSWORD_DEFAULT),
            'nama_mp' => 'Bambang Irawan',
            'role' => 'QT',
            'stamp' => 'QT-01',
            'line_mc' => json_encode(array_map(fn($i) => sprintf("MC %02d", $i), range(1, 35))),
            'line_assy' => json_encode(array_map(fn($i) => sprintf("Meja Assy %02d", $i), range(1, 13))),
            'permissions' => $allSectionsJson
        ],
        [
            'username' => 'kabag',
            'password' => password_hash('kabag123', PASSWORD_DEFAULT),
            'nama_mp' => 'Hendra Kusuma, ST',
            'role' => 'Kabag',
            'stamp' => 'MGR-QC',
            'line_mc' => json_encode(array_map(fn($i) => sprintf("MC %02d", $i), range(1, 35))),
            'line_assy' => json_encode(array_map(fn($i) => sprintf("Meja Assy %02d", $i), range(1, 13))),
            'permissions' => $allSectionsJson
        ],
        [
            'username' => 'incoming',
            'password' => password_hash('qc123', PASSWORD_DEFAULT),
            'nama_mp' => 'Dwi Handayani',
            'role' => 'Incoming QC',
            'stamp' => 'INC-01',
            'line_mc' => '[]',
            'line_assy' => '[]',
            'permissions' => json_encode(['dashboard', 'db_incoming', 'db_ird', 'db_supplier', 'db_jenis_ng', 'lap_incoming', 'daftar_problem_supplier'])
        ],
        [
            'username' => 'ipqc',
            'password' => password_hash('qc123', PASSWORD_DEFAULT),
            'nama_mp' => 'Rizki Pratama',
            'role' => 'IPQC',
            'stamp' => 'QC-01',
            'line_mc' => json_encode(['MC 01', 'MC 02', 'MC 03', 'MC 04', 'MC 05', 'MC 06', 'MC 07', 'MC 08']),
            'line_assy' => json_encode(['Meja Assy 01', 'Meja Assy 02', 'Meja Assy 03', 'Meja Assy 04']),
            'permissions' => json_encode(['dashboard', 'lap_ipqc_proses', 'lap_ipqc_assy', 'db_part_reguler', 'db_jenis_ng'])
        ],
        [
            'username' => 'oqc',
            'password' => password_hash('qc123', PASSWORD_DEFAULT),
            'nama_mp' => 'Fajar Sidik',
            'role' => 'OQC',
            'stamp' => 'OQC-01',
            'line_mc' => '[]',
            'line_assy' => '[]',
            'permissions' => json_encode(['dashboard', 'lap_oqc_reguler', 'db_part_reguler', 'daftar_reject'])
        ],
        [
            'username' => 'oqc_aji',
            'password' => password_hash('qc123', PASSWORD_DEFAULT),
            'nama_mp' => 'Surya Saputra',
            'role' => 'OQC Aji',
            'stamp' => 'OQC-AJI',
            'line_mc' => '[]',
            'line_assy' => '[]',
            'permissions' => json_encode(['dashboard', 'lap_oqc_aji', 'db_part_reguler', 'daftar_reject'])
        ],
        [
            'username' => 'oqc_inoac',
            'password' => password_hash('qc123', PASSWORD_DEFAULT),
            'nama_mp' => 'Arif Budiman',
            'role' => 'OQC Inoac',
            'stamp' => 'OQC-INO',
            'line_mc' => '[]',
            'line_assy' => '[]',
            'permissions' => json_encode(['dashboard', 'lap_oqc_inoac', 'db_part_reguler', 'daftar_reject'])
        ],
        [
            'username' => 'oqc_export',
            'password' => password_hash('qc123', PASSWORD_DEFAULT),
            'nama_mp' => 'Doni Hermawan',
            'role' => 'OQC Export',
            'stamp' => 'OQC-EXP',
            'line_mc' => '[]',
            'line_assy' => '[]',
            'permissions' => json_encode(['dashboard', 'lap_oqc_export', 'db_part_export', 'daftar_reject'])
        ]
    ];

    $uStmt = $pdo->prepare("INSERT INTO users (username, password, nama_mp, role, stamp, line_mc, line_assy, permissions) VALUES (?, ?, ?, ?, ?, ?, ?, ?)");
    foreach ($users as $u) {
        $uStmt->execute([$u['username'], $u['password'], $u['nama_mp'], $u['role'], $u['stamp'], $u['line_mc'], $u['line_assy'], $u['permissions']]);
    }

    // Initial Manpower Produksi
    $mpProd = [
        ['nama_mp' => 'Budi Santoso', 'kode_operator' => 'OP-INJ-01', 'role' => 'injection'],
        ['nama_mp' => 'Siti Aminah', 'kode_operator' => 'OP-INJ-02', 'role' => 'injection'],
        ['nama_mp' => 'Eko Prasetyo', 'kode_operator' => 'OP-INJ-03', 'role' => 'injection'],
        ['nama_mp' => 'Agus Sutrisno', 'kode_operator' => 'OP-ASY-01', 'role' => 'assy'],
        ['nama_mp' => 'Dewi Lestari', 'kode_operator' => 'OP-ASY-02', 'role' => 'assy'],
        ['nama_mp' => 'Tri Wulandari', 'kode_operator' => 'OP-ASY-03', 'role' => 'assy']
    ];
    $pStmt = $pdo->prepare("INSERT INTO manpower_prod (nama_mp, kode_operator, role) VALUES (?, ?, ?)");
    foreach ($mpProd as $p) {
        $pStmt->execute([$p['nama_mp'], $p['kode_operator'], $p['role']]);
    }

    // Initial Customers
    $customers = [
        'PT Astra Honda Motor (AHM)',
        'PT Yamaha Indonesia Motor Mfg',
        'PT Toyota Motor Mfg Indonesia',
        'PT Denso Indonesia',
        'PT Inoac Polytechno Indonesia',
        'PT Aji Adetex'
    ];
    $cStmt = $pdo->prepare("INSERT INTO customers (nama_customer) VALUES (?)");
    foreach ($customers as $c) {
        $cStmt->execute([$c]);
    }

    // Initial Suppliers
    $suppliers = [
        ['nama_supplier' => 'PT Toray Plastics Indonesia', 'kategori' => 'Material'],
        ['nama_supplier' => 'PT Polychem Indonesia', 'kategori' => 'Material'],
        ['nama_supplier' => 'PT Asahi Denso Indonesia', 'kategori' => 'Subpart'],
        ['nama_supplier' => 'PT Mitsuba Indonesia', 'kategori' => 'Subpart'],
        ['nama_supplier' => 'PT Sumitomo Wiring Systems', 'kategori' => 'Part'],
        ['nama_supplier' => 'PT Dharma Polimetal', 'kategori' => 'Part']
    ];
    $sStmt = $pdo->prepare("INSERT INTO suppliers (nama_supplier, kategori) VALUES (?, ?)");
    foreach ($suppliers as $s) {
        $sStmt->execute([$s['nama_supplier'], $s['kategori']]);
    }

    // Initial Jenis NG (Defects listed in prompt specifications)
    $jenisNg = [
        'Short mold',
        'Sink mark',
        'Silver',
        'Flow mark',
        'Weld line',
        'Ejector mark',
        'Flashing / burry',
        'Bending / deformasi',
        'Crack',
        'Scratch',
        'Gas mark / burn mark',
        'Air trap',
        'Bubble',
        'Dirty',
        'Over cut',
        'Black dot',
        'Yellowish',
        'Cloudy',
        'Whiteness',
        'Kontaminasi'
    ];
    $ngStmt = $pdo->prepare("INSERT INTO jenis_ng (nama_ng) VALUES (?)");
    foreach ($jenisNg as $ng) {
        $ngStmt->execute([$ng]);
    }

    // Initial Incoming Items
    $incomingItems = [
        [
            'nama_item' => 'Resin PP Impact Copolymer',
            'nomor_item' => 'RM-PP-7032',
            'type_item' => 'Pellet Plastic',
            'kategori' => 'Material',
            'supplier_id' => 1
        ],
        [
            'nama_item' => 'Resin ABS High Heat',
            'nomor_item' => 'RM-ABS-XR401',
            'type_item' => 'Raw Material Resin',
            'kategori' => 'Material',
            'supplier_id' => 2
        ],
        [
            'nama_item' => 'Insert Nut M4 Brass',
            'nomor_item' => 'SP-NUT-M4B',
            'type_item' => 'Fastener Metal',
            'kategori' => 'Subpart',
            'supplier_id' => 3
        ],
        [
            'nama_item' => 'Collar Bushing Steel',
            'nomor_item' => 'SP-BSH-12',
            'type_item' => 'Hardware Collar',
            'kategori' => 'Subpart',
            'supplier_id' => 4
        ],
        [
            'nama_item' => 'Wiring Harness Cable',
            'nomor_item' => 'PT-WH-AHM01',
            'type_item' => 'Finished Part',
            'kategori' => 'Part',
            'supplier_id' => 5
        ]
    ];
    $incStmt = $pdo->prepare("INSERT INTO incoming_items (kode_item, nama_item, nomor_item, type_item, kategori, supplier_id) VALUES (?, ?, ?, ?, ?, ?)");
    foreach ($incomingItems as $item) {
        $supName = $pdo->query("SELECT nama_supplier FROM suppliers WHERE id = {$item['supplier_id']}")->fetchColumn();
        $kodeItem = "{$item['nama_item']} | {$item['nomor_item']} | {$supName}";
        $incStmt->execute([$kodeItem, $item['nama_item'], $item['nomor_item'], $item['type_item'], $item['kategori'], $item['supplier_id']]);
    }

    // Initial Part Reguler
    // Format: Nama Part | Kode Mold | Type
    $partReguler = [
        [
            'nama_part' => 'COVER HANDLE UPPER',
            'nomor_part' => '53205-K59-A100',
            'type' => 'PLASTIC INJECTION',
            'customer_id' => 1,
            'kode_mold' => 'MLD-CH-01',
            'status' => 'Aktif'
        ],
        [
            'nama_part' => 'COVER HANDLE LOWER',
            'nomor_part' => '53206-K59-A100',
            'type' => 'PLASTIC INJECTION',
            'customer_id' => 1,
            'kode_mold' => 'MLD-CH-02',
            'status' => 'Aktif'
        ],
        [
            'nama_part' => 'BODY SIDE COVER LH',
            'nomor_part' => '83550-B63-000',
            'type' => 'PLASTIC INJECTION',
            'customer_id' => 2,
            'kode_mold' => 'MLD-BSC-01',
            'status' => 'Aktif'
        ],
        [
            'nama_part' => 'PANEL SPEEDOMETER ASSY',
            'nomor_part' => '37200-K0W-N01',
            'type' => 'ASSY SUB-ASSEMBLY',
            'customer_id' => 1,
            'kode_mold' => 'MLD-SPD-03',
            'status' => 'Aktif'
        ]
    ];
    $prStmt = $pdo->prepare("INSERT INTO parts_reguler (kode_part, nama_part, nomor_part, type, customer_id, kode_mold, status_pengecekan) VALUES (?, ?, ?, ?, ?, ?, ?)");
    foreach ($partReguler as $pr) {
        $kodePart = "{$pr['nama_part']} | {$pr['kode_mold']} | {$pr['type']}";
        $prStmt->execute([$kodePart, $pr['nama_part'], $pr['nomor_part'], $pr['type'], $pr['customer_id'], $pr['kode_mold'], $pr['status']]);
    }

    // Initial Part Export
    // Format: Nama Part | Nomor Part | Type | Kategori
    $partExport = [
        [
            'nama_part' => 'FRONT FENDER EXPORT EDITION',
            'nomor_part' => '61100-K81-N00ZA',
            'type' => 'INJECTION',
            'kategori' => 'BODY PARTS',
            'status' => 'Aktif'
        ],
        [
            'nama_part' => 'TAIL LIGHT LENS EXPORT',
            'nomor_part' => '33702-K59-EXP1',
            'type' => 'OPTICAL ACRYLIC',
            'kategori' => 'LIGHTING',
            'status' => 'Aktif'
        ]
    ];
    $peStmt = $pdo->prepare("INSERT INTO parts_export (kode_part, nama_part, nomor_part, type, kategori, status_pengecekan) VALUES (?, ?, ?, ?, ?, ?)");
    foreach ($partExport as $pe) {
        $kodePart = "{$pe['nama_part']} | {$pe['nomor_part']} | {$pe['type']} | {$pe['kategori']}";
        $peStmt->execute([$kodePart, $pe['nama_part'], $pe['nomor_part'], $pe['type'], $pe['kategori'], $pe['status']]);
    }
}

// Call database initialization
initDatabase($pdo);

// Helper function to respond JSON
function jsonResponse($data, $statusCode = 200) {
    http_response_code($statusCode);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($data);
    exit;
}

// Helper to check user session
function getCurrentUser($pdo) {
    if (!isset($_SESSION['user_id'])) {
        return null;
    }
    $stmt = $pdo->prepare("SELECT id, username, nama_mp, role, stamp, ttd_photo, line_mc, line_assy, permissions FROM users WHERE id = ?");
    $stmt->execute([$_SESSION['user_id']]);
    $user = $stmt->fetch();
    if ($user) {
        $user['line_mc'] = json_decode($user['line_mc'] ?: '[]', true);
        $user['line_assy'] = json_decode($user['line_assy'] ?: '[]', true);
        $user['permissions'] = json_decode($user['permissions'] ?: '[]', true);
    }
    return $user;
}

function requireAuth($pdo) {
    $user = getCurrentUser($pdo);
    if (!$user) {
        jsonResponse(['success' => false, 'message' => 'Unauthorized. Silakan login terlebih dahulu.'], 401);
    }
    return $user;
}

function isEditorRole($role) {
    return in_array($role, ['Admin', 'Leader QC', 'QA', 'QT']);
}
