<?php
class Mailer
{
    private array $config;

    public function __construct()
    {
        $config = require __DIR__ . '/../config.php';
        $this->config = $config['smtp'];
    }

    public function send(string $toEmail, string $toName, string $subject, string $body): bool
    {
        $host = $this->config['host'];
        $port = (int) $this->config['port'];
        $username = $this->config['username'];
        $password = $this->config['password'];
        $encryption = strtolower($this->config['encryption'] ?? '');

        $errno = 0;
        $errstr = '';
        $remote = ($encryption === 'ssl' ? 'ssl://' : '') . $host;
        $fp = @fsockopen($remote, $port, $errno, $errstr, 10);
        if (!$fp) {
            return false;
        }

        $this->expect($fp, 220);
        $this->command($fp, 'EHLO ' . ($_SERVER['SERVER_NAME'] ?? 'localhost'), 250);
        if ($encryption === 'tls') {
            $this->command($fp, 'STARTTLS', 220);
            stream_socket_enable_crypto($fp, true, STREAM_CRYPTO_METHOD_TLS_CLIENT);
            $this->command($fp, 'EHLO ' . ($_SERVER['SERVER_NAME'] ?? 'localhost'), 250);
        }
        $this->command($fp, 'AUTH LOGIN', 334);
        $this->command($fp, base64_encode($username), 334);
        $this->command($fp, base64_encode($password), 235);

        $fromEmail = $this->config['from_email'];
        $fromName = $this->config['from_name'];

        $this->command($fp, 'MAIL FROM: <' . $fromEmail . '>', 250);
        $this->command($fp, 'RCPT TO: <' . $toEmail . '>', 250);
        $this->command($fp, 'DATA', 354);

        $headers = [
            'From: ' . $fromName . ' <' . $fromEmail . '>',
            'To: ' . $toName . ' <' . $toEmail . '>',
            'Subject: ' . $subject,
            'MIME-Version: 1.0',
            'Content-Type: text/html; charset=utf-8'
        ];
        $message = implode("\r\n", $headers) . "\r\n\r\n" . $body . "\r\n.";
        fwrite($fp, $message . "\r\n");
        $this->expect($fp, 250);
        $this->command($fp, 'QUIT', 221);
        fclose($fp);
        return true;
    }

    private function expect($fp, int $code): void
    {
        $response = '';
        do {
            $line = fgets($fp, 512);
            if ($line === false) {
                throw new RuntimeException('SMTP error: no response');
            }
            $response .= $line;
        } while (strlen($line) >= 4 && $line[3] === '-');
        if ((int) substr($line, 0, 3) !== $code) {
            throw new RuntimeException('SMTP error: ' . trim($response));
        }
    }

    private function command($fp, string $command, int $expect): void
    {
        fwrite($fp, $command . "\r\n");
        $this->expect($fp, $expect);
    }
}
