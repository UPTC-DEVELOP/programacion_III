<?php
/**
 * <b>Descripcion:</b> Clase que contiene las constantes para acceso a servicios RESTful.
 * <b>Caso de Uso:</b> PANTHER-Seguridad
 * @author Josué Nicolás Pinzón Villamil
 */

/**
 * Recursos existentes para servicios RESTful
 */
define("RESOURCES_URL", array(
    'users',
    'useraction',
    'roles',
    'documenttypes',
    'persons',
    'locations',
    'cargos',
    'especialidades',
    'tecnicos',
    'productos',
    'countries',
    'states',
    'cities',
    'servicios',
    'tecnicos',
    'solicitudes_servicio',
    'vehiculos',
    'facturas'
));

/**
 * Cabecera de autenticación del token
 */
define("AUTHORIZATION", "authorization");

/**
 * Nombre del metodo que permite cargar el nombre de la tabla
 */
define("INIT_TABLE", "init");
?>

