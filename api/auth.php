<?php
// api/auth.php - Authentication and Profile Management
require_once __DIR__ . '/../config/db.php';

header('Content-Type: application/json; charset=utf-8');

$action = $_GET['action'] ?? $_POST['action'] ?? '';

// Read JSON input if sent as payload
$rawInput = file_get_contents('php://input');
$jsonInput = json_decode($rawInput, true) ?: [];
$data = array_merge($_POST, $jsonInput);

switch ($action) {
    case 'login':
        $username = trim($data['username'] ?? '');
        $password = trim($data['password'] ?? '');

        if (!$username || !$password) {
            jsonResponse(['success' => false, 'message' => 'Username dan password wajib diisi!'], 400);
        }

        $stmt = $pdo->prepare("SELECT * FROM users WHERE username = ?");
        $stmt->execute([$username]);
        $user = $stmt->fetch();

        if (!$user || !password_verify($password, $user['password'])) {
            jsonResponse(['success' => false, 'message' => 'Username atau password salah!'], 401);
        }

        $_SESSION['user_id'] = $user['id'];
        $_SESSION['role'] = $user['role'];
        $_SESSION['username'] = $user['username'];

        $user['line_mc'] = json_decode($user['line_mc'] ?: '[]', true);
        $user['line_assy'] = json_decode($user['line_assy'] ?: '[]', true);
        $user['permissions'] = json_decode($user['permissions'] ?: '[]', true);
        unset($user['password']);

        jsonResponse([
            'success' => true,
            'message' => 'Login berhasil! Selamat datang, ' . htmlspecialchars($user['nama_mp']),
            'user' => $user
        ]);
        break;

    case 'logout':
        session_destroy();
        jsonResponse(['success' => true, 'message' => 'Logout berhasil.']);
        break;

    case 'me':
        $user = getCurrentUser($pdo);
        if (!$user) {
            jsonResponse(['success' => false, 'message' => 'Belum login.'], 401);
        }
        jsonResponse(['success' => true, 'user' => $user]);
        break;

    case 'update_password':
        $user = requireAuth($pdo);
        $oldPass = trim($data['old_password'] ?? '');
        $newPass = trim($data['new_password'] ?? '');

        if (!$newPass || strlen($newPass) < 4) {
            jsonResponse(['success' => false, 'message' => 'Password baru minimal 4 karakter!'], 400);
        }

        // Verify old password
        $stmt = $pdo->prepare("SELECT password FROM users WHERE id = ?");
        $stmt->execute([$user['id']]);
        $currentHash = $stmt->fetchColumn();

        if (!password_verify($oldPass, $currentHash)) {
            jsonResponse(['success' => false, 'message' => 'Password lama tidak sesuai!'], 400);
        }

        $newHash = password_hash($newPass, PASSWORD_DEFAULT);
        $uStmt = $pdo->prepare("UPDATE users SET password = ? WHERE id = ?");
        $uStmt->execute([$newHash, $user['id']]);

        jsonResponse(['success' => true, 'message' => 'Password berhasil diubah!']);
        break;

    default:
        jsonResponse(['success' => false, 'message' => 'Invalid action.'], 400);
}

