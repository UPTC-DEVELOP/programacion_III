<?php

/**
 * Consultas SQL de la gestion de servicios.
 * Caso de uso: Services Mechanic (requerimientos 21 al 25 y 27 del DAD).
 */

// Datos completos de un servicio, con valores calculados (bloqueo para actualizar).

define(
    "SELECT_SERVICE_FOR_ACTION",
    "SELECT id_servicio, estado, id_empleado, horas_empleadas,
            valor_hora, porcentaje_utilidad, costo_mano_obra, costo_repuestos,
            valor_utilidad, valor_servicio, valor_iva, total_con_iva
     FROM servicios
     WHERE id_servicio = ?
     FOR UPDATE"
);

// Detalle del servicio para la ventana de gestion.

define(
    "SELECT_SERVICE_DETAIL",
    "SELECT LPAD(CAST(s.id_servicio AS CHAR), 4, '0') AS idServicio,
            CONCAT(c.nombres, ' ', c.apellidos) AS nombreCliente,
            v.placa AS placaAuto,
            CONCAT(v.marca, ' ', v.linea, ' ', v.modelo) AS descripcionAuto,
            s.estado AS estadoServicio,
            IF(s.id_empleado IS NULL, NULL, LPAD(CAST(s.id_empleado AS CHAR), 4, '0')) AS idEmpleado,
            IF(e.id_empleado IS NULL, NULL, CONCAT(e.nombres, ' ', e.apellidos)) AS nombreEmpleado,
            s.horas_empleadas AS horasEmpleadas,
            s.valor_hora AS valorHora,
            s.porcentaje_utilidad AS porcentajeUtilidad,
            s.costo_mano_obra AS costoManoObra,
            s.costo_repuestos AS costoRepuestos,
            s.valor_utilidad AS valorUtilidad,
            s.valor_servicio AS valorServicio,
            s.valor_iva AS valorIVA,
            s.total_con_iva AS totalConIVA
     FROM servicios s
     INNER JOIN clientes c ON c.id_cliente = s.id_cliente
     INNER JOIN vehiculos v ON v.id_vehiculo = s.id_vehiculo
     LEFT JOIN empleados e ON e.id_empleado = s.id_empleado
     WHERE s.id_servicio = ?"
);

// Repuestos utilizados en un servicio (Req. 22).

define(
    "SELECT_SERVICE_SPARE_PARTS",
    "SELECT LPAD(CAST(id_repuesto AS CHAR), 4, '0') AS idRepuesto,
            referencia, descripcion, marca, precio
     FROM servicio_repuestos
     WHERE id_servicio = ?
     ORDER BY id_servicio_repuesto ASC"
);

define(
    "SUM_SERVICE_SPARE_PARTS",
    "SELECT COALESCE(SUM(precio), 0) FROM servicio_repuestos WHERE id_servicio = ?"
);

// Empleados disponibles para asignar (Req. 21).

define(
    "SELECT_AVAILABLE_EMPLOYEES",
    "SELECT LPAD(CAST(id_empleado AS CHAR), 4, '0') AS idEmpleado,
            CONCAT(nombres, ' ', apellidos) AS nombreEmpleado,
            cargo
     FROM empleados
     WHERE estado_disponibilidad = 'Disponible'
     ORDER BY nombres ASC"
);

define(
    "SELECT_EMPLOYEE_STATE",
    "SELECT estado_disponibilidad FROM empleados WHERE id_empleado = ? FOR UPDATE"
);

define(
    "UPDATE_EMPLOYEE_STATE",
    "UPDATE empleados SET estado_disponibilidad = ? WHERE id_empleado = ?"
);

// Req. 21: asignar empleado.

define(
    "ASSIGN_SERVICE_EMPLOYEE",
    "UPDATE servicios SET id_empleado = ? WHERE id_servicio = ?"
);

// Req. 22: repuesto utilizado (se copian los datos del repuesto).

define(
    "SELECT_SPARE_PART_FOR_SERVICE",
    "SELECT referencia, descripcion, marca, precio FROM repuestos WHERE id_repuesto = ?"
);

define(
    "INSERT_SERVICE_SPARE_PART",
    "INSERT INTO servicio_repuestos (id_servicio, id_repuesto, referencia, descripcion, marca, precio)
     VALUES (?, ?, ?, ?, ?, ?)"
);

// Req. 23: horas empleadas.

define(
    "UPDATE_SERVICE_HOURS",
    "UPDATE servicios SET horas_empleadas = ? WHERE id_servicio = ?"
);

// Si cambian repuestos u horas, los valores calculados quedan sin efecto.

define(
    "RESET_SERVICE_VALUES",
    "UPDATE servicios
     SET valor_hora = NULL, porcentaje_utilidad = NULL, costo_mano_obra = NULL,
         costo_repuestos = NULL, valor_utilidad = NULL, valor_servicio = NULL,
         valor_iva = NULL, total_con_iva = NULL
     WHERE id_servicio = ?"
);

// Req. 24: valor del servicio (al recalcular se borra el IVA anterior).

define(
    "UPDATE_SERVICE_VALUE",
    "UPDATE servicios
     SET valor_hora = ?, porcentaje_utilidad = ?, costo_mano_obra = ?,
         costo_repuestos = ?, valor_utilidad = ?, valor_servicio = ?,
         valor_iva = NULL, total_con_iva = NULL
     WHERE id_servicio = ?"
);

// Req. 25: IVA del 19 %.

define(
    "UPDATE_SERVICE_IVA",
    "UPDATE servicios SET valor_iva = ?, total_con_iva = ? WHERE id_servicio = ?"
);

// Req. 27: finalizar servicio.

define(
    "FINISH_SERVICE",
    "UPDATE servicios SET estado = 'Finalizado' WHERE id_servicio = ?"
);
