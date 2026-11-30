<?php
declare(strict_types=1);

namespace panther\ctrl\business;

use panther\ctrl\core\commun\Request;
use panther\querys\business\RepuestoQueries;
use PDO;
use PDOStatement;

class Repuestos extends Request
{
    private const NAME_TABLE = 'repuestos';

    protected const COLUMNAS =
        'id, idServicio, referencia, descripcion,
        marca, cantidad, precioUnitario, subtotal';

    public function __construct()
    {
        $this->nameTable = self::NAME_TABLE;
        $this->queryInsert = RepuestoQueries::INSERT;
        $this->queryUpdate = RepuestoQueries::UPDATE;
    }

    // Registrar repuesto
    public function insertParameter(
        object $object,
        PDOStatement $statement
    ): void
    {
        $statement->bindValue(1, $object->idServicio, PDO::PARAM_INT);
        $statement->bindValue(2, $object->referencia, PDO::PARAM_STR);
        $statement->bindValue(3, $object->descripcion, PDO::PARAM_STR);
        $statement->bindValue(4, $object->marca, PDO::PARAM_STR);
        $statement->bindValue(5, $object->cantidad, PDO::PARAM_STR);
        $statement->bindValue(6, $object->precioUnitario, PDO::PARAM_STR);
    }

    // Actualizar repuesto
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