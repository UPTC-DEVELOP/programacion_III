<?php
/**
 * Plantilla de conexión para producción.
 * 1. Copia este archivo como LoginMysql.prod.php (misma carpeta).
 * 2. Llena los datos que da el panel del hosting
 *    (InfinityFree: "MySQL Databases" en el panel de control).
 * LoginMysql.prod.php está en .gitignore: no subas contraseñas al repositorio.
 */

define("HOST_NAME", "sql208.infinityfree.com");
define("DATA_BASE", "if0_43558595_panther");
define("USER", "if0_43558595");
define("PASSWORD", "tu_clave_real");
?>