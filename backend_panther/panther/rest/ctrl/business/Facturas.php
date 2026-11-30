<?php
declare(strict_types=1);

namespace panther\ctrl\business;

use panther\ctrl\core\commun\Request;
use panther\querys\business\FacturaQueries;
use panther\cxn\Connection;
use PDO;
use PDOStatement;
use Exception;

class Facturas extends Request
{
    private const NAME_TABLE = 'facturas';

    protected const COLUMNAS =
        'id, numeroFactura, idServicio, fechaFactura,
        subtotalRepuestos, subtotalManoObra, costoBase,
        porcentajeUtilidad, valorUtilidad, subtotalFactura,
        porcentajeIVA, valorIVA, totalFactura, formaPago';

    public function __construct()
    {
        $this->nameTable = self::NAME_TABLE;
        $this->queryInsert = FacturaQueries::INSERT;
        $this->queryUpdate = FacturaQueries::UPDATE;
    }

    // Calcular valores de la factura
    private function calcularFactura(object $object): array
    {
        $pdo = Connection::getInstance()->getConnection();

        $idServicio = $object->idServicio;

        // Verificar que el servicio este finalizado
        $stmt = $pdo->prepare(
            FacturaQueries::CONSULTAR_SERVICIO
        );

        $stmt->execute([$idServicio]);

        $estado = $stmt->fetchColumn();

        if ($estado !== 'Finalizado') {
            throw new Exception(
                'El servicio debe estar finalizado para facturar.'
            );
        }

        // Consultar subtotal de repuestos
        $stmt = $pdo->prepare(
            FacturaQueries::TOTAL_REPUESTOS
        );

        $stmt->execute([$idServicio]);

        $repuestos = (float) $stmt->fetchColumn();

        // Consultar subtotal de mano de obra
        $stmt = $pdo->prepare(
            FacturaQueries::TOTAL_MANO_OBRA
        );

        $stmt->execute([$idServicio]);

        $manoObra = (float) $stmt->fetchColumn();

        // Calcular valores
        $costoBase = round($repuestos + $manoObra, 2);

        if (!isset($object->porcentajeUtilidad) ||
            !is_numeric($object->porcentajeUtilidad)) {
            throw new Exception(
                'Debe ingresar un porcentaje de utilidad valido.'
            );
        }

        $porcentajeUtilidad =
            (float) $object->porcentajeUtilidad;

        if ($porcentajeUtilidad < 0 ||
            $porcentajeUtilidad > 999.99) {
            throw new Exception(
                'Porcentaje de utilidad fuera del rango permitido.'
            );
        }

        $valorUtilidad = round(
            $costoBase * $porcentajeUtilidad / 100, 2
        );

        $subtotalFactura = round(
            $costoBase + $valorUtilidad, 2
        );

        $porcentajeIVA = 19;

        $valorIVA = round(
            $subtotalFactura * $porcentajeIVA / 100, 2
        );

        $totalFactura = round(
            $subtotalFactura + $valorIVA, 2
        );

        return [
            $repuestos,
            $manoObra,
            $costoBase,
            $porcentajeUtilidad,
            $valorUtilidad,
            $subtotalFactura,
            $porcentajeIVA,
            $valorIVA,
            $totalFactura
        ];
    }

    // Registrar factura
    public function insertParameter(
        object $object,
        PDOStatement $statement
    ): void
    {
        $valores = $this->calcularFactura($object);

        $statement->bindValue(
            1, $object->numeroFactura, PDO::PARAM_STR
        );

        $statement->bindValue(
            2, $object->idServicio, PDO::PARAM_INT
        );

        foreach ($valores as $indice => $valor) {
            $statement->bindValue(
                $indice + 3,
                number_format($valor, 2, '.', ''),
                PDO::PARAM_STR
            );
        }

        $statement->bindValue(
            12, $object->formaPago, PDO::PARAM_STR
        );
    }

    // Actualizar factura
    public function updateParameter(
        object $object,
        PDOStatement $statement,
        int|string $id
    ): void
    {
        $this->insertParameter($object, $statement);

        $statement->bindValue(
            13, $id, PDO::PARAM_INT
        );
    }
}