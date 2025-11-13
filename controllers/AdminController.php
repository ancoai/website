<?php
require_once __DIR__ . '/BaseController.php';
require_once __DIR__ . '/../models/User.php';
require_once __DIR__ . '/../core/Database.php';

class AdminController extends BaseController
{
    public function dashboard(): void
    {
        Auth::requireLogin();
        Auth::requireAdmin();
        $pdo = Database::getInstance();
        $today = (new DateTimeImmutable('today'))->format('Y-m-d');
        $stmt = $pdo->prepare("SELECT COUNT(*) AS cnt FROM service_requests WHERE substr(created_at,1,10) = :today");
        $stmt->execute([':today' => $today]);
        $serviceCount = (int) ($stmt->fetch()['cnt'] ?? 0);
        $this->render('admin/dashboard.php', [
            'userCount' => User::count(),
            'totalPoints' => User::totalPoints(),
            'serviceCount' => $serviceCount,
        ], 'layout/admin_layout.php');
    }

    public function users(): void
    {
        Auth::requireLogin();
        Auth::requireAdmin();
        $users = User::all(200, 0);
        $this->render('admin/users.php', ['users' => $users], 'layout/admin_layout.php');
    }

    public function toggleUser(): void
    {
        Auth::requireLogin();
        Auth::requireAdmin();
        $token = $_POST['_token'] ?? '';
        if (!Security::verifyCsrf($token)) {
            http_response_code(400);
            echo 'Invalid CSRF token';
            return;
        }
        $id = (int) ($_POST['user_id'] ?? 0);
        $status = (int) ($_POST['status'] ?? 0);
        if ($id > 0) {
            User::setStatus($id, $status);
        }
        header('Location: /admin/users');
    }
}
