<?php
require_once __DIR__ . '/BaseController.php';
require_once __DIR__ . '/../models/User.php';
require_once __DIR__ . '/../core/Mailer.php';
require_once __DIR__ . '/../core/Database.php';

class AuthController extends BaseController
{
    public function login(): void
    {
        $this->render('auth/login.php', ['error' => null]);
    }

    public function loginPost(): void
    {
        $email = Security::sanitizeEmail($_POST['email'] ?? '');
        $password = $_POST['password'] ?? '';
        $token = $_POST['_token'] ?? '';
        if (!Security::verifyCsrf($token)) {
            $this->render('auth/login.php', ['error' => 'Invalid CSRF token.']);
            return;
        }
        if ($email === '' || $password === '') {
            $this->render('auth/login.php', ['error' => 'Email and password are required.']);
            return;
        }
        if (!Auth::attempt($email, $password)) {
            $this->render('auth/login.php', ['error' => 'Invalid credentials or account disabled.']);
            return;
        }
        $redirect = Session::get('redirect_after_login');
        if ($redirect) {
            Session::remove('redirect_after_login');
            header('Location: ' . $redirect);
            return;
        }
        header('Location: /user/dashboard');
    }

    public function register(): void
    {
        $this->render('auth/register.php', ['error' => null]);
    }

    public function registerPost(): void
    {
        $email = Security::sanitizeEmail($_POST['email'] ?? '');
        $displayName = Security::sanitizeString($_POST['display_name'] ?? '');
        $password = $_POST['password'] ?? '';
        $confirm = $_POST['password_confirmation'] ?? '';
        $token = $_POST['_token'] ?? '';
        if (!Security::verifyCsrf($token)) {
            $this->render('auth/register.php', ['error' => 'Invalid CSRF token.']);
            return;
        }
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            $this->render('auth/register.php', ['error' => 'Invalid email address.']);
            return;
        }
        if (strlen($password) < 6 || $password !== $confirm) {
            $this->render('auth/register.php', ['error' => 'Password must be at least 6 characters and match confirmation.']);
            return;
        }
        if (User::findByEmail($email)) {
            $this->render('auth/register.php', ['error' => 'Email already registered.']);
            return;
        }
        $displayName = $displayName !== '' ? $displayName : explode('@', $email)[0];
        $userId = User::create($email, $password, $displayName);
        if (!$userId) {
            $this->render('auth/register.php', ['error' => 'Failed to create user.']);
            return;
        }
        Auth::loginUserId($userId);
        $mailer = new Mailer();
        $mailer->send($email, $displayName, 'Welcome to Aurora Center', '<p>Welcome, ' . htmlspecialchars($displayName, ENT_QUOTES) . '! Your account has been created.</p>');
        Session::remove('redirect_after_login');
        header('Location: /user/dashboard');
    }

    public function logout(): void
    {
        Auth::logout();
        header('Location: /');
    }

    public function forgot(): void
    {
        $this->render('auth/forgot.php', ['message' => null, 'error' => null]);
    }

    public function forgotPost(): void
    {
        $email = Security::sanitizeEmail($_POST['email'] ?? '');
        $token = $_POST['_token'] ?? '';
        if (!Security::verifyCsrf($token)) {
            $this->render('auth/forgot.php', ['message' => null, 'error' => 'Invalid CSRF token.']);
            return;
        }
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            $this->render('auth/forgot.php', ['message' => null, 'error' => 'Invalid email.']);
            return;
        }
        $user = User::findByEmail($email);
        if ($user) {
            $resetToken = Security::randomString(40);
            $expires = (new DateTimeImmutable('+1 hour'))->format(DATE_ATOM);
            $pdo = Database::getInstance();
            $stmt = $pdo->prepare('INSERT INTO password_resets (email, token, expires_at, created_at) VALUES (:email, :token, :expires, :created)');
            $stmt->execute([
                ':email' => $email,
                ':token' => $resetToken,
                ':expires' => $expires,
                ':created' => (new DateTimeImmutable())->format(DATE_ATOM),
            ]);
            $link = ($_SERVER['REQUEST_SCHEME'] ?? 'http') . '://' . ($_SERVER['HTTP_HOST'] ?? 'localhost') . '/reset?token=' . urlencode($resetToken);
            $mailer = new Mailer();
            $mailer->send($email, $user['display_name'] ?? $email, 'Password Reset', '<p>Click <a href="' . htmlspecialchars($link, ENT_QUOTES) . '">here</a> to reset your password. This link expires in 1 hour.</p>');
        }
        $this->render('auth/forgot.php', ['message' => 'If the email exists, a reset link has been sent.', 'error' => null]);
    }

    public function reset(): void
    {
        $token = Security::sanitizeString($_GET['token'] ?? '');
        $this->render('auth/reset.php', ['token' => $token, 'error' => null]);
    }

    public function resetPost(): void
    {
        $tokenValue = Security::sanitizeString($_POST['token'] ?? '');
        $password = $_POST['password'] ?? '';
        $confirm = $_POST['password_confirmation'] ?? '';
        $token = $_POST['_token'] ?? '';
        if (!Security::verifyCsrf($token)) {
            $this->render('auth/reset.php', ['token' => $tokenValue, 'error' => 'Invalid CSRF token.']);
            return;
        }
        if ($password !== $confirm || strlen($password) < 6) {
            $this->render('auth/reset.php', ['token' => $tokenValue, 'error' => 'Password validation failed.']);
            return;
        }
        $pdo = Database::getInstance();
        $stmt = $pdo->prepare('SELECT * FROM password_resets WHERE token = :token LIMIT 1');
        $stmt->execute([':token' => $tokenValue]);
        $record = $stmt->fetch();
        if (!$record || new DateTimeImmutable($record['expires_at']) < new DateTimeImmutable()) {
            $this->render('auth/reset.php', ['token' => $tokenValue, 'error' => 'Invalid or expired token.']);
            return;
        }
        $user = User::findByEmail($record['email']);
        if (!$user) {
            $this->render('auth/reset.php', ['token' => $tokenValue, 'error' => 'User not found.']);
            return;
        }
        User::updatePassword((int) $user['id'], $password);
        $pdo->prepare('DELETE FROM password_resets WHERE email = :email')->execute([':email' => $record['email']]);
        $this->render('auth/login.php', ['error' => 'Password updated, please log in.']);
    }
}
