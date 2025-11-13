<?php
require_once __DIR__ . '/BaseController.php';
require_once __DIR__ . '/../models/Token.php';
require_once __DIR__ . '/../models/Service.php';
require_once __DIR__ . '/../models/Points.php';
require_once __DIR__ . '/../models/OAuthProviderClient.php';
require_once __DIR__ . '/../core/Database.php';

class ServiceApiController extends BaseController
{
    public function handle(): void
    {
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
            $this->json(['error' => 'method_not_allowed'], 405);
            return;
        }
        $tokenValue = $this->extractBearerToken();
        if (!$tokenValue) {
            $this->json(['error' => 'invalid_token'], 401);
            return;
        }
        $token = Token::validateAccessToken($tokenValue);
        if (!$token) {
            $this->json(['error' => 'invalid_token'], 401);
            return;
        }
        $clientIdHeader = $_SERVER['HTTP_X_CLIENT_ID'] ?? '';
        if ($clientIdHeader === '') {
            $this->json(['error' => 'missing_client_id'], 400);
            return;
        }
        $client = OAuthProviderClient::findByClientId($clientIdHeader);
        if (!$client || (int) $client['is_active'] !== 1) {
            $this->json(['error' => 'invalid_client'], 403);
            return;
        }
        $rawInput = file_get_contents('php://input');
        $data = json_decode($rawInput, true);
        if (!is_array($data)) {
            $this->json(['error' => 'invalid_request'], 400);
            return;
        }
        $serviceKey = $data['service_key'] ?? '';
        $payload = $data['payload'] ?? [];
        if (!is_array($payload)) {
            $payload = [];
        }
        $service = Service::findByKey(Security::sanitizeString($serviceKey));
        if (!$service || (int) $service['is_active'] !== 1) {
            $this->json(['error' => 'service_not_found'], 404);
            return;
        }
        $pointsCost = (int) $service['points_cost'];
        $userId = (int) $token['user_id'];
        $pdo = Database::getInstance();
        $pdo->prepare('INSERT INTO service_requests (user_id, service_key, client_id, request_payload, response_status, points_cost, created_at) VALUES (:user_id, :service_key, :client_id, :payload, :status, :points_cost, :created_at)')->execute([
            ':user_id' => $userId,
            ':service_key' => $service['service_key'],
            ':client_id' => $clientIdHeader,
            ':payload' => json_encode($payload),
            ':status' => 'pending',
            ':points_cost' => $pointsCost,
            ':created_at' => (new DateTimeImmutable())->format(DATE_ATOM),
        ]);
        $requestId = (int) $pdo->lastInsertId();
        if ($pointsCost > 0) {
            $success = Points::consume($userId, $pointsCost, 'service:' . $service['service_key'], $service['service_key'], $clientIdHeader);
            if (!$success) {
                $pdo->prepare('UPDATE service_requests SET response_status = :status WHERE id = :id')->execute([
                    ':status' => 'insufficient_points',
                    ':id' => $requestId,
                ]);
                $this->json(['error' => 'insufficient_points', 'message' => 'Not enough points to use this service.'], 402);
                return;
            }
        }
        $result = $this->executeService($service['service_key'], $payload);
        $pdo->prepare('UPDATE service_requests SET response_status = :status WHERE id = :id')->execute([
            ':status' => $result['status'],
            ':id' => $requestId,
        ]);
        $balance = Points::getBalance($userId);
        if ($result['status'] !== 'success') {
            $this->json(['error' => 'service_failed', 'message' => $result['message']], 500);
            return;
        }
        $this->json([
            'status' => 'success',
            'result' => $result['result'],
            'points_left' => $balance,
        ]);
    }

    private function executeService(string $serviceKey, array $payload): array
    {
        switch ($serviceKey) {
            case 'ai_generate':
                $text = isset($payload['text']) ? (string) $payload['text'] : '';
                return ['status' => 'success', 'result' => 'AI: ' . $text];
            case 'echo':
                return ['status' => 'success', 'result' => $payload];
            default:
                return ['status' => 'failed', 'message' => 'Service not implemented'];
        }
    }

    private function extractBearerToken(): ?string
    {
        $header = $_SERVER['HTTP_AUTHORIZATION'] ?? '';
        if (str_starts_with($header, 'Bearer ')) {
            return trim(substr($header, 7));
        }
        return null;
    }
}
