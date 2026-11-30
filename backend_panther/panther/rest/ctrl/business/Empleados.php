<?php
declare(strict_types=1);

namespace panther\ctrl\business;

use panther\ctrl\core\commun\Request;
use panther\querys\business\EmpleadoQueries;
use PDO;
use PDOStatement;

class Empleados extends Request
{
    private const NAME_TABLE = 'empleados';

    protected const COLUMNAS =
        'id, identificacion, nombres, apellidos, telefono, cargo, estadoDisponible';

    public function __construct()
    {
        $this->nameTable = self::NAME_TABLE;
        $this->queryInsert = EmpleadoQueries::INSERT;
        $this->queryUpdate = EmpleadoQueries::UPDATE;
    }

    // Registrar empleado
    public function insertParameter(
        object $object,
        PDOStatement $statement
    ): void
    {
        $statement->bindValue(1, $object->identificacion, PDO::PARAM_STR);
        $statement->bindValue(2, $object->nombres, PDO::PARAM_STR);
        $statement->bindValue(3, $object->apellidos, PDO::PARAM_STR);
        $statement->bindValue(4, $object->telefono, PDO::PARAM_STR);
        $statement->bindValue(5, $object->cargo, PDO::PARAM_STR);
        $statement->bindValue(6, $object->estadoDisponible, PDO::PARAM_INT);
    }

    // Actualizar empleado
    public function updateParameter(
        object $object,
        PDOStatement $statement,
        int|string $id
    ): void
    {
        $this->insertParameter($object, $statement);
        $statement->bindValue(7, $id, PDO::PARAM_INT);
    }
}