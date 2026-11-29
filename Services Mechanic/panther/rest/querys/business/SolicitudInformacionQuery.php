<?php

/**
 * Consultas preparadas del recurso Solicitudes.
 * Las condiciones dinamicas del listado se componen solo con fragmentos fijos;
 * todos los valores procedentes del cliente se enlazan como parametros PDO.
 */
define(
    'SOLICITUD_SUMMARY_FIELDS',
    "s.id_solicitud AS idSolicitud,
     s.nombre_contacto AS nombreContacto,
     s.nombre_taller AS nombreTaller,
     s.correo,
     s.telefono,
     s.numero_empleados AS numeroEmpleados,
     s.plan_interes AS planInteres,
     s.estado,
     DATE_FORMAT(s.fecha_creacion, '%Y-%m-%dT%H:%i:%s') AS fechaCreacion,
     DATE_FORMAT(s.fecha_actualizacion, '%Y-%m-%dT%H:%i:%s') AS fechaActualizacion"
);

define(
    'SOLICITUD_DETAIL_FIELDS',
    SOLICITUD_SUMMARY_FIELDS . ",
     s.mensaje,
     DATE_FORMAT(s.fecha_cambio_estado, '%Y-%m-%dT%H:%i:%s') AS fechaCambioEstado,
     s.actualizada_por AS actualizadaPor"
);

define(
    'SELECT_SOLICITUDES_BASE',
    'SELECT ' . SOLICITUD_SUMMARY_FIELDS . ' FROM solicitudes_informacion s'
);
define(
    'COUNT_SOLICITUDES_BASE',
    'SELECT COUNT(*) FROM solicitudes_informacion s'
);
define(
    'SELECT_SOLICITUD_BY_ID',
    'SELECT ' . SOLICITUD_DETAIL_FIELDS
    . ' FROM solicitudes_informacion s WHERE s.id_solicitud = ?'
);
define(
    'LOCK_SOLICITUD_STATE_BY_ID',
    'SELECT estado FROM solicitudes_informacion WHERE id_solicitud = ? FOR UPDATE'
);
define(
    'INSERT_SOLICITUD',
    'INSERT INTO solicitudes_informacion '
    . '(nombre_contacto, nombre_taller, correo, telefono, numero_empleados, plan_interes, mensaje) '
    . 'VALUES (?, ?, ?, ?, ?, ?, ?)'
);
define(
    'UPDATE_SOLICITUD_STATE',
    'UPDATE solicitudes_informacion SET estado = ?, actualizada_por = ? WHERE id_solicitud = ?'
);

define(
    'UPSERT_SOLICITUD_RATE_LIMIT',
    'INSERT INTO solicitudes_control_automatizacion '
    . '(origen_hash, ventana_inicio, intentos, fecha_expiracion) VALUES (?, ?, 1, ?) '
    . 'ON DUPLICATE KEY UPDATE '
    . 'intentos = intentos + 1, fecha_expiracion = VALUES(fecha_expiracion)'
);
define(
    'SELECT_SOLICITUD_RATE_LIMIT',
    'SELECT intentos FROM solicitudes_control_automatizacion '
    . 'WHERE origen_hash = ? AND ventana_inicio = ? FOR UPDATE'
);
define(
    'INSERT_SOLICITUD_DEDUPLICATION',
    'INSERT INTO solicitudes_deduplicacion '
    . '(origen_hash, huella_contenido, ventana_inicio, id_solicitud, fecha_expiracion) '
    . 'VALUES (?, ?, ?, ?, ?)'
);

