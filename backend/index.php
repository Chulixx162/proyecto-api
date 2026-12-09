<?php

declare(strict_types=1);

require_once __DIR__ . '/src/Response.php';
require_once __DIR__ . '/src/DbClient.php';
require_once __DIR__ . '/src/Validator.php';
require_once __DIR__ . '/src/Enricher.php';

// Seguridad y CORS headers
header_remove('X-Powered-By');
header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: DENY');
header('Referrer-Policy: no-referrer');
header('Access-Control-Allow-Origin: http://localhost:3000');
header('Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

const ALLOWED_RESOURCES = [
    'programas',
    'aprendices',
    'instructores',
    'cursos',
    'matriculas',
    'calificaciones',
];

$uriPath = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
$segments = array_values(array_filter(explode('/', trim($uriPath, '/'))));

// Soportar rutas con prefijo /api/... o directas /...
if (isset($segments[0]) && $segments[0] === 'api') {
    array_shift($segments);
}

$resource = $segments[0] ?? '';
$idParam = $segments[1] ?? null;
$method = $_SERVER['REQUEST_METHOD'];

$db = new DbClient();

if ($resource === '' || $resource === 'health') {
    $ping = $db->request('GET', 'programas');
    if (!$ping['ok']) {
        Response::error('Backend activo, pero sin conexión a la base de datos.', 503);
    }
    Response::json([
        'status'    => 'ok',
        'service'   => 'proyecto-api-backend',
        'resources' => ALLOWED_RESOURCES,
    ]);
}

if (!in_array($resource, ALLOWED_RESOURCES, true)) {
    Response::error("Recurso '{$resource}' no encontrado.", 404);
}

$id = null;
if ($idParam !== null) {
    if (!ctype_digit($idParam) || (int) $idParam <= 0) {
        Response::error('El ID debe ser un entero positivo.', 400);
    }
    $id = (int) $idParam;
}

$validator = new Validator($db);
$enricher = new Enricher($db);

switch ($method) {
    case 'GET':
        if ($id !== null) {
            $row = $db->getById($resource, $id);
            if ($row === null) {
                Response::error('Registro no encontrado.', 404);
            }
            Response::json($enricher->enrichOne($resource, $row));
        }
        $res = $db->request('GET', $resource);
        if (!$res['ok']) {
            Response::error($res['error'] ?? 'Error al consultar la base de datos.', 502);
        }
        $activeRows = array_values(array_filter(
            is_array($res['data']) ? $res['data'] : [],
            fn($row): bool => is_array($row) && empty($row['deletedAt'])
        ));
        Response::json($enricher->enrichList($resource, $activeRows));

    case 'POST':
        if ($id !== null) {
            Response::error('Método POST no permite ID en la URL.', 405);
        }
        $input = readJsonBody();
        $result = $validator->validateAndSanitize($resource, $input);
        if (!empty($result['errors'])) {
            Response::error('Error de validación.', 422, $result['errors']);
        }
        $res = $db->request('POST', $resource, $result['data']);
        if (!$res['ok']) {
            Response::error($res['error'] ?? 'No se pudo crear el registro.', 502);
        }
        Response::json($enricher->enrichOne($resource, $res['data']), 201);

    case 'PUT':
        if ($id === null) {
            Response::error('Se requiere un ID para actualizar.', 400);
        }
        if ($db->getById($resource, $id) === null) {
            Response::error('Registro no encontrado.', 404);
        }
        $input = readJsonBody();
        $result = $validator->validateAndSanitize($resource, $input, $id);
        if (!empty($result['errors'])) {
            Response::error('Error de validación.', 422, $result['errors']);
        }
        $res = $db->request('PUT', "{$resource}/{$id}", $result['data']);
        if (!$res['ok']) {
            Response::error($res['error'] ?? 'No se pudo actualizar el registro.', 502);
        }
        Response::json($enricher->enrichOne($resource, $res['data']));

    case 'PATCH':
        if ($id === null) {
            Response::error('Se requiere un ID para actualizar parcialmente.', 400);
        }
        $existing = $db->getById($resource, $id);
        if ($existing === null) {
            Response::error('Registro no encontrado.', 404);
        }
        $input = readJsonBody();
        $merged = array_merge($existing, $input);
        $result = $validator->validateAndSanitize($resource, $merged, $id);
        if (!empty($result['errors'])) {
            Response::error('Error de validación.', 422, $result['errors']);
        }
        $res = $db->request('PATCH', "{$resource}/{$id}", $result['data']);
        if (!$res['ok']) {
            Response::error($res['error'] ?? 'No se pudo actualizar el registro.', 502);
        }
        Response::json($enricher->enrichOne($resource, $res['data']));

    case 'DELETE':
        if ($id === null) {
            Response::error('Se requiere un ID para eliminar.', 400);
        }
        if ($db->getById($resource, $id) === null) {
            Response::error('Registro no encontrado.', 404);
        }
        $blockReason = $validator->canDelete($resource, $id);
        if ($blockReason !== null) {
            Response::error($blockReason, 409);
        }
        $deletedAt = date('c');
        $res = $db->request('PATCH', "{$resource}/{$id}", ['deletedAt' => $deletedAt]);
        if (!$res['ok']) {
            Response::error($res['error'] ?? 'No se pudo eliminar el registro.', 502);
        }
        Response::json([
            'message'   => 'Registro eliminado correctamente (soft delete).',
            'id'        => $id,
            'deletedAt' => $deletedAt,
        ]);

    default:
        Response::error("Método {$method} no permitido.", 405);
}

function readJsonBody(): array
{
    $raw = file_get_contents('php://input', false, null, 0, 65537);
    if ($raw === false || trim($raw) === '') {
        Response::error('El cuerpo de la petición no puede estar vacío.', 400);
    }
    if (strlen($raw) > 65536) {
        Response::error('El cuerpo de la petición supera el límite permitido (64 KB).', 413);
    }
    $decoded = json_decode($raw, true);
    if (!is_array($decoded)) {
        Response::error('JSON inválido en el cuerpo de la petición.', 400);
    }
    return $decoded;
}
