<?php

class Vehiculos
{
    public function init()
    {}

    public static function get($request)
    {
        UserAction::authenticator();
        $pdo = Connection::getInstance()->getConnection();
        $sql = 'SELECT v.id, v.placa, v.marca, v.modelo, v.anio, v.person_id,
                       CONCAT_WS(CHAR(32), p.name, p.lastName) AS propietario
                FROM vehiculos v
                INNER JOIN person p ON p.id = v.person_id
                WHERE v.dateDelete IS NULL';

        if (isset($request[0]) && $request[0] !== '') {
            $id = self::parseId($request[0]);
            $statement = $pdo->prepare($sql . ' AND v.id = ?');
            $statement->execute(array($id));
        } else {
            $statement = $pdo->query($sql . ' ORDER BY v.id DESC');
        }

        $vehiculos = $statement->fetchAll(PDO::FETCH_ASSOC);
        if (isset($id) && count($vehiculos) === 0) {
            throw new ExcepcionAPI(NOT_FOUND, ST404, error_notExist);
        }

        return new ContentBody(OK, ST200, $vehiculos);
    }

    public static function post($request)
    {
        UserAction::authenticator();
        if (isset($request[0]) && $request[0] !== '') {
            throw new ExcepcionAPI(BAD_REQUEST, ST400, 'Usa la ruta /vehiculos/ para registrar un vehículo.');
        }

        $datos = self::validarDatos(JSONUtil::decodeJSON());
        $pdo = Connection::getInstance()->getConnection();
        self::validarPropietario($pdo, $datos['person_id']);

        try {
            $statement = $pdo->prepare(
                'INSERT INTO vehiculos (placa, marca, modelo, anio, person_id)
                 VALUES (?, ?, ?, ?, ?)'
            );
            $statement->execute(array(
                $datos['placa'],
                $datos['marca'],
                $datos['modelo'],
                $datos['anio'],
                $datos['person_id']
            ));
        } catch (PDOException $exception) {
            self::convertirErrorDeUnicidad($exception);
            throw $exception;
        }

        return new ContentBody(CREATE, ST201, array('id' => $pdo->lastInsertId()));
    }

    public static function put($request)
    {
        UserAction::authenticator();
        $id = self::idDeRuta($request);
        $datos = self::validarDatos(JSONUtil::decodeJSON());
        $pdo = Connection::getInstance()->getConnection();
        self::validarPropietario($pdo, $datos['person_id']);
        self::asegurarExistencia($pdo, $id);

        try {
            $statement = $pdo->prepare(
                'UPDATE vehiculos
                 SET placa = ?, marca = ?, modelo = ?, anio = ?, person_id = ?
                 WHERE id = ? AND dateDelete IS NULL'
            );
            $statement->execute(array(
                $datos['placa'],
                $datos['marca'],
                $datos['modelo'],
                $datos['anio'],
                $datos['person_id'],
                $id
            ));
        } catch (PDOException $exception) {
            self::convertirErrorDeUnicidad($exception);
            throw $exception;
        }

        return new ContentBody(OK, ST200, sucessful);
    }

    public static function delete($request)
    {
        UserAction::authenticator();
        $id = self::idDeRuta($request);
        $pdo = Connection::getInstance()->getConnection();
        $statement = $pdo->prepare(
            'UPDATE vehiculos SET dateDelete = NOW() WHERE id = ? AND dateDelete IS NULL'
        );
        $statement->execute(array($id));

        if ($statement->rowCount() === 0) {
            throw new ExcepcionAPI(NOT_FOUND, ST404, error_notExist);
        }

        return new ContentBody(OK, ST200, sucessful);
    }

    private static function validarDatos($datos)
    {
        if (!is_object($datos)) {
            throw new ExcepcionAPI(BAD_REQUEST, ST400, 'El cuerpo de la solicitud debe ser un objeto JSON.');
        }

        $placa = self::textoRequerido($datos, 'placa', 20);
        $marca = self::textoRequerido($datos, 'marca', 60);
        $modelo = self::textoRequerido($datos, 'modelo', 60);
        $anio = isset($datos->anio) && (is_int($datos->anio) || is_string($datos->anio)) &&
            ctype_digit((string) $datos->anio) ? (int) $datos->anio : 0;
        $personId = self::idRequerido(isset($datos->person_id) ? $datos->person_id : null);

        if ($anio < 1886 || $anio > ((int) date('Y') + 1)) {
            throw new ExcepcionAPI(BAD_REQUEST, ST400, 'El año del vehículo no es válido.');
        }

        return array(
            'placa' => strtoupper($placa),
            'marca' => $marca,
            'modelo' => $modelo,
            'anio' => $anio,
            'person_id' => $personId
        );
    }

    private static function textoRequerido($datos, $campo, $longitudMaxima)
    {
        if (!isset($datos->$campo) || !is_string($datos->$campo)) {
            throw new ExcepcionAPI(BAD_REQUEST, ST400, 'El campo ' . $campo . ' es obligatorio.');
        }

        $valor = trim($datos->$campo);
        if ($valor === '' || strlen($valor) > $longitudMaxima) {
            throw new ExcepcionAPI(
                BAD_REQUEST,
                ST400,
                'El campo ' . $campo . ' debe tener entre 1 y ' . $longitudMaxima . ' caracteres.'
            );
        }

        return $valor;
    }

    private static function idRequerido($valor)
    {
        if (
            (!is_int($valor) && !is_string($valor)) ||
            !ctype_digit((string) $valor) ||
            (int) $valor < 1
        ) {
            throw new ExcepcionAPI(BAD_REQUEST, ST400, 'Selecciona un propietario válido.');
        }

        return (int) $valor;
    }

    private static function validarPropietario(PDO $pdo, $personId)
    {
        $statement = $pdo->prepare(
            'SELECT COUNT(*) FROM person WHERE id = ? AND dateDelete IS NULL'
        );
        $statement->execute(array($personId));
        if ((int) $statement->fetchColumn() === 0) {
            throw new ExcepcionAPI(BAD_REQUEST, ST400, 'El cliente seleccionado no existe o está inactivo.');
        }
    }

    private static function idDeRuta($request)
    {
        if (!isset($request[0]) || $request[0] === '') {
            throw new ExcepcionAPI(BAD_REQUEST, ST400, 'Se requiere el identificador del vehículo.');
        }

        return self::parseId($request[0]);
    }

    private static function parseId($valor)
    {
        if (!ctype_digit((string) $valor) || (int) $valor < 1) {
            throw new ExcepcionAPI(BAD_REQUEST, ST400, 'El identificador del vehículo no es válido.');
        }

        return (int) $valor;
    }

    private static function asegurarExistencia(PDO $pdo, $id)
    {
        $statement = $pdo->prepare(
            'SELECT COUNT(*) FROM vehiculos WHERE id = ? AND dateDelete IS NULL'
        );
        $statement->execute(array($id));
        if ((int) $statement->fetchColumn() === 0) {
            throw new ExcepcionAPI(NOT_FOUND, ST404, error_notExist);
        }
    }

    private static function convertirErrorDeUnicidad(PDOException $exception)
    {
        if (
            (string) $exception->getCode() === '23000' &&
            isset($exception->errorInfo[1]) &&
            (int) $exception->errorInfo[1] === 1062
        ) {
            throw new ExcepcionAPI('CONFLICT', 409, 'Ya existe un vehículo registrado con esa placa.');
        }
    }
}
