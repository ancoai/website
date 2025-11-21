<?php
require_once __DIR__ . '/BaseController.php';
require_once __DIR__ . '/../models/OAuthProviderClient.php';

class AdminClientsController extends BaseController
{
    public function index(): void
    {
        Auth::requireLogin();
        Auth::requireAdmin();
        $clients = OAuthProviderClient::all();
        $this->render('admin/clients/index.php', ['clients' => $clients], 'layout/admin_layout.php');
    }

    public function edit(): void
    {
        Auth::requireLogin();
        Auth::requireAdmin();
        $id = isset($_GET['id']) ? (int) $_GET['id'] : 0;
        $client = $id > 0 ? OAuthProviderClient::find($id) : null;
        $this->render('admin/clients/edit.php', ['client' => $client], 'layout/admin_layout.php');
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

        $clientSecret = Security::sanitizeString($_POST['client_secret'] ?? '');
        if ($clientSecret === '') {
            $clientSecret = Security::randomString(40);
        }

        $data = [
            'client_id' => Security::sanitizeString($_POST['client_id'] ?? ''),
            'client_secret' => $clientSecret,
            'name' => Security::sanitizeString($_POST['name'] ?? ''),
            'redirect_uri' => Security::sanitizeString($_POST['redirect_uri'] ?? ''),
            'scopes' => Security::sanitizeString($_POST['scopes'] ?? ''),
            'is_confidential' => isset($_POST['is_confidential']) ? 1 : 0,
            'is_active' => isset($_POST['is_active']) ? 1 : 0,
        ];

        if ($id > 0) {
            OAuthProviderClient::update($id, $data);
        } else {
            if ($data['client_id'] === '') {
                $data['client_id'] = 'client_' . Security::randomString(8);
            }
            OAuthProviderClient::create($data);
        }
        header('Location: /admin/clients');
    }
}
