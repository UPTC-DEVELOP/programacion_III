<?php
declare(strict_types=1);

namespace panther\ctrl\business;

use panther\ctrl\core\segurity\UserAction;
use panther\integracion\ClarisaAPI;
use panther\integracion\GeneradorFacturaElectronica;
use panther\querys\business\FacturaElectronicaQueries;
use panther\cxn\Connection;
use panther\util\ContentBody;
use panther\util\Status;
use PDO;
use Throwable;

class Facturacionelectronica
{
    private function iniciarSesion(): void
    {
        if (session_status() === PHP_SESSION_NONE) {
            session_start();
        }
    }

    private function sesionActiva(): bool
    {
        return isset($_SESSION['clarisa_token']) &&
            ($_SESSION['clarisa_expiracion'] ?? 0) > time();
    }

    // Generar datos de la factura
    private function generarFactura(
        int $idFactura,
        ?array $configuracion = null
    ): array
    {
        // Datos provisionales para visualizar el JSON
        $configuracion = $configuracion ?? [
            'nit' => '12345',
            'numeroResolucion' => '18760000001',
            'consecutivoDcto' => '990000001',
            'prefijoDcto' => 'SETP',
            'fechaVencimiento' => date('Y-m-d'),
            'formaPago' => '1',
            'mediosPago' => ['30'],
            'tipoIdentificacion' => 'CC',
            'unidadHoras' => '94'
        ];

        return GeneradorFacturaElectronica::generar(
            $idFactura,
            $configuracion
        );
    }

    // Autenticacion y envio
    public function post(array $request): mixed
    {
        UserAction::authenticator();

        $this->iniciarSesion();

        $accion = $request[0] ?? '';

        try {

            if ($accion === 'login') {

                $datos = json_decode(
                    file_get_contents('php://input')
                );

                if (empty($datos->usuario) ||
                    empty($datos->contrasenia)) {

                    return new ContentBody(
                        Status::BAD_REQUEST,
                        Status::ST400,
                        'Usuario y contrasenia obligatorios.'
                    );
                }

                $resultado = ClarisaAPI::login(
                    $datos->usuario,
                    $datos->contrasenia
                );

                session_regenerate_id(true);

                $_SESSION['clarisa_token'] =
                    $resultado['token'];

                $_SESSION['clarisa_expiracion'] =
                    time() + 43200;

                $_SESSION['clarisa_usuario'] =
                    $resultado['usuario']['userName'];

                return new ContentBody(
                    Status::OK,
                    Status::ST200,
                    [
                        'autenticado' => true,
                        'usuario' =>
                            $_SESSION['clarisa_usuario'],
                        'mensaje' =>
                            'Conexion exitosa con Clarisa.'
                    ]
                );
            }

            if ($accion === 'enviar') {

                $idFactura = filter_var(
                    $request[1] ?? null,
                    FILTER_VALIDATE_INT,
                    ['options' => ['min_range' => 1]]
                );

                if ($idFactura === false) {

                    return new ContentBody(
                        Status::BAD_REQUEST,
                        Status::ST400,
                        'ID de factura invalido.'
                    );
                }

                return $this->enviarFactura($idFactura);
            }

            return new ContentBody(
                Status::BAD_REQUEST,
                Status::ST400,
                'Accion no reconocida.'
            );

        } catch (Throwable $e) {

            error_log($e->getMessage());

            return new ContentBody(
                Status::INTERNAL_SERVER_ERROR,
                Status::ST500,
                'No fue posible realizar la operacion.'
            );
        }
    }

    // Enviar factura electronica
    private function enviarFactura(int $idFactura): mixed
    {
        if (!$this->sesionActiva()) {

            return new ContentBody(
                Status::BAD_REQUEST,
                Status::ST400,
                'Debe iniciar sesion en Clarisa.'
            );
        }

        // Bloquear envios hasta confirmar la configuracion
        if (getenv('CLARISA_ENVIO_HABILITADO') !== '1') {

            return new ContentBody(
                Status::BAD_REQUEST,
                Status::ST400,
                'Envio deshabilitado. Verifique la configuracion.'
            );
        }

        $configuracion = [
            'nit' => getenv('CLARISA_NIT'),
            'numeroResolucion' =>
                getenv('CLARISA_RESOLUCION'),
            'consecutivoDcto' =>
                getenv('CLARISA_CONSECUTIVO'),
            'prefijoDcto' =>
                getenv('CLARISA_PREFIJO'),
            'fechaVencimiento' => date('Y-m-d'),
            'formaPago' => '1',
            'mediosPago' => ['30'],
            'tipoIdentificacion' => 'CC',
            'unidadHoras' =>
                getenv('CLARISA_UNIDAD_HORAS')
        ];

        foreach ($configuracion as $valor) {
            if ($valor === false || $valor === '') {
                return new ContentBody(
                    Status::BAD_REQUEST,
                    Status::ST400,
                    'Configuracion de Clarisa incompleta.'
                );
            }
        }

        $conexion = Connection::getInstance()
            ->getConnection();

        // Verificar si ya existe un envio
        $consulta = $conexion->prepare(
            FacturaElectronicaQueries::CONSULTAR_POR_FACTURA
        );

        $consulta->execute([$idFactura]);

        $registro = $consulta->fetch(PDO::FETCH_ASSOC);

        if ($registro) {

            return new ContentBody(
                Status::BAD_REQUEST,
                Status::ST400,
                'La factura ya tiene un registro de envio.'
            );
        }

        // Generar JSON
        $factura = $this->generarFactura(
            $idFactura,
            $configuracion
        );

        // Reservar registro antes de enviar
        $consulta = $conexion->prepare(
            FacturaElectronicaQueries::REGISTRAR_ENVIO
        );

        $consulta->execute([$idFactura]);

        try {

            $resultado = ClarisaAPI::enviarFactura(
                $_SESSION['clarisa_token'],
                $factura
            );

            $respuesta = $resultado['respuesta'];

            $cufe = $respuesta['data']
                ['informacionFacQR']['CUFE'] ?? null;

            $estado = 'Por verificar';

            if (
                $resultado['codigoHTTP'] === 200 &&
                ($respuesta['success'] ?? false) === true &&
                ($respuesta['data']['estadoDIAN'] ?? '')
                    === 'APROBADA' &&
                !empty($cufe)
            ) {
                $estado = 'Aprobada';

            } elseif (
                $resultado['codigoHTTP'] === 206 &&
                ($respuesta['success'] ?? null) === false
            ) {
                $estado = 'Rechazada';
            }

            // Guardar respuesta de Clarisa
            $consulta = $conexion->prepare(
                FacturaElectronicaQueries::ACTUALIZAR_RESPUESTA
            );

            $consulta->execute([
                $estado,
                $cufe,
                json_encode(
                    $resultado,
                    JSON_UNESCAPED_UNICODE |
                    JSON_THROW_ON_ERROR
                ),
                $idFactura
            ]);

            return new ContentBody(
                Status::OK,
                Status::ST200,
                [
                    'idFactura' => $idFactura,
                    'estado' => $estado,
                    'cufe' => $cufe,
                    'respuestaClarisa' => $respuesta
                ]
            );

        } catch (Throwable $e) {

            error_log($e->getMessage());

            $consulta = $conexion->prepare(
                FacturaElectronicaQueries::ACTUALIZAR_RESPUESTA
            );

            $consulta->execute([
                'Por verificar',
                null,
                json_encode([
                    'mensaje' =>
                        'No se pudo confirmar el envio.'
                ]),
                $idFactura
            ]);

            return new ContentBody(
                Status::INTERNAL_SERVER_ERROR,
                Status::ST500,
                'Envio por verificar. No reenviar automaticamente.'
            );
        }
    }

    // Consultas
    public function get(array $request): mixed
    {
        UserAction::authenticator();

        $this->iniciarSesion();

        $accion = $request[0] ?? '';

        try {

            if ($accion === 'generar') {

                $idFactura = filter_var(
                    $request[1] ?? null,
                    FILTER_VALIDATE_INT,
                    ['options' => ['min_range' => 1]]
                );

                if ($idFactura === false) {

                    return new ContentBody(
                        Status::BAD_REQUEST,
                        Status::ST400,
                        'ID de factura invalido.'
                    );
                }

                return new ContentBody(
                    Status::OK,
                    Status::ST200,
                    $this->generarFactura($idFactura)
                );
            }

            if ($accion === 'historial') {

                $conexion = Connection::getInstance()
                    ->getConnection();

                $consulta = $conexion->prepare(
                    FacturaElectronicaQueries::CONSULTAR_TODAS
                );

                $consulta->execute();

                return new ContentBody(
                    Status::OK,
                    Status::ST200,
                    $consulta->fetchAll(PDO::FETCH_ASSOC)
                );
            }

            $autenticado = $this->sesionActiva();

            return new ContentBody(
                Status::OK,
                Status::ST200,
                [
                    'autenticado' => $autenticado,
                    'usuario' => $autenticado
                        ? $_SESSION['clarisa_usuario']
                        : null
                ]
            );

        } catch (Throwable $e) {

            error_log($e->getMessage());

            return new ContentBody(
                Status::INTERNAL_SERVER_ERROR,
                Status::ST500,
                'No fue posible realizar la consulta.'
            );
        }
    }

    // Cerrar sesion de Clarisa
    public function delete(array $request): mixed
    {
        UserAction::authenticator();

        $this->iniciarSesion();

        unset(
            $_SESSION['clarisa_token'],
            $_SESSION['clarisa_expiracion'],
            $_SESSION['clarisa_usuario']
        );

        return new ContentBody(
            Status::OK,
            Status::ST200,
            'Sesion de Clarisa cerrada localmente.'
        );
    }

    public function put(array $request): mixed
    {
        UserAction::authenticator();

        return new ContentBody(
            Status::BAD_REQUEST,
            Status::ST400,
            'Metodo no implementado.'
        );
    }
}