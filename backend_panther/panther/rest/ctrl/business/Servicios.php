<?php
declare(strict_types=1);

namespace panther\ctrl\business;

use panther\ctrl\core\commun\Request;
use panther\querys\business\ServicioQueries;
use PDO;
use PDOStatement;

class Servicios extends Request
{
    private const NAME_TABLE = 'servicios';

    protected const COLUMNAS =
        'id, idCliente, placa, descripcionServicio,
        idEmpleado, fechaServicio, horaServicio,
        estadoServicio, observacionesFinales,
        fechaHoraFinalizacion';

    public function __construct()
    {
        $this->nameTable = self::NAME_TABLE;
        $this->queryInsert = ServicioQueries::INSERT;
        $this->queryUpdate = ServicioQueries::UPDATE;
    }

    // Registrar servicio
    public function insertParameter(
        object $object,
        PDOStatement $statement
    ): void
    {
        $statement->bindValue(1, $object->idCliente, PDO::PARAM_INT);
        $statement->bindValue(2, $object->placa, PDO::PARAM_STR);
        $statement->bindValue(3, $object->descripcionServicio, PDO::PARAM_STR);
        $statement->bindValue(4, $object->idEmpleado, PDO::PARAM_INT);
        $statement->bindValue(5, $object->fechaServicio, PDO::PARAM_STR);
        $statement->bindValue(6, $object->horaServicio, PDO::PARAM_STR);

        $statement->bindValue(
            7,
            $object->estadoServicio ?? 'Pendiente',
            PDO::PARAM_STR
        );

        $statement->bindValue(
            8,
            $object->observacionesFinales ?? null
        );

        $statement->bindValue(
            9,
            $object->fechaHoraFinalizacion ?? null
        );
    }

    // Actualizar servicio
    public function updateParameter(
        object $object,
        PDOStatement $statement,
        int|string $id
    ): void
    {
        $this->insertParameter($object, $statement);
        $statement->bindValue(10, $id, PDO::PARAM_INT);
    }
}