<?php
declare(strict_types=1);

ini_set('display_errors', '0');
ini_set('display_startup_errors', '0');
ini_set('html_errors', '0');
error_reporting(E_ALL);

if (empty($_SERVER['HTTP_AUTHORIZATION'])) {
    if (!empty($_SERVER['REDIRECT_HTTP_AUTHORIZATION'])) {
        $_SERVER['HTTP_AUTHORIZATION'] = $_SERVER['REDIRECT_HTTP_AUTHORIZATION'];
    } elseif (!empty($_SERVER['Authorization'])) {
        $_SERVER['HTTP_AUTHORIZATION'] = $_SERVER['Authorization'];
    } elseif (function_exists('apache_request_headers')) {
        $headersApache = apache_request_headers();
        if (is_array($headersApache)) {
            foreach ($headersApache as $nombre => $valor) {
                if (strcasecmp((string) $nombre, 'Authorization') === 0) {
                    $_SERVER['HTTP_AUTHORIZATION'] = $valor;
                    break;
                }
            }
        }
    }
}

header('Access-Control-Allow-Origin: *');
header('Access-Control-Max-Age: 1000');
header('Access-Control-Allow-Headers: Content-Type, Authorization, keyAPI, X-Requested-With, Origin, Accept, Client-Security-Token, Accept-Encoding');
header('Access-Control-Allow-Methods: POST, GET, OPTIONS, DELETE, PUT');

if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') {
    http_response_code(204);
    exit;
}

$composerAutoload = __DIR__ . '/../vendor/autoload.php';
if (is_file($composerAutoload)) {
    require_once $composerAutoload;
}

spl_autoload_register(static function (string $class): void {
    $prefix = 'panther\\';
    if (!str_starts_with($class, $prefix)) {
        return;
    }
    $relativeClass = substr($class, strlen($prefix));
    $file = __DIR__ . DIRECTORY_SEPARATOR . str_replace('\\', DIRECTORY_SEPARATOR, $relativeClass) . '.php';
    if (is_file($file)) {
        require_once $file;
    }
});

use panther\view\ViewJSON;
use panther\view\ViewXML;
use panther\util\FormatType;
use panther\util\ContentBody;
use panther\util\Status;
use panther\util\MessageUser;
use panther\util\ExcepcionAPI;
use panther\util\ResourcesURL;

$view = new ViewJSON();

set_exception_handler(static function (Throwable $exception) use (&$view): void {
    if (!$view instanceof ViewJSON && !$view instanceof ViewXML) {
        $view = new ViewJSON();
    }

    $state = method_exists($exception, 'getState')
        ? $exception->getState()
        : Status::INTERNAL_SERVER_ERROR;

    $httpCode = match ($state) {
        Status::BAD_REQUEST            => Status::ST400,
        Status::UNAUTHORIZED           => Status::ST401,
        Status::FORBIDDEN              => Status::ST403,
        Status::NOT_FOUND              => Status::ST404,
        Status::INTERNAL_SERVER_ERROR  => Status::ST500,
        default                        => Status::ST500,
    };

    http_response_code($httpCode);

    $bodyAnswer = new ContentBody(
        $state,
        $exception->getCode() ?: $httpCode,
        $exception->getMessage()
    );

    $view->viewPrint($bodyAnswer);
});

set_error_handler(static function (int $severity, string $mensaje, string $archivo = '', int $linea = 0): bool {
    throw new ErrorException($mensaje, 0, $severity, $archivo, $linea);
});

$format = $_GET[FormatType::PARAM] ?? FormatType::JSON;
$view = match ($format) {
    FormatType::XML => new ViewXML(),
    default         => new ViewJSON(),
};

$pathInfo = '';
if (isset($_GET['PATH_INFO']) && is_string($_GET['PATH_INFO']) && $_GET['PATH_INFO'] !== '') {
    $pathInfo = $_GET['PATH_INFO'];
} elseif (!empty($_SERVER['PATH_INFO']) && is_string($_SERVER['PATH_INFO'])) {
    $pathInfo = $_SERVER['PATH_INFO'];
} elseif (!empty($_SERVER['ORIG_PATH_INFO']) && is_string($_SERVER['ORIG_PATH_INFO'])) {
    $pathInfo = $_SERVER['ORIG_PATH_INFO'];
} else {
    $uriPath = parse_url((string) ($_SERVER['REQUEST_URI'] ?? ''), PHP_URL_PATH) ?: '';
    $scriptName = (string) ($_SERVER['SCRIPT_NAME'] ?? '');
    $baseDir = rtrim(str_replace('\\', '/', dirname($scriptName)), '/');
    $uriPath = str_replace('\\', '/', $uriPath);
    if ($baseDir !== '' && str_starts_with($uriPath, $baseDir)) {
        $pathInfo = substr($uriPath, strlen($baseDir));
    }
    $pathInfo = preg_replace('#^/index\.php#', '', $pathInfo) ?? $pathInfo;
}

$pathInfo = trim(str_replace('\\', '/', $pathInfo), '/');
if ($pathInfo === '') {
    throw new ExcepcionAPI(Status::BAD_REQUEST, Status::ST400, MessageUser::ERROR_URL);
}

$request = explode('/', $pathInfo);

$resourceRaw = array_shift($request);
$resource = strtolower((string) $resourceRaw);
$resourcesExisting = array_map('strtolower', ResourcesURL::RESOURCES);

if (!in_array($resource, $resourcesExisting, true)) {
    throw new ExcepcionAPI(Status::NOT_FOUND, Status::ST404, MessageUser::ERROR_NOT_EXIST);
}

$method = strtolower((string) ($_SERVER['REQUEST_METHOD'] ?? 'get'));

$classMap = [
    'users'       => 'panther\\ctrl\\core\\segurity\\Users',
    'useraction'  => 'panther\\ctrl\\core\\segurity\\UserAction',
    'roles'       => 'panther\\ctrl\\core\\segurity\\Roles',
    'persons'     => 'panther\\ctrl\\business\\Persons',
    'prueba'      => 'panther\\ctrl\\business\\Prueba',
    'clientes'    => 'panther\\ctrl\\business\\Clientes',
    'vehiculos'   => 'panther\\ctrl\\business\\Vehiculos',
    'proveedores' => 'panther\\ctrl\\business\\Proveedores',
    'ordenes'     => 'panther\\ctrl\\business\\Ordenes',
    'empleados'   => 'panther\\ctrl\\business\\Empleados',
    'repuestos'   => 'panther\\ctrl\\business\\Repuestos',
    'inventario'  => 'panther\\ctrl\\business\\Inventario',
    'facturas'    => 'panther\\ctrl\\business\\Facturas',
];

$className = $classMap[$resource]
    ?? throw new ExcepcionAPI(Status::NOT_FOUND, Status::ST404, MessageUser::ERROR_NOT_EXIST);

if (!class_exists($className)) {
    throw new ExcepcionAPI(Status::NOT_FOUND, Status::ST404, "Clase del recurso '{$className}' no encontrada.");
}

$controller = new $className();

if (!method_exists($controller, $method)) {
    throw new ExcepcionAPI(Status::BAD_REQUEST, Status::ST400, MessageUser::ERROR_URL);
}

$answer = $controller->$method($request);

$view->viewPrint($answer);
