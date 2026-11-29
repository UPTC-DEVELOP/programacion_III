<?php

class ReservasPublicas
{
    public static function init()
    {
    }

    public static function post($request)
    {
        $body = file_get_contents('php://input', false, null, 0, 8193);
        if ($body === false || strlen($body) > 8192) {
            throw new ExcepcionAPI(BAD_REQUEST, ST400, "La solicitud supera el tamaño permitido.");
        }

        $reserva = json_decode($body);
        if (json_last_error() !== JSON_ERROR_NONE || !is_object($reserva)) {
            throw new ExcepcionAPI(BAD_REQUEST, ST400, "Envía los datos de la reserva en formato JSON.");
        }

        $nombre = self::leerTexto($reserva, 'nombre', 50);
        $correo = self::leerTexto($reserva, 'correo', 254);
        $telefono = self::leerTexto($reserva, 'telefono', 15);
        $servicio = self::leerTexto($reserva, 'servicio', 100);
        $fecha = self::leerTexto($reserva, 'fecha', 10);
        $vehiculo = self::leerTexto($reserva, 'vehiculo', 150, false);
        $mensaje = self::leerTexto($reserva, 'mensaje', 2000, false);

        if (self::longitud($nombre) < 3 || preg_match('/^[\p{L}\p{M} ]+$/u', $nombre) !== 1) {
            throw new ExcepcionAPI(BAD_REQUEST, ST400, "Ingresa un nombre válido de 3 a 50 letras.");
        }
        if (filter_var($correo, FILTER_VALIDATE_EMAIL) === false) {
            throw new ExcepcionAPI(BAD_REQUEST, ST400, "Ingresa un correo electrónico válido.");
        }
        if (
            preg_match('/^[0-9+\s-]{7,15}$/D', $telefono) !== 1
            || strlen(preg_replace('/\D/', '', $telefono)) < 7
        ) {
            throw new ExcepcionAPI(BAD_REQUEST, ST400, "Ingresa un teléfono válido.");
        }

        $serviciosPermitidos = array(
            "Mecánica general",
            "Revisión de aceite y frenos",
            "Servicios de reparación",
            "Cambio de neumáticos",
            "Cambio de batería",
            "Chapa y pintura",
            "Accesorios del automóvil"
        );
        if (!in_array($servicio, $serviciosPermitidos, true)) {
            throw new ExcepcionAPI(BAD_REQUEST, ST400, "Selecciona un servicio válido.");
        }

        $zonaHoraria = new DateTimeZone('America/Bogota');
        $fechaVisita = DateTimeImmutable::createFromFormat('!Y-m-d', $fecha, $zonaHoraria);
        if (
            !$fechaVisita
            || $fechaVisita->format('Y-m-d') !== $fecha
            || $fechaVisita < new DateTimeImmutable('today', $zonaHoraria)
        ) {
            throw new ExcepcionAPI(BAD_REQUEST, ST400, "Selecciona una fecha válida que no haya pasado.");
        }

        try {
            $pdo = Connection::getInstance()->getConnection();
            $statement = $pdo->prepare(
                "INSERT INTO solicitud_reserva
                    (nombre, correo, telefono, servicio, fecha_preferida, vehiculo, mensaje)
                 VALUES (?, ?, ?, ?, ?, ?, ?)"
            );
            $statement->execute(array(
                $nombre,
                $correo,
                $telefono,
                $servicio,
                $fecha,
                $vehiculo,
                $mensaje
            ));
        } catch (PDOException $error) {
            error_log("No se pudo guardar la solicitud de reserva: " . $error->getMessage());
            throw new ExcepcionAPI(
                INTERNAL_SERVER_ERROR,
                ST500,
                "No fue posible guardar la solicitud. Intenta de nuevo más tarde."
            );
        } catch (ExcepcionAPI $error) {
            error_log("No se pudo conectar para guardar la solicitud: " . $error->getMessage());
            throw new ExcepcionAPI(
                INTERNAL_SERVER_ERROR,
                ST500,
                "No fue posible guardar la solicitud. Intenta de nuevo más tarde."
            );
        }

        return new ContentBody(CREATE, ST201, array(
            "id" => (int) $pdo->lastInsertId(),
            "mensaje" => "Solicitud registrada correctamente."
        ));
    }

    private static function leerTexto($datos, $campo, $maximo, $obligatorio = true)
    {
        if (!property_exists($datos, $campo)) {
            if (!$obligatorio) {
                return null;
            }
            throw new ExcepcionAPI(BAD_REQUEST, ST400, "Falta el campo obligatorio: " . $campo . ".");
        }

        $valor = $datos->$campo;
        if ($valor === null && !$obligatorio) {
            return null;
        }
        if (!is_string($valor)) {
            throw new ExcepcionAPI(BAD_REQUEST, ST400, "El campo " . $campo . " debe ser texto.");
        }

        $valor = trim($valor);
        if ($obligatorio && $valor === "") {
            throw new ExcepcionAPI(BAD_REQUEST, ST400, "El campo " . $campo . " es obligatorio.");
        }
        if (self::longitud($valor) > $maximo) {
            throw new ExcepcionAPI(BAD_REQUEST, ST400, "El campo " . $campo . " supera la longitud permitida.");
        }

        return $valor === "" ? null : $valor;
    }

    private static function longitud($valor)
    {
        return preg_match_all('/./us', $valor);
    }
}
