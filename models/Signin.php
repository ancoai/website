<?php
require_once __DIR__ . '/../models/Points.php';
require_once __DIR__ . '/../models/User.php';

class Signin
{
    public static function attempt(int $userId): array
    {
        $user = User::findById($userId);
        if (!$user) {
            return ['status' => 'error', 'message' => 'User not found'];
        }
        $today = (new DateTimeImmutable('today'))->format('Y-m-d');
        $yesterday = (new DateTimeImmutable('yesterday'))->format('Y-m-d');
        if (($user['last_signin_date'] ?? '') === $today) {
            return ['status' => 'already', 'message' => 'You have already signed in today.', 'streak' => (int) $user['signin_streak'], 'reward' => 0];
        }
        $streak = 1;
        if (($user['last_signin_date'] ?? '') === $yesterday) {
            $streak = ((int) $user['signin_streak']) + 1;
        }
        $reward = 5; // base reward
        if ($streak % 7 === 0) {
            $reward += 20;
        } elseif ($streak % 3 === 0) {
            $reward += 5;
        }
        Points::add($userId, $reward, 'daily_signin');
        User::updateSignin($userId, $streak, $today);
        return ['status' => 'success', 'reward' => $reward, 'streak' => $streak];
    }
}
