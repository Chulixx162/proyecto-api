<?php

declare(strict_types=1);

class DbClient
{
    private string $baseUrl;

    public function __construct(?string $baseUrl = null)
    {
        $envUrl = getenv('DB_URL');
        $this->baseUrl = rtrim($baseUrl ?? ($envUrl !== false && $envUrl !== '' ? $envUrl : 'http://db:3000'), '/');
    }

    public function request(string $method, string $path, ?array $body = null): array
    {
        $url = $this->baseUrl . '/' . ltrim($path, '/');
        $ch = curl_init($url);

        $headers = ['Accept: application/json'];
        $options = [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_CUSTOMREQUEST  => strtoupper($method),
            CURLOPT_TIMEOUT        => 10,
            CURLOPT_CONNECTTIMEOUT => 5,
        ];

        if ($body !== null) {
            $jsonBody = json_encode($body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
            $headers[] = 'Content-Type: application/json';
            $options[CURLOPT_POSTFIELDS] = $jsonBody;
        }

        $options[CURLOPT_HTTPHEADER] = $headers;
        curl_setopt_array($ch, $options);

        $raw = curl_exec($ch);
        $errno = curl_errno($ch);
        $error = curl_error($ch);
        $status = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);

        if ($errno !== 0) {
            return [
                'ok'     => false,
                'status' => 502,
                'data'   => null,
                'error'  => "Error de conexión con la base de datos: {$error}",
            ];
        }

        $decoded = ($raw !== '' && $raw !== false) ? json_decode($raw, true) : null;

        return [
            'ok'     => $status >= 200 && $status < 300,
            'status' => $status,
            'data'   => $decoded,
            'error'  => null,
        ];
    }

    public function getAll(string $resource, bool $includeDeleted = false): array
    {
        $res = $this->request('GET', $resource);
        if (!$res['ok'] || !is_array($res['data'])) {
            return [];
        }
        if ($includeDeleted) {
            return $res['data'];
        }
        return array_values(array_filter(
            $res['data'],
            fn($row): bool => is_array($row) && empty($row['deletedAt'])
        ));
    }

    public function getById(string $resource, int $id, bool $includeDeleted = false): ?array
    {
        $res = $this->request('GET', "{$resource}/{$id}");
        if (!$res['ok'] || !is_array($res['data'])) {
            return null;
        }
        if (!$includeDeleted && !empty($res['data']['deletedAt'])) {
            return null;
        }
        return $res['data'];
    }
}
