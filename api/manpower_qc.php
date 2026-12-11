<?php
// api/manpower_qc.php - Manpower QC CRUD & Permissions
require_once __DIR__ . '/../config/db.php';

header('Content-Type: application/json; charset=utf-8');

$currentUser = requireAuth($pdo);
$action = $_GET['action'] ?? $_POST['action'] ?? 'list';

$rawInput = file_get_contents('php://input');
$jsonInput = json_decode($rawInput, true) ?: [];
$data = array_merge($_POST, $jsonInput);

// Roles allowed to modify database: Admin, Leader QC, QA, QT
$canEdit = isEditorRole($currentUser['role']);

switch ($action) {
    case 'list':
        $search = trim($_GET['search'] ?? '');
        $sql = "SELECT id, username, nama_mp, role, stamp, ttd_photo, line_mc, line_assy, permissions, created_at FROM users";
        $params = [];
        if ($search) {
            $sql .= " WHERE nama_mp LIKE ? OR username LIKE ? OR stamp LIKE ? OR role LIKE ?";
            $kw = "%{$search}%";
            $params = [$kw, $kw, $kw, $kw];
        }
        $sql .= " ORDER BY id ASC";
        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        $users = $stmt->fetchAll();

        foreach ($users as &$u) {
            $u['line_mc'] = json_decode($u['line_mc'] ?: '[]', true);
            $u['line_assy'] = json_decode($u['line_assy'] ?: '[]', true);
            $u['permissions'] = json_decode($u['permissions'] ?: '[]', true);
        }
        jsonResponse(['success' => true, 'data' => $users]);
        break;

    case 'upload_ttd':
        if (!$canEdit) {
            jsonResponse(['success' => false, 'message' => 'Anda tidak memiliki hak akses untuk mengunggah TTD!'], 403);
        }
        if (empty($_FILES['ttd_file']['tmp_name'])) {
            jsonResponse(['success' => false, 'message' => 'File foto TTD tidak ditemukan.'], 400);
        }
        $file = $_FILES['ttd_file'];
        $ext = strtolower(pathinfo($file['name'], PATHINFO_EXTENSION));
        if (!in_array($ext, ['jpg', 'jpeg', 'png', 'webp'])) {
            jsonResponse(['success' => false, 'message' => 'Format foto TTD harus JPG, PNG, atau WEBP.'], 400);
        }
        if ($file['size'] > 3 * 1024 * 1024) {
            jsonResponse(['success' => false, 'message' => 'Ukuran file TTD maksimal 3 MB.'], 400);
        }
        $uploadDir = __DIR__ . '/../uploads/ttd/';
        if (!is_dir($uploadDir)) {
            mkdir($uploadDir, 0777, true);
        }
        $filename = 'ttd_' . time() . '_' . bin2hex(random_bytes(4)) . '.' . $ext;
        if (move_uploaded_file($file['tmp_name'], $uploadDir . $filename)) {
            jsonResponse(['success' => true, 'url' => 'uploads/ttd/' . $filename]);
        } else {
            jsonResponse(['success' => false, 'message' => 'Gagal menyimpan file TTD.'], 500);
        }
        break;

    case 'save':
        if (!$canEdit) {
            jsonResponse(['success' => false, 'message' => 'Anda tidak memiliki hak akses untuk mengedit Manpower QC!'], 403);
        }

        $id = !empty($data['id']) ? (int)$data['id'] : null;
        $username = trim($data['username'] ?? '');
        $nama_mp = trim($data['nama_mp'] ?? '');
        $role = trim($data['role'] ?? '');
        $stamp = trim($data['stamp'] ?? '');
        $ttd_photo = trim($data['ttd_photo'] ?? '');
        $password = trim($data['password'] ?? '');
        $line_mc = is_array($data['line_mc'] ?? null) ? json_encode($data['line_mc']) : '[]';
        $line_assy = is_array($data['line_assy'] ?? null) ? json_encode($data['line_assy']) : '[]';
        $permissions = is_array($data['permissions'] ?? null) ? json_encode($data['permissions']) : '[]';

        if (!$username || !$nama_mp || !$role) {
            jsonResponse(['success' => false, 'message' => 'Username, Nama MP, dan Role wajib diisi!'], 400);
        }

        if ($id) {
            // Update
            if ($password) {
                $hash = password_hash($password, PASSWORD_DEFAULT);
                $stmt = $pdo->prepare("UPDATE users SET username=?, nama_mp=?, role=?, stamp=?, ttd_photo=?, password=?, line_mc=?, line_assy=?, permissions=? WHERE id=?");
                $stmt->execute([$username, $nama_mp, $role, $stamp, $ttd_photo, $hash, $line_mc, $line_assy, $permissions, $id]);
            } else {
                $stmt = $pdo->prepare("UPDATE users SET username=?, nama_mp=?, role=?, stamp=?, ttd_photo=?, line_mc=?, line_assy=?, permissions=? WHERE id=?");
                $stmt->execute([$username, $nama_mp, $role, $stamp, $ttd_photo, $line_mc, $line_assy, $permissions, $id]);
            }
            jsonResponse(['success' => true, 'message' => 'Data Manpower QC berhasil diperbarui.']);
        } else {
            // Create
            if (!$password) {
                jsonResponse(['success' => false, 'message' => 'Password wajib diisi untuk pengguna baru!'], 400);
            }
            // Check username unique
            $chk = $pdo->prepare("SELECT COUNT(*) FROM users WHERE username = ?");
            $chk->execute([$username]);
            if ($chk->fetchColumn() > 0) {
                jsonResponse(['success' => false, 'message' => 'Username sudah digunakan, silakan gunakan username lain.'], 400);
            }

            $hash = password_hash($password, PASSWORD_DEFAULT);
            $stmt = $pdo->prepare("INSERT INTO users (username, password, nama_mp, role, stamp, ttd_photo, line_mc, line_assy, permissions) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)");
            $stmt->execute([$username, $hash, $nama_mp, $role, $stamp, $ttd_photo, $line_mc, $line_assy, $permissions]);
            jsonResponse(['success' => true, 'message' => 'Manpower QC baru berhasil ditambahkan.']);
        }
        break;

    case 'import_batch':
        if (!$canEdit) {
            jsonResponse(['success' => false, 'message' => 'Anda tidak memiliki hak akses untuk mengimpor Manpower QC!'], 403);
        }
        $rows = $data['rows'] ?? [];
        if (!is_array($rows) || empty($rows)) {
            jsonResponse(['success' => false, 'message' => 'Data baris Excel kosong atau format tidak sesuai!'], 400);
        }

        $allSections = [
            'dashboard', 'db_mp_qc', 'db_mp_prod', 'db_customer', 'db_supplier',
            'db_incoming', 'db_part_reguler', 'db_part_export', 'db_jenis_ng',
            'lap_ipqc_proses', 'lap_ipqc_assy', 'lap_oqc_reguler', 'lap_oqc_aji',
            'lap_oqc_inoac', 'lap_oqc_export', 'daftar_reject', 'daftar_problem_supplier',
            'daftar_keluhan_pelanggan', 'corrective_action', 'preventive_action'
        ];

        $imported = 0;
        $updated = 0;
        $skipped = 0;

        $pdo->beginTransaction();
        try {
            $checkUserStmt = $pdo->prepare("SELECT id FROM users WHERE LOWER(username) = LOWER(?)");
            $updateUserStmt = $pdo->prepare("UPDATE users SET nama_mp=?, role=?, stamp=?, line_mc=?, line_assy=?, permissions=? WHERE id=?");
            $insertUserStmt = $pdo->prepare("INSERT INTO users (username, password, nama_mp, role, stamp, line_mc, line_assy, permissions) VALUES (?, ?, ?, ?, ?, ?, ?, ?)");

            foreach ($rows as $row) {
                $nama_mp = trim($row['nama_mp'] ?? $row['Nama MP'] ?? $row['Nama'] ?? '');
                $username = trim($row['username'] ?? $row['Username'] ?? '');
                $rawRole = trim($row['role'] ?? $row['Role'] ?? 'IPQC');
                $stamp = trim($row['stamp'] ?? $row['Stamp'] ?? '');
                $plainPass = trim($row['password'] ?? $row['Password'] ?? 'qc123');

                if (!$nama_mp || !$username) {
                    $skipped++;
                    continue;
                }

                // Standardize role
                $validRoles = ['Admin', 'Incoming QC', 'IPQC', 'OQC', 'OQC Aji', 'OQC Inoac', 'OQC Export', 'Leader QC', 'QA', 'QT', 'Kabag'];
                $matchedRole = 'IPQC';
                foreach ($validRoles as $vr) {
                    if (strcasecmp($vr, $rawRole) === 0) {
                        $matchedRole = $vr;
                        break;
                    }
                }

                // Parse Line MC
                $rawMc = trim($row['line_mc'] ?? $row['Line MC'] ?? '');
                $parsedMc = [];
                if (strtoupper($rawMc) === 'ALL' || in_array($matchedRole, ['Admin', 'Leader QC', 'QA', 'QT', 'Kabag'])) {
                    $parsedMc = array_map(fn($i) => sprintf("MC %02d", $i), range(1, 35));
                } elseif ($rawMc) {
                    $items = explode(',', $rawMc);
                    foreach ($items as $it) {
                        $it = trim($it);
                        if (preg_match('/(\d+)\s*-\s*(\d+)/', $it, $m)) {
                            $start = (int)$m[1];
                            $end = (int)$m[2];
                            for ($k = $start; $k <= $end; $k++) {
                                $parsedMc[] = sprintf("MC %02d", $k);
                            }
                        } elseif (preg_match('/(?:MC\s*)?(\d+)/i', $it, $m)) {
                            $parsedMc[] = sprintf("MC %02d", (int)$m[1]);
                        }
                    }
                    $parsedMc = array_values(array_unique($parsedMc));
                }

                // Parse Line Assy
                $rawAssy = trim($row['line_assy'] ?? $row['Line Assy'] ?? '');
                $parsedAssy = [];
                if (strtoupper($rawAssy) === 'ALL' || in_array($matchedRole, ['Admin', 'Leader QC', 'QA', 'QT', 'Kabag'])) {
                    $parsedAssy = array_map(fn($i) => sprintf("Meja Assy %02d", $i), range(1, 13));
                } elseif ($rawAssy) {
                    $items = explode(',', $rawAssy);
                    foreach ($items as $it) {
                        $it = trim($it);
                        if (preg_match('/(\d+)\s*-\s*(\d+)/', $it, $m)) {
                            $start = (int)$m[1];
                            $end = (int)$m[2];
                            for ($k = $start; $k <= $end; $k++) {
                                $parsedAssy[] = sprintf("Meja Assy %02d", $k);
                            }
                        } elseif (preg_match('/(?:Meja\s*Assy\s*|Assy\s*)?(\d+)/i', $it, $m)) {
                            $parsedAssy[] = sprintf("Meja Assy %02d", (int)$m[1]);
                        }
                    }
                    $parsedAssy = array_values(array_unique($parsedAssy));
                }

                // Determine permissions
                if (in_array($matchedRole, ['Admin', 'Leader QC', 'QA', 'QT', 'Kabag'])) {
                    $perms = $allSections;
                } elseif ($matchedRole === 'Incoming QC') {
                    $perms = ['dashboard', 'db_incoming', 'db_supplier', 'db_jenis_ng', 'daftar_problem_supplier'];
                } elseif ($matchedRole === 'IPQC') {
                    $perms = ['dashboard', 'lap_ipqc_proses', 'lap_ipqc_assy', 'db_part_reguler', 'db_jenis_ng'];
                } elseif ($matchedRole === 'OQC Export') {
                    $perms = ['dashboard', 'lap_oqc_export', 'db_part_export', 'daftar_reject'];
                } else {
                    $perms = ['dashboard', 'lap_oqc_reguler', 'db_part_reguler', 'daftar_reject'];
                }

                $jsonMc = json_encode($parsedMc);
                $jsonAssy = json_encode($parsedAssy);
                $jsonPerms = json_encode($perms);

                $checkUserStmt->execute([$username]);
                $existingId = $checkUserStmt->fetchColumn();

                if ($existingId) {
                    $updateUserStmt->execute([$nama_mp, $matchedRole, $stamp, $jsonMc, $jsonAssy, $jsonPerms, $existingId]);
                    $updated++;
                } else {
                    $hash = password_hash($plainPass, PASSWORD_DEFAULT);
                    $insertUserStmt->execute([$username, $hash, $nama_mp, $matchedRole, $stamp, $jsonMc, $jsonAssy, $jsonPerms]);
                    $imported++;
                }
            }
            $pdo->commit();
            jsonResponse([
                'success' => true,
                'message' => "Import selesai! {$imported} akun baru ditambahkan, {$updated} diperbarui, {$skipped} dilewati.",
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
        if ($id === $currentUser['id']) {
            jsonResponse(['success' => false, 'message' => 'Tidak dapat menghapus akun yang sedang digunakan!'], 400);
        }
        $stmt = $pdo->prepare("DELETE FROM users WHERE id = ?");
        $stmt->execute([$id]);
        jsonResponse(['success' => true, 'message' => 'Akun Manpower QC berhasil dihapus.']);
        break;

    default:
        jsonResponse(['success' => false, 'message' => 'Invalid action.'], 400);
}

