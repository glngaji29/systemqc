<?php
// api/dashboard.php - QC Dashboard KPI, Charts & Overview
require_once __DIR__ . '/../config/db.php';

header('Content-Type: application/json; charset=utf-8');

$currentUser = requireAuth($pdo);
$today = date('Y-m-d');

// 1. KPI Counts
$incomingToday = $pdo->query("SELECT COUNT(*) FROM laporan_incoming WHERE DATE(tanggal_waktu) = '$today'")->fetchColumn();
$incomingOpen = $pdo->query("SELECT COUNT(*) FROM laporan_incoming WHERE status = 'Open'")->fetchColumn();

$supplierProblemOpen = $pdo->query("SELECT COUNT(*) FROM problem_supplier WHERE status = 'Open'")->fetchColumn();
$supplierProblemTotal = $pdo->query("SELECT COUNT(*) FROM problem_supplier")->fetchColumn();

$rejectToday = $pdo->query("SELECT COUNT(*) FROM daftar_reject WHERE tanggal = '$today'")->fetchColumn();
$rejectQtyToday = $pdo->query("SELECT COALESCE(SUM(qty_reject), 0) FROM daftar_reject WHERE tanggal = '$today'")->fetchColumn();

$complaintsOpen = $pdo->query("SELECT COUNT(*) FROM keluhan_pelanggan WHERE status = 'Open'")->fetchColumn();
$capaActive = $pdo->query("SELECT COUNT(*) FROM capa WHERE status != 'Closed'")->fetchColumn();

// 2. IPQC Mesin Status Overview Today
$ipqcMcs = $pdo->query("
    SELECT mc_number, status, periode_awal, periode_tengah, periode_akhir 
    FROM ipqc_proses 
    WHERE tanggal = '$today'
")->fetchAll();

$mcState = ['white' => 35, 'yellow' => 0, 'green' => 0];
$activeMcs = [];
foreach ($ipqcMcs as $row) {
    $mc = $row['mc_number'];
    if (!isset($activeMcs[$mc])) {
        $activeMcs[$mc] = true;
    }
}
$distinctActiveCount = count($activeMcs);
$mcState['white'] = max(0, 35 - $distinctActiveCount);

// Group by MC to see completion
$mcGroups = [];
foreach ($ipqcMcs as $row) {
    $mcGroups[$row['mc_number']][] = $row;
}
foreach ($mcGroups as $mc => $rows) {
    $allDone = true;
    foreach ($rows as $r) {
        if ($r['status'] === 'Close') continue;
        $pa = json_decode($r['periode_awal'] ?: '{}', true);
        $pt = json_decode($r['periode_tengah'] ?: '{}', true);
        $pk = json_decode($r['periode_akhir'] ?: '{}', true);
        if (empty($pa['timestamp']) || empty($pt['timestamp']) || empty($pk['timestamp'])) {
            $allDone = false;
            break;
        }
    }
    if ($allDone) {
        $mcState['green']++;
    } else {
        $mcState['yellow']++;
    }
}

// 3. IPQC Meja Assy Status Overview Today
$assyRows = $pdo->query("
    SELECT meja_number, status, periode_awal, periode_tengah, periode_akhir 
    FROM ipqc_assy 
    WHERE tanggal = '$today'
")->fetchAll();

$assyState = ['white' => 13, 'yellow' => 0, 'green' => 0];
$activeAssy = [];
foreach ($assyRows as $row) {
    $activeAssy[$row['meja_number']][] = $row;
}
$assyState['white'] = max(0, 13 - count($activeAssy));
foreach ($activeAssy as $meja => $rows) {
    $allDone = true;
    foreach ($rows as $r) {
        if ($r['status'] === 'Close') continue;
        $pa = json_decode($r['periode_awal'] ?: '{}', true);
        $pt = json_decode($r['periode_tengah'] ?: '{}', true);
        $pk = json_decode($r['periode_akhir'] ?: '{}', true);
        if (empty($pa['timestamp']) || empty($pt['timestamp']) || empty($pk['timestamp'])) {
            $allDone = false;
            break;
        }
    }
    if ($allDone) {
        $assyState['green']++;
    } else {
        $assyState['yellow']++;
    }
}

// 4. Defect Counts for Pareto Chart
// Aggregate defects from IPQC Proses, IPQC Assy, Daftar Reject, and Problem Supplier
$defectCounts = [];

// From Daftar Reject
$rejDefects = $pdo->query("SELECT jenis_ng, SUM(qty_reject) as total_qty FROM daftar_reject GROUP BY jenis_ng")->fetchAll();
foreach ($rejDefects as $rd) {
    $ng = trim($rd['jenis_ng']);
    if ($ng) {
        $defectCounts[$ng] = ($defectCounts[$ng] ?? 0) + (float)$rd['total_qty'];
    }
}

// From Problem Supplier
$supDefects = $pdo->query("SELECT problem as jenis_ng, SUM(qty) as total_qty FROM problem_supplier GROUP BY problem")->fetchAll();
foreach ($supDefects as $sd) {
    $ng = trim($sd['jenis_ng']);
    if ($ng) {
        $defectCounts[$ng] = ($defectCounts[$ng] ?? 0) + (float)$sd['total_qty'];
    }
}

// From IPQC Proses temuan_ng
$ipqcDefects = $pdo->query("SELECT temuan_ng FROM ipqc_proses WHERE temuan_ng != '[]'")->fetchAll(PDO::FETCH_COLUMN);
foreach ($ipqcDefects as $td) {
    $items = json_decode($td, true) ?: [];
    foreach ($items as $it) {
        if (!empty($it['jenis_ng']) && !empty($it['qty'])) {
            $ng = trim($it['jenis_ng']);
            $defectCounts[$ng] = ($defectCounts[$ng] ?? 0) + (float)$it['qty'];
        }
    }
}

arsort($defectCounts);
$topDefects = array_slice($defectCounts, 0, 7, true);

// 5. Trend Reject (Past 7 Days)
$past7Days = [];
for ($i = 6; $i >= 0; $i--) {
    $d = date('Y-m-d', strtotime("-$i days"));
    $past7Days[$d] = 0;
}
$trendRows = $pdo->query("
    SELECT tanggal, COALESCE(SUM(qty_reject), 0) as total 
    FROM daftar_reject 
    WHERE tanggal >= DATE('now', '-7 days') 
    GROUP BY tanggal
")->fetchAll();
foreach ($trendRows as $tr) {
    if (isset($past7Days[$tr['tanggal']])) {
        $past7Days[$tr['tanggal']] = (float)$tr['total'];
    }
}

// 6. Problem Supplier by Supplier
$supProblems = $pdo->query("
    SELECT s.nama_supplier, COUNT(ps.id) as count_problem 
    FROM problem_supplier ps 
    JOIN suppliers s ON ps.supplier_id = s.id 
    GROUP BY s.nama_supplier 
    ORDER BY count_problem DESC 
    LIMIT 5
")->fetchAll();

jsonResponse([
    'success' => true,
    'today' => $today,
    'kpi' => [
        'incoming_today' => (int)$incomingToday,
        'incoming_open' => (int)$incomingOpen,
        'supplier_prob_open' => (int)$supplierProblemOpen,
        'supplier_prob_total' => (int)$supplierProblemTotal,
        'reject_today' => (int)$rejectToday,
        'reject_qty_today' => (float)$rejectQtyToday,
        'complaints_open' => (int)$complaintsOpen,
        'capa_active' => (int)$capaActive
    ],
    'mc_state' => $mcState,
    'assy_state' => $assyState,
    'top_defects' => $topDefects,
    'trend_reject' => [
        'labels' => array_keys($past7Days),
        'values' => array_values($past7Days)
    ],
    'supplier_problems' => $supProblems
]);

