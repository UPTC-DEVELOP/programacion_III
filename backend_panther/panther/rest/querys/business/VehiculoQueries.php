<?php
declare(strict_types=1);

namespace panther\querys\business;

class VehiculoQueries
{
    public const INSERT =
        "INSERT INTO vehiculos
        (placa, modelo, color, fechaHoraIngreso, idCliente)
        VALUES (?, ?, ?, ?, ?)";

    public const UPDATE =
        "UPDATE vehiculos SET
        placa = ?,
        modelo = ?,
        color = ?,
        fechaHoraIngreso = ?,
        idCliente = ?
        WHERE id = ? AND dateDelete IS NULL";
}