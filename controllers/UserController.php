<?php
require_once __DIR__ . '/BaseController.php';
require_once __DIR__ . '/../models/Points.php';
require_once __DIR__ . '/../models/Signin.php';
require_once __DIR__ . '/../models/User.php';

class UserController extends BaseController
{
    public function dashboard(): void
    {
        Auth::requireLogin();
        $user = Auth::user();
        $this->render('user/dashboard.php', ['user' => $user]);
    }

    public function profile(): void
    {
        Auth::requireLogin();
        $user = Auth::user();
        $this->render('user/profile.php', ['user' => $user, 'message' => null, 'error' => null]);
    }

    public function profileUpdate(): void
    {
        Auth::requireLogin();
        $user = Auth::user();
        $token = $_POST['_token'] ?? '';
        if (!Security::verifyCsrf($token)) {
            $this->render('user/profile.php', ['user' => $user, 'message' => null, 'error' => 'Invalid CSRF token.']);
            return;
        }
        $displayName = Security::sanitizeString($_POST['display_name'] ?? '');
        $avatarUrl = Security::sanitizeString($_POST['avatar_url'] ?? '');
        User::updateProfile((int) $user['id'], $displayName, $avatarUrl !== '' ? $avatarUrl : null);
        if (isset($_POST['password']) && $_POST['password'] !== '') {
            $password = $_POST['password'];
            $confirm = $_POST['password_confirmation'] ?? '';
            if ($password === $confirm && strlen($password) >= 6) {
                User::updatePassword((int) $user['id'], $password);
            } else {
                $this->render('user/profile.php', ['user' => Auth::user(), 'message' => null, 'error' => 'Password update failed.']);
                return;
            }
        }
        Auth::refresh();
        $this->render('user/profile.php', ['user' => Auth::user(), 'message' => 'Profile updated.', 'error' => null]);
    }

    public function points(): void
    {
        Auth::requireLogin();
        $user = Auth::user();
        $logs = Points::getLogs((int) $user['id']);
        $this->render('user/points.php', ['user' => $user, 'logs' => $logs]);
    }

    public function signin(): void
    {
        Auth::requireLogin();
        $user = Auth::user();
        $this->render('user/signin.php', ['user' => $user]);
    }

    public function signinAction(): void
    {
        Auth::requireLogin();
        $token = $_POST['_token'] ?? '';
        if (!Security::verifyCsrf($token)) {
            $this->json(['error' => 'invalid_csrf'], 400);
            return;
        }
        $user = Auth::user();
        $result = Signin::attempt((int) $user['id']);
        if ($result['status'] === 'success') {
            $balance = Points::getBalance((int) $user['id']);
            $this->json(['status' => 'success', 'reward' => $result['reward'], 'streak' => $result['streak'], 'points' => $balance]);
            return;
        }
        $this->json($result, $result['status'] === 'already' ? 200 : 400);
    }
}
