<?php
declare(strict_types=1);

namespace panther\querys\business;

class RepuestoQueries
{
    public const INSERT =
        "INSERT INTO repuestos
        (idServicio, referencia, descripcion, marca,
        cantidad, precioUnitario)
        VALUES (?, ?, ?, ?, ?, ?)";

    public const UPDATE =
        "UPDATE repuestos SET
        idServicio = ?,
        referencia = ?,
        descripcion = ?,
        marca = ?,
        cantidad = ?,
        precioUnitario = ?
        WHERE id = ? AND dateDelete IS NULL";
}