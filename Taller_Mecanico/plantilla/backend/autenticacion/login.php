
<?php
session_start();

header("Content-Type: application/json; charset=UTF-8");

if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    http_response_code(405);
    echo json_encode([
        "success" => false,
        "textResponse" => "Método no permitido"
    ]);
    exit;   
}

$datos = json_decode(file_get_contents("php://input"), true);

$usuario = trim($datos["usuario"] ?? "");
$contrasenia = $datos["contrasenia"] ?? "";

if ($usuario === "" || $contrasenia === "") {
    http_response_code(400);
    echo json_encode([
        "success" => false,
        "textResponse" => "Debes ingresar usuario y contraseña"
    ]);
    exit;
}

$url = "https://pru.clarisacloud.com:8443/seguridad/rest/api/v1/login/";

$conexion = curl_init($url);

curl_setopt_array($conexion, [
    CURLOPT_POST => true,
    CURLOPT_POSTFIELDS => json_encode([
        "usuario" => $usuario,
        "contrasenia" => $contrasenia
    ]),
    CURLOPT_HTTPHEADER => [
        "Content-Type: application/json"
    ],
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_CONNECTTIMEOUT => 15,
    CURLOPT_TIMEOUT => 30
]);

$respuesta = curl_exec($conexion);
$codigoHTTP = curl_getinfo($conexion, CURLINFO_HTTP_CODE);
$error = curl_error($conexion);

curl_close($conexion);

if ($respuesta === false) {
    http_response_code(502);
    echo json_encode([
        "success" => false,
        "textResponse" => "No fue posible conectar con Clarisa: " . $error
    ]);
    exit;
}

$resultado = json_decode($respuesta, true);

if (!is_array($resultado)) {
    http_response_code(502);
    echo json_encode([
        "success" => false,
        "textResponse" => "Clarisa devolvió una respuesta no válida"
    ]);
    exit;
}

if ($codigoHTTP >= 200 && $codigoHTTP < 300
    && ($resultado["success"] ?? false) === true
    && !empty($resultado["data"]["token"])) {

    session_regenerate_id(true);

    $_SESSION["token"] = $resultado["data"]["token"];
    $_SESSION["usuario"] = $resultado["data"]["usuario"]["userName"] ?? $usuario;
    $_SESSION["expiracion"] = time() + (12 * 60 * 60);
    $_SESSION["permisos"] = $resultado["data"]["permisos"] ?? []; 

    echo json_encode([
        "success" => true,
        "usuario" => $_SESSION["usuario"],
        "textResponse" => $resultado["textResponse"] ?? "Bienvenido"
    ]);
    exit;
}

http_response_code($codigoHTTP >= 400 ? $codigoHTTP : 401);

echo json_encode([
    "success" => false,
    "titleResponse" => $resultado["titleResponse"] ?? "FAILED",
    "textResponse" => $resultado["textResponse"] ?? "No se pudo iniciar sesión"
]);

