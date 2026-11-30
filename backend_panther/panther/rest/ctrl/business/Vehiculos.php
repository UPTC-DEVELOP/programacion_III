<?php
declare(strict_types=1);

namespace panther\ctrl\business;

use panther\ctrl\core\commun\Request;
use panther\querys\business\VehiculoQueries;
use PDO;
use PDOStatement;

class Vehiculos extends Request
{
    private const NAME_TABLE = 'vehiculos';

    protected const COLUMNAS =
        'id, placa, modelo, color, fechaHoraIngreso, idCliente';

    public function __construct()
    {
        $this->nameTable = self::NAME_TABLE;
        $this->queryInsert = VehiculoQueries::INSERT;
        $this->queryUpdate = VehiculoQueries::UPDATE;
    }

    // Registrar vehiculo
    public function insertParameter(
        object $object,
        PDOStatement $statement
    ): void
    {
        $statement->bindValue(1, $object->placa, PDO::PARAM_STR);
        $statement->bindValue(2, $object->modelo, PDO::PARAM_STR);
        $statement->bindValue(3, $object->color, PDO::PARAM_STR);
        $statement->bindValue(4, $object->fechaHoraIngreso, PDO::PARAM_STR);
        $statement->bindValue(5, $object->idCliente, PDO::PARAM_INT);
    }

    // Actualizar vehiculo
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