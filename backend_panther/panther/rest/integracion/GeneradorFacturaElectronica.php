<?php
declare(strict_types=1);

namespace panther\integracion;

use panther\cxn\Connection;
use panther\querys\business\FacturaElectronicaQueries;
use PDO;
use RuntimeException;

class GeneradorFacturaElectronica
{
    public static function generar(
        int $idFactura,
        array $configuracion
    ): array
    {
        $conexion = Connection::getInstance()
            ->getConnection();

        // Consultar factura y cliente
        $consulta = $conexion->prepare(
            FacturaElectronicaQueries::CONSULTAR_FACTURA
        );

        $consulta->execute([$idFactura]);

        $factura = $consulta->fetch(PDO::FETCH_ASSOC);

        if (!$factura) {
            throw new RuntimeException(
                'La factura no existe.'
            );
        }

        $idServicio = $factura['idServicio'];

        $factorUtilidad = 1 +
            ((float)$factura['porcentajeUtilidad'] / 100);

        $items = [];

        // Consultar repuestos
        $consulta = $conexion->prepare(
            FacturaElectronicaQueries::CONSULTAR_REPUESTOS
        );

        $consulta->execute([$idServicio]);

        $repuestos = $consulta->fetchAll(PDO::FETCH_ASSOC);

        foreach ($repuestos as $repuesto) {

            $items[] = self::crearItem(
                $repuesto['referencia'],
                $repuesto['descripcion'],
                round(
                    (float)$repuesto['precioUnitario']
                    * $factorUtilidad, 2
                ),
                (float)$repuesto['cantidad'],
                '94'
            );
        }

        // Consultar mano de obra
        $consulta = $conexion->prepare(
            FacturaElectronicaQueries::CONSULTAR_HORAS
        );

        $consulta->execute([$idServicio]);

        $horas = $consulta->fetchAll(PDO::FETCH_ASSOC);

        foreach ($horas as $indice => $hora) {

            $items[] = self::crearItem(
                'MO' . ($indice + 1),
                'Mano de obra',
                round(
                    (float)$hora['tarifaHora']
                    * $factorUtilidad, 2
                ),
                (float)$hora['horasTrabajadas'],
                $configuracion['unidadHoras']
            );
        }

        if (empty($items)) {
            throw new RuntimeException(
                'La factura no contiene items.'
            );
        }

        // Verificar valores de la factura
        $subtotal = 0;

        foreach ($items as $item) {
            $subtotal += round(
                $item['precioBaseUnitario']
                * $item['cantidad'], 2
            );
        }

        $subtotal = round($subtotal, 2);
        $iva = round($subtotal * 0.19, 2);
        $total = round($subtotal + $iva, 2);

        if (
            abs($subtotal - (float)$factura['subtotalFactura']) > 0.001 ||
            abs($iva - (float)$factura['valorIVA']) > 0.001 ||
            abs($total - (float)$factura['totalFactura']) > 0.001
        ) {
            throw new RuntimeException(
                'Los valores no coinciden con la factura original.'
            );
        }

        // Construir JSON para Clarisa
        return [
            'nit' => $configuracion['nit'],

            'numeroResolucion' =>
                $configuracion['numeroResolucion'],

            'consecutivoDcto' =>
                $configuracion['consecutivoDcto'],

            'prefijoDcto' =>
                $configuracion['prefijoDcto'],

            'fechaVencimiento' =>
                $configuracion['fechaVencimiento'],

            'formaPago' =>
                $configuracion['formaPago'],

            'mediosPago' =>
                $configuracion['mediosPago'],

            'total' => $total,

            'cliente' => [
                'nombreRazonSocial' =>
                    $factura['nombres'] . ' ' .
                    $factura['apellidos'],

                'tipoIdentificacion' =>
                    $configuracion['tipoIdentificacion'],

                'numIdentificacion' =>
                    $factura['cedula'],

                'naturaleza' => 'NATURAL'
            ],

            'items' => $items
        ];
    }

    private static function crearItem(
        string $codigo,
        string $nombre,
        float $precio,
        float $cantidad,
        string $unidad
    ): array
    {
        return [
            'codigo' => $codigo,
            'nombreItem' => $nombre,
            'precioBaseUnitario' => $precio,
            'cantidad' => $cantidad,
            'unidad' => $unidad,

            'impuestos' => [
                [
                    'tipo' => 'IVA',
                    'claseImpuesto' => 'PO',
                    'tarifaTributo' => 19
                ]
            ]
        ];
    }
}