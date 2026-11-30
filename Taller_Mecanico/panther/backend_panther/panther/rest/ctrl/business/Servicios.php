
<?php

class Servicios
{
    public function init()
    {
        // No requiere inicialización.
    }

    // GET: consultar catálogo público o rutas administrativas.
    public static function get($request)
    {
        $ruta = $request[0] ?? '';

        if ($ruta === 'solicitudes') {
            return self::getSolicitudes($request);
        }

        if ($ruta === 'tecnicos') {
            return self::getTecnicosActivos($request);
        }

        // Catálogo público.
        $pdo = Connection::getInstance()->getConnection();

        $sql = "SELECT id_servicio, nombre, descripcion, precio
                FROM servicios
                WHERE estado = 'Activo'
                ORDER BY nombre ASC";

        $statement = $pdo->prepare($sql);
        $statement->execute();

        return new ContentBody(
            OK,
            ST200,
            $statement->fetchAll(PDO::FETCH_ASSOC)
        );
    }

    // POST: registrar solicitud pública o asignar técnico.
    public static function post($request)
    {
        $ruta = $request[0] ?? '';

        if ($ruta === 'asignar') {
            return self::asignar($request);
        }

        // Registro público de solicitud.
        $datos = JSONUtil::decodeJSON();

        if (is_object($datos) && isset($datos->id_cliente)) {
            return self::registrarOrden($datos);
        }

        self::validarSolicitud($datos);

        $pdo = Connection::getInstance()->getConnection();

        try {
            $pdo->beginTransaction();

            $consulta = $pdo->prepare(
                "SELECT id_servicio
                 FROM servicios
                 WHERE id_servicio = ?
                 AND estado = 'Activo'"
            );

            $consulta->execute([(int) $datos->id_servicio]);

            if (!$consulta->fetch()) {
                throw new ExcepcionAPI(
                    NOT_FOUND,
                    ST404,
                    "El servicio seleccionado no existe o está inactivo"
                );
            }

            $consulta = $pdo->prepare(
                "SELECT id
                 FROM person
                 WHERE identitydocument = ?
                 AND document_type_id = ?
                 AND dateDelete IS NULL
                 LIMIT 1"
            );

            $consulta->execute([
                trim($datos->identitydocument),
                (int) $datos->document_type_id
            ]);

            $cliente = $consulta->fetch(PDO::FETCH_ASSOC);

            if ($cliente) {
                $idCliente = (int) $cliente['id'];
            } else {
                $sql = "INSERT INTO person
                        (name, lastName, phone, document_type_id,
                         identitydocument, email, address)
                        VALUES (?, ?, ?, ?, ?, ?, ?)";

                $statement = $pdo->prepare($sql);

                $statement->execute([
                    trim($datos->name),
                    trim($datos->lastName),
                    trim($datos->phone),
                    (int) $datos->document_type_id,
                    trim($datos->identitydocument),
                    $datos->email ?? null,
                    $datos->address ?? null
                ]);

                $idCliente = (int) $pdo->lastInsertId();
            }

            $sql = "INSERT INTO solicitudes_servicio
                    (id_cliente, id_servicio, descripcion_cliente, fecha_ingreso)
                    VALUES (?, ?, ?, CURDATE())";

            $statement = $pdo->prepare($sql);

            $statement->execute([
                $idCliente,
                (int) $datos->id_servicio,
                isset($datos->descripcion_cliente)
                    ? trim($datos->descripcion_cliente)
                    : null
            ]);

            $idSolicitud = (int) $pdo->lastInsertId();

            $pdo->commit();

            return new ContentBody(
                CREATE,
                ST201,
                [
                    "mensaje" => "Solicitud registrada correctamente",
                    "id_solicitud" => $idSolicitud,
                    "estado" => "Pendiente"
                ]
            );

        } catch (Exception $e) {

            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }

            throw $e;
        }
    }

    // Registrar una orden desde Gestión usando las tablas existentes.
    private static function registrarOrden($datos)
    {
        UserAction::authenticator();

        $idCliente = self::idOrdenRequerido($datos, 'id_cliente');
        $idTecnico = self::idOrdenRequerido($datos, 'id_tecnico');
        $idServicio = self::idOrdenRequerido($datos, 'id_servicio');
        $idVehiculo = isset($datos->id_vehiculo) && $datos->id_vehiculo !== ''
            ? self::idOrdenRequerido($datos, 'id_vehiculo')
            : null;
        $fechaIngreso = self::fechaOrdenRequerida($datos, 'fecha_ingreso');
        $fechaEntrega = isset($datos->fecha_entrega) && $datos->fecha_entrega !== ''
            ? self::fechaOrdenRequerida($datos, 'fecha_entrega')
            : null;
        $costo = isset($datos->costo_estimado) ? $datos->costo_estimado : null;

        if (
            !is_numeric($costo) ||
            $costo < 0 ||
            $costo > 9999999999.99
        ) {
            throw new ExcepcionAPI(
                BAD_REQUEST,
                ST400,
                'El costo estimado debe ser un valor válido mayor o igual a cero.'
            );
        }

        if ($fechaEntrega !== null && $fechaEntrega < $fechaIngreso) {
            throw new ExcepcionAPI(
                BAD_REQUEST,
                ST400,
                'La fecha de entrega no puede ser anterior a la fecha de ingreso.'
            );
        }

        if (
            isset($datos->descripcion_cliente) &&
            !is_string($datos->descripcion_cliente)
        ) {
            throw new ExcepcionAPI(
                BAD_REQUEST,
                ST400,
                'La descripción de la orden no es válida.'
            );
        }

        $pdo = Connection::getInstance()->getConnection();

        $consulta = $pdo->prepare(
            'SELECT id FROM person WHERE id = ? AND dateDelete IS NULL'
        );
        $consulta->execute([$idCliente]);
        if (!$consulta->fetch()) {
            throw new ExcepcionAPI(BAD_REQUEST, ST400, 'El cliente seleccionado no existe.');
        }

        if ($idVehiculo !== null) {
            $consulta = $pdo->prepare(
                'SELECT id FROM vehiculos
                 WHERE id = ? AND person_id = ? AND dateDelete IS NULL'
            );
            $consulta->execute([$idVehiculo, $idCliente]);
            if (!$consulta->fetch()) {
                throw new ExcepcionAPI(
                    BAD_REQUEST,
                    ST400,
                    'El vehículo no pertenece al cliente seleccionado.'
                );
            }
        }

        $consulta = $pdo->prepare(
            "SELECT id_tecnico FROM tecnicos
             WHERE id_tecnico = ? AND estado = 'Activo'"
        );
        $consulta->execute([$idTecnico]);
        if (!$consulta->fetch()) {
            throw new ExcepcionAPI(BAD_REQUEST, ST400, 'El técnico seleccionado no está activo.');
        }

        $consulta = $pdo->prepare(
            "SELECT id_servicio FROM servicios
             WHERE id_servicio = ? AND estado = 'Activo'"
        );
        $consulta->execute([$idServicio]);
        if (!$consulta->fetch()) {
            throw new ExcepcionAPI(BAD_REQUEST, ST400, 'El servicio seleccionado no está activo.');
        }

        $statement = $pdo->prepare(
            'INSERT INTO solicitudes_servicio
                (id_cliente, id_vehiculo, id_tecnico, id_servicio,
                 descripcion_cliente, fecha_ingreso, fecha_entrega, costo_estimado)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
        );
        $statement->execute([
            $idCliente,
            $idVehiculo,
            $idTecnico,
            $idServicio,
            isset($datos->descripcion_cliente) ? trim($datos->descripcion_cliente) : null,
            $fechaIngreso,
            $fechaEntrega,
            $costo
        ]);

        return new ContentBody(
            CREATE,
            ST201,
            [
                'mensaje' => 'Orden registrada correctamente.',
                'id_solicitud' => (int) $pdo->lastInsertId()
            ]
        );
    }

    private static function idOrdenRequerido($datos, $campo)
    {
        if (
            !isset($datos->$campo) ||
            !is_numeric($datos->$campo) ||
            (int) $datos->$campo <= 0
        ) {
            throw new ExcepcionAPI(
                BAD_REQUEST,
                ST400,
                'Selecciona un ' . str_replace('_', ' ', $campo) . ' válido.'
            );
        }

        return (int) $datos->$campo;
    }

    private static function fechaOrdenRequerida($datos, $campo)
    {
        if (!isset($datos->$campo) || !is_string($datos->$campo)) {
            throw new ExcepcionAPI(
                BAD_REQUEST,
                ST400,
                'La fecha de ingreso no es válida.'
            );
        }

        $fecha = DateTime::createFromFormat('!Y-m-d', $datos->$campo);
        if (!$fecha || $fecha->format('Y-m-d') !== $datos->$campo) {
            throw new ExcepcionAPI(
                BAD_REQUEST,
                ST400,
                'La fecha de ingreso no es válida.'
            );
        }

        return $fecha->format('Y-m-d');
    }

    // PUT: actualizar estado de una solicitud.
    public static function put($request)
    {
        $ruta = $request[0] ?? '';

        if ($ruta === 'estado') {
            return self::actualizarEstado($request);
        }

        throw new ExcepcionAPI(
            BAD_REQUEST,
            ST400,
            'Ruta PUT no válida.'
        );
    }

    // GET administrativo: consultar solicitudes.
    public static function getSolicitudes($request)
    {
        UserAction::authenticator();

        $pdo = Connection::getInstance()->getConnection();

        $sql = "SELECT
                    ss.id_solicitud,
                    ss.fecha_ingreso AS fecha_solicitud,
                    ss.estado,
                    ss.descripcion_cliente,
                    p.name AS nombre_cliente,
                    p.lastName AS apellido_cliente,
                    p.phone AS telefono_cliente,
                    p.identitydocument AS documento_cliente,
                    s.nombre AS servicio,
                    s.precio,
                    ss.id_tecnico,
                    CONCAT(t.nombres, ' ', t.apellidos) AS tecnico
                FROM solicitudes_servicio ss
                INNER JOIN person p ON p.id = ss.id_cliente
                INNER JOIN servicios s ON s.id_servicio = ss.id_servicio
                LEFT JOIN tecnicos t
                    ON t.id_tecnico = ss.id_tecnico
                ORDER BY ss.fecha_ingreso DESC, ss.id_solicitud DESC";

        $statement = $pdo->query($sql);

        return new ContentBody(
            OK,
            ST200,
            $statement->fetchAll(PDO::FETCH_ASSOC)
        );
    }

    // GET administrativo: consultar técnicos activos.
    public static function getTecnicosActivos($request)
    {
        UserAction::authenticator();

        $pdo = Connection::getInstance()->getConnection();

        $sql = "SELECT id_tecnico, nombres, apellidos
                FROM tecnicos
                WHERE estado = 'Activo'
                ORDER BY apellidos, nombres";

        $statement = $pdo->query($sql);

        return new ContentBody(
            OK,
            ST200,
            $statement->fetchAll(PDO::FETCH_ASSOC)
        );
    }

    // POST administrativo: asignar un técnico.
    public static function asignar($request)
    {
        UserAction::authenticator();

        $datos = JSONUtil::decodeJSON();

        if (
            !is_object($datos) ||
            !isset($datos->id_solicitud, $datos->id_tecnico) ||
            !is_numeric($datos->id_solicitud) ||
            !is_numeric($datos->id_tecnico) ||
            (int) $datos->id_solicitud <= 0 ||
            (int) $datos->id_tecnico <= 0
        ) {
            throw new ExcepcionAPI(
                BAD_REQUEST,
                ST400,
                'La solicitud y el técnico son obligatorios.'
            );
        }

        $pdo = Connection::getInstance()->getConnection();

        try {
            $pdo->beginTransaction();

            $consulta = $pdo->prepare(
                "SELECT estado
                 FROM solicitudes_servicio
                 WHERE id_solicitud = ?
                 FOR UPDATE"
            );

            $consulta->execute([(int) $datos->id_solicitud]);

            $solicitud = $consulta->fetch(PDO::FETCH_ASSOC);

            if (!$solicitud) {
                throw new ExcepcionAPI(
                    NOT_FOUND,
                    ST404,
                    'La solicitud no existe.'
                );
            }

            if (in_array($solicitud['estado'], ['Completado', 'Entregado', 'Cancelado'], true)) {
                throw new ExcepcionAPI(
                    BAD_REQUEST,
                    ST400,
                    'No se puede asignar una solicitud terminada o cancelada.'
                );
            }

            $consulta = $pdo->prepare(
                "SELECT id_tecnico
                 FROM tecnicos
                 WHERE id_tecnico = ?
                 AND estado = 'Activo'"
            );

            $consulta->execute([(int) $datos->id_tecnico]);

            if (!$consulta->fetch()) {
                throw new ExcepcionAPI(
                    BAD_REQUEST,
                    ST400,
                    'El técnico no existe o está inactivo.'
                );
            }

            $consulta = $pdo->prepare(
                "UPDATE solicitudes_servicio
                 SET id_tecnico = ?
                 WHERE id_solicitud = ?"
            );

            $consulta->execute([
                (int) $datos->id_tecnico,
                (int) $datos->id_solicitud
            ]);

            $pdo->commit();

            return new ContentBody(
                OK,
                ST200,
                ['mensaje' => 'Técnico asignado correctamente']
            );

        } catch (Exception $e) {

            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }

            throw $e;
        }
    }

    // PUT administrativo: actualizar estado.
    public static function actualizarEstado($request)
    {
        UserAction::authenticator();

        $datos = JSONUtil::decodeJSON();

        $estadosPermitidos = [
            'Pendiente',
            'En proceso',
            'En espera',
            'Completado',
            'Entregado',
            'Cancelado'
        ];

        if (
            !is_object($datos) ||
            !isset($datos->id_solicitud, $datos->estado) ||
            !is_numeric($datos->id_solicitud) ||
            (int) $datos->id_solicitud <= 0 ||
            !in_array($datos->estado, $estadosPermitidos, true)
        ) {
            throw new ExcepcionAPI(
                BAD_REQUEST,
                ST400,
                'Los datos o el estado de la solicitud no son válidos.'
            );
        }

        $pdo = Connection::getInstance()->getConnection();

        // Los estados de trabajo requieren un técnico asignado.
        if (in_array($datos->estado, ['En proceso', 'Completado', 'Entregado'], true)) {
            $consulta = $pdo->prepare(
                "SELECT id_tecnico
                 FROM solicitudes_servicio
                 WHERE id_solicitud = ?"
            );

            $consulta->execute([(int) $datos->id_solicitud]);

            $asignacion = $consulta->fetch(PDO::FETCH_ASSOC);

            if (!$asignacion || !$asignacion['id_tecnico']) {
                throw new ExcepcionAPI(
                    BAD_REQUEST,
                    ST400,
                    'Debes asignar un técnico antes de cambiar a este estado.'
                );
            }
        }

        $consulta = $pdo->prepare(
            "UPDATE solicitudes_servicio
             SET estado = ?
             WHERE id_solicitud = ?"
        );

        $consulta->execute([
            $datos->estado,
            (int) $datos->id_solicitud
        ]);

        if ($consulta->rowCount() === 0) {
            $consulta = $pdo->prepare(
                "SELECT id_solicitud
                 FROM solicitudes_servicio
                 WHERE id_solicitud = ?"
            );

            $consulta->execute([(int) $datos->id_solicitud]);

            if (!$consulta->fetch()) {
                throw new ExcepcionAPI(
                    NOT_FOUND,
                    ST404,
                    'La solicitud no existe.'
                );
            }
        }

        return new ContentBody(
            OK,
            ST200,
            ['mensaje' => 'Estado actualizado correctamente']
        );
    }

    // Validar los datos enviados por el cliente.
    private static function validarSolicitud($datos)
    {
        if (!is_object($datos)) {
            throw new ExcepcionAPI(
                BAD_REQUEST,
                ST400,
                "Los datos de la solicitud no son válidos"
            );
        }

        $obligatorios = [
            'id_servicio',
            'name',
            'lastName',
            'phone',
            'document_type_id',
            'identitydocument'
        ];

        foreach ($obligatorios as $campo) {
            if (
                !isset($datos->$campo) ||
                (is_string($datos->$campo) &&
                trim($datos->$campo) === '')
            ) {
                throw new ExcepcionAPI(
                    BAD_REQUEST,
                    ST400,
                    "El campo {$campo} es obligatorio"
                );
            }
        }

        if (
            !is_numeric($datos->id_servicio) ||
            (int) $datos->id_servicio <= 0 ||
            !is_numeric($datos->document_type_id) ||
            (int) $datos->document_type_id <= 0
        ) {
            throw new ExcepcionAPI(
                BAD_REQUEST,
                ST400,
                "El servicio o tipo de documento no es válido"
            );
        }

        if (
            strlen(trim($datos->name)) > 30 ||
            strlen(trim($datos->lastName)) > 30 ||
            strlen(trim($datos->phone)) > 20 ||
            strlen(trim($datos->identitydocument)) > 20
        ) {
            throw new ExcepcionAPI(
                BAD_REQUEST,
                ST400,
                "Uno de los datos personales supera la longitud permitida"
            );
        }

        if (
            isset($datos->email) &&
            $datos->email !== '' &&
            !filter_var($datos->email, FILTER_VALIDATE_EMAIL)
        ) {
            throw new ExcepcionAPI(
                BAD_REQUEST,
                ST400,
                "El correo electrónico no es válido"
            );
        }

        if (
            isset($datos->address) &&
            strlen($datos->address) > 60
        ) {
            throw new ExcepcionAPI(
                BAD_REQUEST,
                ST400,
                "La dirección supera los 60 caracteres"
            );
        }

        if (
            isset($datos->descripcion_cliente) &&
            !is_string($datos->descripcion_cliente)
        ) {
            throw new ExcepcionAPI(
                BAD_REQUEST,
                ST400,
                "La descripción no es válida"
            );
        }
    }
}
?>
