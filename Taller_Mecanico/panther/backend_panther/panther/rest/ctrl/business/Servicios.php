
<?php

class Servicios
{
    public function init()
    {
        // No requiere inicialización.
    }

    // GET: consultar los servicios activos.
    // Es público para que los clientes puedan verlos.
    public static function get($request)
    {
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

    // POST: registrar una solicitud de servicio.
    // Es público: el cliente no necesita autenticarse.
    public static function post($request)
    {
        $datos = JSONUtil::decodeJSON();

        self::validarSolicitud($datos);

        $pdo = Connection::getInstance()->getConnection();

        try {
            $pdo->beginTransaction();

            // Comprobar que el servicio existe y está activo.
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

            // Buscar si el cliente ya está registrado.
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
                // Reutilizar el registro existente.
                $idCliente = (int) $cliente['id'];
            } else {
                // Registrar un cliente nuevo.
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

            // Registrar la solicitud.
            $sql = "INSERT INTO solicitudes_servicio
                    (id_cliente, id_servicio, descripcion_cliente)
                    VALUES (?, ?, ?)";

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


