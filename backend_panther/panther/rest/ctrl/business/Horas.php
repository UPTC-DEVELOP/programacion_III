<?php
declare(strict_types=1);

namespace panther\ctrl\business;

use panther\ctrl\core\commun\Request;
use panther\querys\business\HoraQueries;
use PDO;
use PDOStatement;

class Horas extends Request
{
    private const NAME_TABLE = 'horas_trabajadas';

    protected const COLUMNAS =
        'id, idServicio, horasTrabajadas,
        tarifaHora, subtotalManoObra';

    public function __construct()
    {
        $this->nameTable = self::NAME_TABLE;
        $this->queryInsert = HoraQueries::INSERT;
        $this->queryUpdate = HoraQueries::UPDATE;
    }

    // Registrar horas trabajadas
    public function insertParameter(
        object $object,
        PDOStatement $statement
    ): void
    {
        $statement->bindValue(1, $object->idServicio, PDO::PARAM_INT);
        $statement->bindValue(2, $object->horasTrabajadas, PDO::PARAM_STR);
        $statement->bindValue(3, $object->tarifaHora, PDO::PARAM_STR);
    }

    // Actualizar horas trabajadas
    public function updateParameter(
        object $object,
        PDOStatement $statement,
        int|string $id
    ): void
    {
        $this->insertParameter($object, $statement);
        $statement->bindValue(4, $id, PDO::PARAM_INT);
    }
}