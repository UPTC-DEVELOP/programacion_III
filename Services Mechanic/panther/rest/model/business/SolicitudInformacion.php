<?php

/**
 * Representa una solicitud de informacion recibida desde la landing page.
 * Los nombres publicos usan camelCase y se mantienen separados del esquema SQL.
 */
class SolicitudInformacion
{
    public $idSolicitud;
    public $nombreContacto;
    public $nombreTaller;
    public $correo;
    public $telefono;
    public $numeroEmpleados;
    public $planInteres;
    public $mensaje;
    public $estado;
    public $fechaCreacion;
    public $fechaActualizacion;
    public $fechaCambioEstado;
    public $actualizadaPor;

    /**
     * Construye el modelo desde una fila con alias publicos devuelta por PDO.
     *
     * @param array $row
     * @return SolicitudInformacion
     */
    public static function fromRow($row)
    {
        $solicitud = new self();
        $solicitud->idSolicitud = (int) $row['idSolicitud'];
        $solicitud->nombreContacto = $row['nombreContacto'];
        $solicitud->nombreTaller = $row['nombreTaller'];
        $solicitud->correo = $row['correo'];
        $solicitud->telefono = $row['telefono'];
        $solicitud->numeroEmpleados = $row['numeroEmpleados'] === null
            ? null
            : (int) $row['numeroEmpleados'];
        $solicitud->planInteres = $row['planInteres'];
        $solicitud->mensaje = isset($row['mensaje']) ? $row['mensaje'] : null;
        $solicitud->estado = $row['estado'];
        $solicitud->fechaCreacion = $row['fechaCreacion'];
        $solicitud->fechaActualizacion = $row['fechaActualizacion'];
        $solicitud->fechaCambioEstado = isset($row['fechaCambioEstado'])
            ? $row['fechaCambioEstado']
            : null;
        $solicitud->actualizadaPor = isset($row['actualizadaPor'])
            && $row['actualizadaPor'] !== null
            ? (int) $row['actualizadaPor']
            : null;

        return $solicitud;
    }

    /**
     * Devuelve exclusivamente los campos previstos para el listado.
     *
     * @return array
     */
    public function toSummary()
    {
        return array(
            'idSolicitud' => $this->idSolicitud,
            'nombreContacto' => $this->nombreContacto,
            'nombreTaller' => $this->nombreTaller,
            'correo' => $this->correo,
            'telefono' => $this->telefono,
            'numeroEmpleados' => $this->numeroEmpleados,
            'planInteres' => $this->planInteres,
            'estado' => $this->estado,
            'fechaCreacion' => $this->fechaCreacion,
            'fechaActualizacion' => $this->fechaActualizacion
        );
    }

    /**
     * Devuelve todos los campos administrativos del detalle.
     *
     * @return array
     */
    public function toDetail()
    {
        return array_merge($this->toSummary(), array(
            'mensaje' => $this->mensaje,
            'fechaCambioEstado' => $this->fechaCambioEstado,
            'actualizadaPor' => $this->actualizadaPor
        ));
    }
}

