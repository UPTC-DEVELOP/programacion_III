<?php

/**
 * Representa los datos publicos de un servicio del taller.
 */
class Servicio
{
    public $idServicio;
    public $idCliente;
    public $nombreCliente;
    public $idVehiculo;
    public $placaAuto;
    public $descripcionAuto;
    public $estadoServicio;
    public $fechaHoraServicio;
    public $idEmpleado;
    public $nombreEmpleado;
    public $horasEmpleadas;
    public $valorServicio;
    public $valorIVA;
    public $totalConIVA;
    public $cantidadRepuestos;

    /**
     * Construye el modelo desde una fila devuelta por PDO.
     *
     * @param array $row
     * @return Servicio
     */
    public static function fromRow($row)
    {
        $servicio = new self();

        $servicio->idServicio = $row['idServicio'];
        $servicio->idCliente = $row['idCliente'];
        $servicio->nombreCliente = $row['nombreCliente'];
        $servicio->idVehiculo = $row['idVehiculo'];
        $servicio->placaAuto = $row['placaAuto'];
        $servicio->descripcionAuto = $row['descripcionAuto'];
        $servicio->estadoServicio = $row['estadoServicio'];
        $servicio->fechaHoraServicio = $row['fechaHoraServicio'];
        $servicio->idEmpleado = $row['idEmpleado'];
        $servicio->nombreEmpleado = $row['nombreEmpleado'];
        $servicio->horasEmpleadas = $row['horasEmpleadas'] === null ? null : (float) $row['horasEmpleadas'];
        $servicio->valorServicio = $row['valorServicio'] === null ? null : (float) $row['valorServicio'];
        $servicio->valorIVA = $row['valorIVA'] === null ? null : (float) $row['valorIVA'];
        $servicio->totalConIVA = $row['totalConIVA'] === null ? null : (float) $row['totalConIVA'];
        $servicio->cantidadRepuestos = (int) $row['cantidadRepuestos'];

        return $servicio;
    }
}
