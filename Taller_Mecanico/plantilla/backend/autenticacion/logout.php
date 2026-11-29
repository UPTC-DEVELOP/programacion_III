<?php
session_start();

header("Content-Type: application/json; charset=UTF-8");

// Eliminar los datos de la sesión
$_SESSION = [];

// Eliminar la cookie de sesión
if (ini_get("session.use_cookies")) {
    $parametros = session_get_cookie_params();

    setcookie(
        session_name(),
        "",
        time() - 42000,
        $parametros["path"],
        $parametros["domain"],
        $parametros["secure"],
        $parametros["httponly"]
    );
}

// Destruir la sesión
session_destroy();

echo json_encode([
    "success" => true,
    "mensaje" => "Sesión cerrada correctamente."
]);
?>

