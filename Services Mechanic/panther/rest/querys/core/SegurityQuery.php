<?php
/**
 * <b>Descripcion:</b> Clase que <br/> contiene las consultas de la aplicación
 * <b>Caso de Uso:</b> PANTHER-Seguridad <br/>
 *
 * @author Josué Nicolás Pinzón Villamil <a href = "mailto:jpinzon@j4sysol.com">jpinzon@j4sysol.com</a>
 */

/**
 * Constante de consultas base de datos
 */
define("INTSERT_USER", "INSERT INTO j4user(user,password,keyAPI,roles) VALUES(?,?,?,?);");
define("UPDATE_USER", "UPDATE j4user SET  password = ?, keyAPI = ?, roles = ? WHERE id=? ;");
define("SELECT_USER", "SELECT password,user,keyAPI,roles FROM j4user WHERE user = ? AND dateDelete IS NULL LIMIT 1");
define("VERIFY_KEYAPI", "SELECT COUNT(user) FROM j4user WHERE keyAPI = ? AND dateDelete IS NULL");
define(
    "SELECT_AUTHENTICATED_USER_WITH_ROLE",
    "SELECT u.id AS idUsuario,
            u.user AS usuario,
            r.id AS idRol,
            r.name AS nombreRol
     FROM j4user u
     INNER JOIN j4rol r ON r.id = u.roles
     WHERE u.keyAPI = ?
       AND u.dateDelete IS NULL
       AND r.dateDelete IS NULL
     LIMIT 1"
);

define("INTSERT_ROL", "INSERT INTO j4rol(name, description) VALUES (?,?);");
define("UPDATE_ROL", "UPDATE j4rol SET name=?, description =? WHERE id=? ;");

?>
