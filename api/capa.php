<?php
// api/capa.php - Corrective & Preventive Action (CAPA) CRUD
require_once __DIR__ . '/../config/db.php';

header('Content-Type: application/json; charset=utf-8');

$currentUser = requireAuth($pdo);
$action = $_GET['action'] ?? $_POST['action'] ?? 'list';

$rawInput = file_get_contents('php://input');
$jsonInput = json_decode($rawInput, true) ?: [];
$data = array_merge($_POST, $jsonInput);

switch ($action) {
    case 'list':
        $search = trim($_GET['search'] ?? '');
        $status = trim($_GET['status'] ?? '');

        $sql = "SELECT * FROM capa WHERE 1=1";
        $params = [];
        if ($status) {
            $sql .= " AND status = ?";
            $params[] = $status;
        }
        if ($search) {
            $sql .= " AND (no_capa LIKE ? OR deskripsi LIKE ? OR pic LIKE ? OR sumber LIKE ?)";
            $kw = "%{$search}%";
            $params = array_merge($params, [$kw, $kw, $kw, $kw]);
        }
        $sql .= " ORDER BY tanggal DESC, id DESC";

        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        jsonResponse(['success' => true, 'data' => $stmt->fetchAll()]);
        break;

    case 'get_next_no':
        $year = date('Y');
        $stmt = $pdo->prepare("SELECT no_capa FROM capa WHERE no_capa LIKE ? ORDER BY id DESC LIMIT 1");
        $stmt->execute(["CAPA-{$year}-%"]);
        $lastNo = $stmt->fetchColumn();

        $seq = 1;
        if ($lastNo) {
            $parts = explode('-', $lastNo);
            if (isset($parts[2]) && is_numeric($parts[2])) {
                $seq = (int)$parts[2] + 1;
            }
        }
        $nextNo = sprintf("CAPA-%s-%03d", $year, $seq);
        jsonResponse(['success' => true, 'no_capa' => $nextNo]);
        break;

    case 'save':
        $id = !empty($data['id']) ? (int)$data['id'] : null;
        $no_capa = trim($data['no_capa'] ?? '');
        $tanggal = !empty($data['tanggal']) ? $data['tanggal'] : date('Y-m-d');
        $sumber = trim($data['sumber'] ?? 'IPQC'); // Incoming, IPQC, Outgoing, Customer Claim
        $deskripsi = trim($data['deskripsi'] ?? '');
        $root_cause = trim($data['root_cause'] ?? '');
        $corrective_action = trim($data['corrective_action'] ?? '');
        $preventive_action = trim($data['preventive_action'] ?? '');
        $pic = trim($data['pic'] ?? $currentUser['nama_mp']);
        $target_selesai = !empty($data['target_selesai']) ? $data['target_selesai'] : null;
        $status = trim($data['status'] ?? 'Open'); // Open / In Progress / Closed

        if (!$no_capa || !$deskripsi) {
            jsonResponse(['success' => false, 'message' => 'No. CAPA dan Deskripsi Masalah wajib diisi!'], 400);
        }

        if ($id) {
            $stmt = $pdo->prepare("UPDATE capa SET 
                no_capa=?, tanggal=?, sumber=?, deskripsi=?, root_cause=?, 
                corrective_action=?, preventive_action=?, pic=?, target_selesai=?, status=? WHERE id=?");
            $stmt->execute([
                $no_capa, $tanggal, $sumber, $deskripsi, $root_cause,
                $corrective_action, $preventive_action, $pic, $target_selesai, $status, $id
            ]);
            jsonResponse(['success' => true, 'message' => 'Data CAPA berhasil diperbarui.']);
        } else {
            $stmt = $pdo->prepare("INSERT INTO capa (
                no_capa, tanggal, sumber, deskripsi, root_cause,
                corrective_action, preventive_action, pic, target_selesai, status
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
            $stmt->execute([
                $no_capa, $tanggal, $sumber, $deskripsi, $root_cause,
                $corrective_action, $preventive_action, $pic, $target_selesai, $status
            ]);
            jsonResponse(['success' => true, 'message' => 'CAPA baru berhasil dicatat.']);
        }
        break;

    case 'delete':
        if (!isEditorRole($currentUser['role'])) {
            jsonResponse(['success' => false, 'message' => 'Akses ditolak.'], 403);
        }
        $id = (int)($data['id'] ?? 0);
        $stmt = $pdo->prepare("DELETE FROM capa WHERE id = ?");
        $stmt->execute([$id]);
        jsonResponse(['success' => true, 'message' => 'Data CAPA berhasil dihapus.']);
        break;

    default:
        jsonResponse(['success' => false, 'message' => 'Invalid action.'], 400);
}

