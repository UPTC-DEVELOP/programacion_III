<?php

/**
 * Representa los datos publicos de un vehiculo.
 */
class Vehiculo
{
    public $idVehiculo;
    public $placa;
    public $marca;
    public $linea;
    public $modelo;
    public $color;
    public $idCliente;
    public $propietario;
    public $fechaIngreso;

    public function __construct($idVehiculo, $placa, $marca, $linea, $modelo, $color, $idCliente, $propietario = null, $fechaIngreso = null)
    {
        $this->idVehiculo = $idVehiculo;
        $this->placa = $placa;
        $this->marca = $marca;
        $this->linea = $linea;
        $this->modelo = $modelo;
        $this->color = $color;
        $this->idCliente = $idCliente;
        $this->propietario = $propietario;
        $this->fechaIngreso = $fechaIngreso;
    }

    /**
     * Construye el modelo desde una fila devuelta por PDO.
     *
     * @param array $row
     * @return Vehiculo
     */
    public static function fromRow($row)
    {
        return new self(
            $row['idVehiculo'],
            $row['placa'],
            $row['marca'],
            $row['linea'],
            (int) $row['modelo'],
            $row['color'],
            $row['idCliente'],
            $row['propietario'],
            $row['fechaIngreso']
        );
    }
}
