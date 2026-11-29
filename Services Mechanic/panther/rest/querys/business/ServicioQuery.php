<?php

/**
 * Consultas SQL del modulo de servicios.
 * Caso de uso: Services Mechanic (requerimientos 17 al 20 del DAD).
 * Los identificadores se exponen siempre con cuatro caracteres (0001).
 */

// Campos que se devuelven al frontend.
// Se une con clientes, vehiculos y empleados para mostrar nombres y placa.

define(
    "SERVICE_SELECT_FIELDS",
    "LPAD(CAST(s.id_servicio AS CHAR), 4, '0') AS idServicio,
     LPAD(CAST(s.id_cliente AS CHAR), 4, '0') AS idCliente,
     CONCAT(c.nombres, ' ', c.apellidos) AS nombreCliente,
     LPAD(CAST(s.id_vehiculo AS CHAR), 4, '0') AS idVehiculo,
     v.placa AS placaAuto,
     CONCAT(v.marca, ' ', v.linea, ' ', v.modelo) AS descripcionAuto,
     s.estado AS estadoServicio,
     DATE_FORMAT(s.fecha_registro, '%Y-%m-%d %H:%i:%s') AS fechaHoraServicio,
     IF(s.id_empleado IS NULL, NULL, LPAD(CAST(s.id_empleado AS CHAR), 4, '0')) AS idEmpleado,
     IF(e.id_empleado IS NULL, NULL, CONCAT(e.nombres, ' ', e.apellidos)) AS nombreEmpleado,
     s.horas_empleadas AS horasEmpleadas,
     s.valor_servicio AS valorServicio,
     s.valor_iva AS valorIVA,
     s.total_con_iva AS totalConIVA,
     (SELECT COUNT(*) FROM servicio_repuestos sr WHERE sr.id_servicio = s.id_servicio) AS cantidadRepuestos"
);

define(
    "SERVICE_FROM",
    " FROM servicios s
      INNER JOIN clientes c ON c.id_cliente = s.id_cliente
      INNER JOIN vehiculos v ON v.id_vehiculo = s.id_vehiculo
      LEFT JOIN empleados e ON e.id_empleado = s.id_empleado "
);

// READ - Consultar todos los servicios (Req. 18).

define(
    "SELECT_SERVICES",
    "SELECT " . SERVICE_SELECT_FIELDS . SERVICE_FROM .
    "ORDER BY s.id_servicio ASC"
);

// READ - Buscar por nombre del cliente o placa del auto (Req. 18).

define(
    "SEARCH_SERVICES",
    "SELECT " . SERVICE_SELECT_FIELDS . SERVICE_FROM .
    "WHERE LOCATE(?, CONCAT(c.nombres, ' ', c.apellidos)) > 0
        OR LOCATE(?, v.placa) > 0
     ORDER BY s.id_servicio ASC"
);

// READ - Consultar un servicio por su ID.

define(
    "SELECT_SERVICE_BY_ID",
    "SELECT " . SERVICE_SELECT_FIELDS . SERVICE_FROM .
    "WHERE s.id_servicio = ?"
);

// Verificar que el cliente exista.

define(
    "COUNT_CLIENT_FOR_SERVICE",
    "SELECT COUNT(*) FROM clientes WHERE id_cliente = ?"
);

// Obtener el propietario del auto para validar que corresponda al cliente.

define(
    "SELECT_VEHICLE_OWNER_FOR_SERVICE",
    "SELECT id_cliente FROM vehiculos WHERE id_vehiculo = ?"
);

// Datos que impiden eliminar un servicio (Req. 20).

define(
    "SELECT_SERVICE_DEPENDENCIES",
    "SELECT s.id_empleado, s.horas_empleadas, s.valor_servicio,
            (SELECT COUNT(*) FROM servicio_repuestos sr WHERE sr.id_servicio = s.id_servicio) AS repuestos
     FROM servicios s
     WHERE s.id_servicio = ?"
);

// CREATE - Registrar servicio (Req. 17). Estado y fecha se generan solos.

define(
    "INSERT_SERVICE",
    "INSERT INTO servicios (id_cliente, id_vehiculo) VALUES (?, ?)"
);

// UPDATE - Actualizar servicio (Req. 19).

define(
    "UPDATE_SERVICE",
    "UPDATE servicios SET id_cliente = ?, id_vehiculo = ? WHERE id_servicio = ?"
);

// DELETE - Eliminar servicio (Req. 20).

define(
    "DELETE_SERVICE",
    "DELETE FROM servicios WHERE id_servicio = ?"
);
