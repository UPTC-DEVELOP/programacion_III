<?php
declare(strict_types=1);

namespace panther\querys\business;

class FacturaElectronicaQueries
{
    // Consultar factura y datos del cliente
    public const CONSULTAR_FACTURA = "
        SELECT
            f.*,
            c.cedula,
            c.nombres,
            c.apellidos,
            c.telefono,
            c.direccion,
            s.descripcionServicio
        FROM facturas f
        INNER JOIN servicios s
            ON f.idServicio = s.id
        INNER JOIN clientes c
            ON s.idCliente = c.id
        WHERE f.id = ?
        AND f.dateDelete IS NULL
    ";

    // Consultar repuestos utilizados
    public const CONSULTAR_REPUESTOS = "
        SELECT
            referencia,
            descripcion,
            marca,
            cantidad,
            precioUnitario,
            subtotal
        FROM repuestos
        WHERE idServicio = ?
        AND dateDelete IS NULL
    ";

    // Consultar mano de obra
    public const CONSULTAR_HORAS = "
        SELECT
            horasTrabajadas,
            tarifaHora,
            subtotalManoObra
        FROM horas_trabajadas
        WHERE idServicio = ?
        AND dateDelete IS NULL
    ";

    // Registrar respuesta de Clarisa
    public const INSERT = "
        INSERT INTO facturas_electronicas
        (
            idFactura,
            fechaEnvio,
            estado,
            cufe,
            respuesta
        )
        VALUES (?, NOW(), ?, ?, ?)
    ";

    // Consultar historial de facturas electronicas
    public const CONSULTAR_TODAS = "
        SELECT
            fe.id,
            fe.idFactura,
            f.numeroFactura,
            fe.fechaEnvio,
            fe.estado,
            fe.cufe,
            fe.respuesta
        FROM facturas_electronicas fe
        INNER JOIN facturas f
            ON fe.idFactura = f.id
        WHERE fe.dateDelete IS NULL
        ORDER BY fe.id DESC
    ";

    // Verificar envios anteriores
    public const CONSULTAR_ENVIOS = "
        SELECT id, estado, cufe
        FROM facturas_electronicas
        WHERE idFactura = ?
        AND dateDelete IS NULL
        ORDER BY id DESC
    ";
    // Reservar registro antes de enviar a Clarisa
public const REGISTRAR_ENVIO = "
    INSERT INTO facturas_electronicas
    (
        idFactura,
        fechaEnvio,
        estado,
        cufe,
        respuesta
    )
    VALUES (?, NOW(), 'Enviando', NULL, NULL)
";

// Actualizar resultado del envio
public const ACTUALIZAR_RESPUESTA = "
    UPDATE facturas_electronicas
    SET
        fechaEnvio = NOW(),
        estado = ?,
        cufe = ?,
        respuesta = ?
    WHERE idFactura = ?
    AND dateDelete IS NULL
";

// Consultar una factura electronica
public const CONSULTAR_POR_FACTURA = "
    SELECT
        id,
        idFactura,
        fechaEnvio,
        estado,
        cufe,
        respuesta
    FROM facturas_electronicas
    WHERE idFactura = ?
    AND dateDelete IS NULL
";
}