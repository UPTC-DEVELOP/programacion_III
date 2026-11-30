<?php
declare(strict_types=1);

namespace panther\ctrl\business;

use panther\ctrl\core\commun\Request;
use panther\querys\business\ClienteQueries;
use PDO;
use PDOStatement;

class Clientes extends Request
{
    private const NAME_TABLE = 'clientes';

    protected const COLUMNAS =
        'id, cedula, nombres, apellidos, telefono, direccion';

    public function __construct()
    {
        $this->nameTable = self::NAME_TABLE;
        $this->queryInsert = ClienteQueries::INSERT;
        $this->queryUpdate = ClienteQueries::UPDATE;
    }

    // Registrar cliente
    public function insertParameter(
        object $object,
        PDOStatement $statement
    ): void
    {
        $statement->bindValue(1, $object->cedula, PDO::PARAM_STR);
        $statement->bindValue(2, $object->nombres, PDO::PARAM_STR);
        $statement->bindValue(3, $object->apellidos, PDO::PARAM_STR);
        $statement->bindValue(4, $object->telefono, PDO::PARAM_STR);
        $statement->bindValue(5, $object->direccion, PDO::PARAM_STR);
    }

    // Actualizar cliente
    public function updateParameter(
        object $object,
        PDOStatement $statement,
        int|string $id
    ): void
    {
        $this->insertParameter($object, $statement);
        $statement->bindValue(6, $id, PDO::PARAM_INT);
    }
}