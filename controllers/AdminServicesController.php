<?php
require_once __DIR__ . '/BaseController.php';
require_once __DIR__ . '/../models/Service.php';

class AdminServicesController extends BaseController
{
    public function index(): void
    {
        Auth::requireLogin();
        Auth::requireAdmin();
        $services = Service::all();
        $this->render('admin/services/index.php', ['services' => $services], 'layout/admin_layout.php');
    }

    public function edit(): void
    {
        Auth::requireLogin();
        Auth::requireAdmin();
        $id = isset($_GET['id']) ? (int) $_GET['id'] : 0;
        $service = $id > 0 ? Service::find($id) : null;
        $this->render('admin/services/edit.php', ['service' => $service], 'layout/admin_layout.php');
    }

    public function save(): void
    {
        Auth::requireLogin();
        Auth::requireAdmin();
        $token = $_POST['_token'] ?? '';
        if (!Security::verifyCsrf($token)) {
            http_response_code(400);
            echo 'Invalid CSRF token';
            return;
        }
        $id = (int) ($_POST['id'] ?? 0);
        $data = [
            'service_key' => Security::sanitizeString($_POST['service_key'] ?? ''),
            'name' => Security::sanitizeString($_POST['name'] ?? ''),
            'description' => Security::sanitizeString($_POST['description'] ?? ''),
            'points_cost' => (int) ($_POST['points_cost'] ?? 0),
            'is_active' => isset($_POST['is_active']) ? 1 : 0,
        ];
        if ($id > 0) {
            Service::update($id, $data);
        } else {
            Service::create($data);
        }
        header('Location: /admin/services');
    }
}
