<?php
declare(strict_types=1);

namespace panther\querys\business;

class HoraQueries
{
    public const INSERT =
        "INSERT INTO horas_trabajadas
        (idServicio, horasTrabajadas, tarifaHora)
        VALUES (?, ?, ?)";

    public const UPDATE =
        "UPDATE horas_trabajadas SET
        idServicio = ?,
        horasTrabajadas = ?,
        tarifaHora = ?
        WHERE id = ? AND dateDelete IS NULL";
}