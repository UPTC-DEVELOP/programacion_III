<?php
declare(strict_types=1);

namespace panther\querys\business;

class FacturaQueries
{
    public const INSERT =
        "INSERT INTO facturas
        (numeroFactura, idServicio, subtotalRepuestos,
        subtotalManoObra, costoBase, porcentajeUtilidad,
        valorUtilidad, subtotalFactura, porcentajeIVA,
        valorIVA, totalFactura, formaPago)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)";

    public const UPDATE =
        "UPDATE facturas SET
        numeroFactura = ?,
        idServicio = ?,
        subtotalRepuestos = ?,
        subtotalManoObra = ?,
        costoBase = ?,
        porcentajeUtilidad = ?,
        valorUtilidad = ?,
        subtotalFactura = ?,
        porcentajeIVA = ?,
        valorIVA = ?,
        totalFactura = ?,
        formaPago = ?
        WHERE id = ? AND dateDelete IS NULL";

    public const CONSULTAR_SERVICIO =
        "SELECT estadoServicio FROM servicios
        WHERE id = ? AND dateDelete IS NULL";

    public const TOTAL_REPUESTOS =
        "SELECT COALESCE(SUM(subtotal), 0)
        FROM repuestos
        WHERE idServicio = ? AND dateDelete IS NULL";

    public const TOTAL_MANO_OBRA =
        "SELECT COALESCE(SUM(subtotalManoObra), 0)
        FROM horas_trabajadas
        WHERE idServicio = ? AND dateDelete IS NULL";
}