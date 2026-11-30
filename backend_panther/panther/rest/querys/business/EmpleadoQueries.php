<?php
declare(strict_types=1);

namespace panther\querys\business;

class EmpleadoQueries
{
    public const INSERT =
        "INSERT INTO empleados
        (identificacion, nombres, apellidos, telefono, cargo, estadoDisponible)
        VALUES (?, ?, ?, ?, ?, ?)";

    public const UPDATE =
        "UPDATE empleados SET
        identificacion = ?,
        nombres = ?,
        apellidos = ?,
        telefono = ?,
        cargo = ?,
        estadoDisponible = ?
        WHERE id = ? AND dateDelete IS NULL";
}