<?php
declare(strict_types=1);

namespace panther\querys\business;

class ClienteQueries
{
    public const INSERT =
        "INSERT INTO clientes
        (cedula, nombres, apellidos, telefono, direccion)
        VALUES (?, ?, ?, ?, ?)";

    public const UPDATE =
        "UPDATE clientes SET
        cedula = ?,
        nombres = ?,
        apellidos = ?,
        telefono = ?,
        direccion = ?
        WHERE id = ? AND dateDelete IS NULL";
}