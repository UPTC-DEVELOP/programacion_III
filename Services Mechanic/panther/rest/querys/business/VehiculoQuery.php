<?php

/**
 * Consultas SQL del modulo de vehiculos.
 * Caso de uso: Services Mechanic.
 * Los identificadores se exponen siempre con cuatro caracteres (0001).
 */

// Campos que se devuelven al frontend. Se une con clientes para mostrar el propietario.

define(
    "VEHICLE_SELECT_FIELDS",
    "LPAD(CAST(v.id_vehiculo AS CHAR), 4, '0') AS idVehiculo,
     v.placa, v.marca, v.linea, v.modelo, v.color,
     LPAD(CAST(v.id_cliente AS CHAR), 4, '0') AS idCliente,
     CONCAT(c.nombres, ' ', c.apellidos) AS propietario,
     DATE_FORMAT(v.fecha_ingreso, '%Y-%m-%d %H:%i:%s') AS fechaIngreso"
);

define(
    "VEHICLE_FROM",
    " FROM vehiculos v
      INNER JOIN clientes c ON c.id_cliente = v.id_cliente "
);

// READ - Consultar todos los vehiculos.

define(
    "SELECT_VEHICLES",
    "SELECT " . VEHICLE_SELECT_FIELDS . VEHICLE_FROM .
    "ORDER BY v.id_vehiculo ASC"
);

// READ - Buscar por placa, marca, linea, color, modelo o propietario.

define(
    "SEARCH_VEHICLES",
    "SELECT " . VEHICLE_SELECT_FIELDS . VEHICLE_FROM .
    "WHERE LOCATE(?, v.placa) > 0
        OR LOCATE(?, v.marca) > 0
        OR LOCATE(?, v.linea) > 0
        OR LOCATE(?, v.color) > 0
        OR LOCATE(?, CAST(v.modelo AS CHAR)) > 0
        OR LOCATE(?, CONCAT(c.nombres, ' ', c.apellidos)) > 0
     ORDER BY v.id_vehiculo ASC"
);

// READ - Consultar un vehiculo por su ID.

define(
    "SELECT_VEHICLE_BY_ID",
    "SELECT " . VEHICLE_SELECT_FIELDS . VEHICLE_FROM .
    "WHERE v.id_vehiculo = ?"
);

// Verificar que la placa no este repetida.

define(
    "COUNT_VEHICLE_BY_PLACA",
    "SELECT COUNT(*) FROM vehiculos WHERE placa = ?"
);

define(
    "COUNT_OTHER_VEHICLE_BY_PLACA",
    "SELECT COUNT(*) FROM vehiculos WHERE placa = ? AND id_vehiculo <> ?"
);

// Verificar que el propietario exista en la tabla clientes.

define(
    "COUNT_CLIENT_FOR_VEHICLE",
    "SELECT COUNT(*) FROM clientes WHERE id_cliente = ?"
);

// CREATE - Registrar vehiculo.

define(
    "INSERT_VEHICLE",
    "INSERT INTO vehiculos
     (placa, marca, linea, modelo, color, id_cliente)
     VALUES (?, ?, ?, ?, ?, ?)"
);

// UPDATE - Actualizar vehiculo.

define(
    "UPDATE_VEHICLE",
    "UPDATE vehiculos
     SET placa = ?,
         marca = ?,
         linea = ?,
         modelo = ?,
         color = ?,
         id_cliente = ?
     WHERE id_vehiculo = ?"
);

// DELETE - Eliminar vehiculo.

define(
    "DELETE_VEHICLE",
    "DELETE FROM vehiculos WHERE id_vehiculo = ?"
);
