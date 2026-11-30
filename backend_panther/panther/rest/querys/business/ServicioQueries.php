<?php
declare(strict_types=1);

namespace panther\querys\business;

class ServicioQueries
{
    public const INSERT =
        "INSERT INTO servicios
        (idCliente, placa, descripcionServicio,
        idEmpleado, fechaServicio, horaServicio,
        estadoServicio, observacionesFinales,
        fechaHoraFinalizacion)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)";

    public const UPDATE =
        "UPDATE servicios SET
        idCliente = ?,
        placa = ?,
        descripcionServicio = ?,
        idEmpleado = ?,
        fechaServicio = ?,
        horaServicio = ?,
        estadoServicio = ?,
        observacionesFinales = ?,
        fechaHoraFinalizacion = ?
        WHERE id = ? AND dateDelete IS NULL";
}