<?php

/**
 * Limita automatizacion y genera huellas de deduplicacion sin persistir la IP.
 */
class LimitadorSolicitudes
{
    const VARIABLE_MAXIMO_INTENTOS = 'PANTHER_SOLICITUDES_RATE_LIMIT';
    const VARIABLE_VENTANA_INTENTOS = 'PANTHER_SOLICITUDES_RATE_WINDOW_SECONDS';
    const VARIABLE_VENTANA_DEDUPLICACION = 'PANTHER_SOLICITUDES_DEDUP_WINDOW_SECONDS';

    const MAXIMO_INTENTOS_PREDETERMINADO = 5;
    const VENTANA_INTENTOS_PREDETERMINADA = 3600;
    const VENTANA_DEDUPLICACION_PREDETERMINADA = 86400;

    /**
     * Obtiene y anonimiza el origen directo de la conexion. No confia en
     * X-Forwarded-For ni en otras cabeceras controlables por el cliente.
     *
     * @return string HMAC binario de 32 bytes.
     */
    public static function obtenerOrigenHash()
    {
        $origen = isset($_SERVER['REMOTE_ADDR']) ? $_SERVER['REMOTE_ADDR'] : '';

        if (!is_string($origen) || filter_var($origen, FILTER_VALIDATE_IP) === false) {
            throw new RuntimeException('No fue posible identificar el origen de la solicitud.');
        }

        $binario = inet_pton($origen);

        if ($binario === false) {
            throw new RuntimeException('No fue posible normalizar el origen de la solicitud.');
        }

        $normalizado = inet_ntop($binario);

        return ConfiguracionSeguridad::calcularHmacSolicitudes(
            'origen',
            'ip:' . strtolower($normalizado)
        );
    }

    /**
     * Registra atomicamente un intento. El contador se confirma incluso cuando
     * el intento excede el limite, para que los rechazos no reinicien la cuota.
     *
     * @param PDO $pdo
     * @param string $origenHash
     */
    public static function registrarIntento($pdo, $origenHash)
    {
        self::assertHash($origenHash, 'origen');

        if ($pdo->inTransaction()) {
            throw new LogicException('El limitador debe ejecutarse antes de la transaccion de registro.');
        }

        $segundos = self::enteroConfigurado(
            self::VARIABLE_VENTANA_INTENTOS,
            self::VENTANA_INTENTOS_PREDETERMINADA,
            60,
            86400
        );
        $maximo = self::enteroConfigurado(
            self::VARIABLE_MAXIMO_INTENTOS,
            self::MAXIMO_INTENTOS_PREDETERMINADO,
            1,
            1000
        );
        $ventana = self::ventanaActual($segundos);

        try {
            $pdo->beginTransaction();

            $statement = $pdo->prepare(UPSERT_SOLICITUD_RATE_LIMIT);
            $statement->bindValue(1, $origenHash, PDO::PARAM_LOB);
            $statement->bindValue(2, $ventana['inicio'], PDO::PARAM_STR);
            $statement->bindValue(3, $ventana['expiracion'], PDO::PARAM_STR);
            $statement->execute();

            $statement = $pdo->prepare(SELECT_SOLICITUD_RATE_LIMIT);
            $statement->bindValue(1, $origenHash, PDO::PARAM_LOB);
            $statement->bindValue(2, $ventana['inicio'], PDO::PARAM_STR);
            $statement->execute();
            $intentos = (int) $statement->fetchColumn();

            $pdo->commit();
        } catch (Throwable $exception) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }

            error_log('[Panther][solicitudes][rate-limit] ' . $exception->getMessage());
            throw new ExcepcionAPI(
                INTERNAL_SERVER_ERROR,
                ST500,
                'No fue posible validar temporalmente la solicitud.'
            );
        }

        if ($intentos > $maximo) {
            if (!headers_sent()) {
                $restante = strtotime($ventana['expiracion'] . ' UTC') - time();
                header('Retry-After: ' . max(1, $restante));
            }

            throw new ExcepcionAPI(
                TOO_MANY_REQUESTS,
                ST429,
                'Se alcanzo el limite temporal de solicitudes. Intente mas tarde.'
            );
        }
    }

    /**
     * Calcula una huella estable de los campos normalizados del formulario.
     *
     * @param SolicitudInformacion $solicitud
     * @return string HMAC binario de 32 bytes.
     */
    public static function calcularHuellaContenido($solicitud)
    {
        $contenido = json_encode(array(
            'nombreContacto' => $solicitud->nombreContacto,
            'nombreTaller' => $solicitud->nombreTaller,
            'correo' => $solicitud->correo,
            'telefono' => $solicitud->telefono,
            'numeroEmpleados' => $solicitud->numeroEmpleados,
            'planInteres' => $solicitud->planInteres,
            'mensaje' => $solicitud->mensaje
        ), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);

        if ($contenido === false) {
            throw new RuntimeException('No fue posible normalizar la solicitud.');
        }

        return ConfiguracionSeguridad::calcularHmacSolicitudes('contenido', $contenido);
    }

    /**
     * Reserva la combinacion origen/contenido/ventana dentro de la transaccion
     * que inserto la solicitud. Devuelve false si otro envio ya la reservo.
     *
     * @param PDO $pdo
     * @param string $origenHash
     * @param string $huellaContenido
     * @param int $idSolicitud
     * @return bool
     */
    public static function reservarDeduplicacion(
        $pdo,
        $origenHash,
        $huellaContenido,
        $idSolicitud
    ) {
        self::assertHash($origenHash, 'origen');
        self::assertHash($huellaContenido, 'contenido');

        if (!$pdo->inTransaction()) {
            throw new LogicException('La deduplicacion requiere una transaccion activa.');
        }

        $segundos = self::enteroConfigurado(
            self::VARIABLE_VENTANA_DEDUPLICACION,
            self::VENTANA_DEDUPLICACION_PREDETERMINADA,
            60,
            604800
        );
        $ventana = self::ventanaActual($segundos);

        try {
            $statement = $pdo->prepare(INSERT_SOLICITUD_DEDUPLICATION);
            $statement->bindValue(1, $origenHash, PDO::PARAM_LOB);
            $statement->bindValue(2, $huellaContenido, PDO::PARAM_LOB);
            $statement->bindValue(3, $ventana['inicio'], PDO::PARAM_STR);
            $statement->bindValue(4, $idSolicitud, PDO::PARAM_INT);
            $statement->bindValue(5, $ventana['expiracion'], PDO::PARAM_STR);
            $statement->execute();

            return true;
        } catch (PDOException $exception) {
            $driverCode = isset($exception->errorInfo[1])
                ? (int) $exception->errorInfo[1]
                : 0;

            if ($driverCode === 1062) {
                return false;
            }

            throw $exception;
        }
    }

    private static function ventanaActual($segundos)
    {
        $ahora = time();
        $inicio = intdiv($ahora, $segundos) * $segundos;

        return array(
            'inicio' => gmdate('Y-m-d H:i:s', $inicio),
            'expiracion' => gmdate('Y-m-d H:i:s', $inicio + $segundos)
        );
    }

    private static function enteroConfigurado($variable, $predeterminado, $minimo, $maximo)
    {
        $valor = getenv($variable);

        if ($valor === false || $valor === '') {
            return $predeterminado;
        }

        if (!is_string($valor) || !preg_match('/^[0-9]+$/D', $valor)) {
            throw new RuntimeException($variable . ' debe ser un entero positivo.');
        }

        $entero = (int) $valor;

        if ($entero < $minimo || $entero > $maximo) {
            throw new RuntimeException(
                $variable . ' debe estar entre ' . $minimo . ' y ' . $maximo . '.'
            );
        }

        return $entero;
    }

    private static function assertHash($valor, $nombre)
    {
        if (!is_string($valor) || strlen($valor) !== 32) {
            throw new InvalidArgumentException('La huella de ' . $nombre . ' no es valida.');
        }
    }
}
