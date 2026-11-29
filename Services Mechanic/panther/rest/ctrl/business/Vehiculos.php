<?php

/**
 * Gestiona el recurso REST vehicles (CRUD de vehiculos).
 * Cada vehiculo pertenece a un cliente existente.
 */
class Vehiculos extends Request
{
    const NAME_TABLE = 'vehiculos';

    public function init()
    {
        parent::$nameTable = self::NAME_TABLE;
        parent::$queryInsert = INSERT_VEHICLE;
        parent::$queryUpdate = UPDATE_VEHICLE;
    }

    /**
     * Lista vehiculos o busca por placa, marca, linea, color, modelo o propietario (?q=).
     */
    public function get($request)
    {
        UserAction::authenticator();
        $this->assertNoPathSegments($request);

        $criterion = isset($_GET['q']) ? $_GET['q'] : '';

        if (!is_string($criterion)) {
            throw new ExcepcionAPI(BAD_REQUEST, ST400, 'El criterio de busqueda debe ser texto.');
        }

        $criterion = $this->trimUnicode($criterion);

        if (mb_strlen($criterion, 'UTF-8') > 40) {
            throw new ExcepcionAPI(BAD_REQUEST, ST400, 'El criterio de busqueda permite maximo 40 caracteres.');
        }

        try {
            $pdo = Connection::getInstance()->getConnection();

            if ($criterion === '') {
                $statement = $pdo->prepare(SELECT_VEHICLES);
            } else {
                $statement = $pdo->prepare(SEARCH_VEHICLES);
                for ($i = 1; $i <= 6; $i++) {
                    $statement->bindValue($i, $criterion, PDO::PARAM_STR);
                }
            }

            $statement->execute();
            $rows = $statement->fetchAll(PDO::FETCH_ASSOC);
            $vehicles = array();

            foreach ($rows as $row) {
                $vehicles[] = Vehiculo::fromRow($row);
            }

            if (count($vehicles) === 0) {
                $message = $criterion === ''
                    ? 'No hay vehiculos registrados.'
                    : 'No se encontraron vehiculos para el criterio indicado.';
            } else {
                $message = 'Consulta de vehiculos realizada exitosamente.';
            }

            return new ContentBody(OK, ST200, array(
                'message' => $message,
                'vehiculos' => $vehicles
            ));
        } catch (PDOException $exception) {
            $this->throwDatabaseException($exception, 'No fue posible consultar los vehiculos.');
        }
    }

    /**
     * Registra un vehiculo y devuelve su identificador de cuatro digitos.
     */
    public function post($request)
    {
        UserAction::authenticator();
        $this->assertNoPathSegments($request);

        $payload = $this->decodePayload();

        if (property_exists($payload, 'idVehiculo')) {
            throw new ExcepcionAPI(BAD_REQUEST, ST400, 'idVehiculo es generado automaticamente y no debe enviarse.');
        }

        $vehicle = $this->validateVehicle($payload);
        $pdo = Connection::getInstance()->getConnection();

        try {
            $pdo->beginTransaction();

            if (!$this->clientExists($pdo, $vehicle->idCliente)) {
                throw new ExcepcionAPI(NOT_FOUND, ST404, 'El propietario indicado no existe.');
            }

            if ($this->placaExists($pdo, $vehicle->placa)) {
                throw new ExcepcionAPI(CONFLICT, ST409, 'Ya existe un vehiculo con la placa indicada.');
            }

            $statement = $pdo->prepare(INSERT_VEHICLE);
            $this->insertParameter($vehicle, $statement);
            $statement->execute();

            $id = (int) $pdo->lastInsertId();

            if ($id < 1 || $id > 9999) {
                throw new ExcepcionAPI(CONFLICT, ST409, 'No hay identificadores de vehiculo disponibles entre 0001 y 9999.');
            }

            $pdo->commit();

            return new ContentBody(CREATE, ST201, array(
                'message' => 'Vehiculo registrado exitosamente.',
                'idVehiculo' => $this->publicIdentifier($id)
            ));
        } catch (ExcepcionAPI $exception) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $exception;
        } catch (PDOException $exception) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            $this->throwDatabaseException($exception, 'No fue posible registrar el vehiculo.');
        }
    }

    /**
     * Actualiza los datos del vehiculo indicado en la URL (vehicles/0001).
     */
    public function put($request)
    {
        UserAction::authenticator();
        $id = $this->identifierFromRequest($request);
        $publicId = $this->publicIdentifier($id);
        $payload = $this->decodePayload();

        if (property_exists($payload, 'idVehiculo') && $payload->idVehiculo !== $publicId) {
            throw new ExcepcionAPI(BAD_REQUEST, ST400, 'El identificador del vehiculo no puede modificarse.');
        }

        $vehicle = $this->validateVehicle($payload);
        $pdo = Connection::getInstance()->getConnection();

        try {
            $pdo->beginTransaction();

            if (!$this->vehicleExists($pdo, $id)) {
                throw new ExcepcionAPI(NOT_FOUND, ST404, 'El vehiculo indicado no existe.');
            }

            if (!$this->clientExists($pdo, $vehicle->idCliente)) {
                throw new ExcepcionAPI(NOT_FOUND, ST404, 'El propietario indicado no existe.');
            }

            if ($this->placaExists($pdo, $vehicle->placa, $id)) {
                throw new ExcepcionAPI(CONFLICT, ST409, 'La placa pertenece a otro vehiculo.');
            }

            $statement = $pdo->prepare(UPDATE_VEHICLE);
            $this->updateParameter($vehicle, $statement, $id);
            $statement->execute();
            $pdo->commit();

            return new ContentBody(OK, ST200, array(
                'message' => 'Vehiculo actualizado exitosamente.',
                'idVehiculo' => $publicId
            ));
        } catch (ExcepcionAPI $exception) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $exception;
        } catch (PDOException $exception) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            $this->throwDatabaseException($exception, 'No fue posible actualizar el vehiculo.');
        }
    }

    /**
     * Elimina el vehiculo indicado. Exige {"confirmacion": true} en el cuerpo.
     */
    public function delete($request)
    {
        UserAction::authenticator();
        $id = $this->identifierFromRequest($request);
        $payload = $this->decodePayload();

        if (!property_exists($payload, 'confirmacion') || $payload->confirmacion !== true) {
            throw new ExcepcionAPI(BAD_REQUEST, ST400, 'Se requiere confirmacion explicita para eliminar el vehiculo.');
        }

        try {
            $pdo = Connection::getInstance()->getConnection();

            if (!$this->vehicleExists($pdo, $id)) {
                throw new ExcepcionAPI(NOT_FOUND, ST404, 'El vehiculo indicado no existe.');
            }

            $statement = $pdo->prepare(DELETE_VEHICLE);
            $statement->bindValue(1, $id, PDO::PARAM_INT);
            $statement->execute();

            return new ContentBody(OK, ST200, array(
                'message' => 'Vehiculo eliminado exitosamente.',
                'idVehiculo' => $this->publicIdentifier($id)
            ));
        } catch (ExcepcionAPI $exception) {
            throw $exception;
        } catch (PDOException $exception) {
            $this->throwDatabaseException($exception, 'No fue posible eliminar el vehiculo.');
        }
    }

    /**
     * Enlaza los campos en el orden de INSERT_VEHICLE.
     */
    public function insertParameter($object, $statement)
    {
        $statement->bindValue(1, $object->placa, PDO::PARAM_STR);
        $statement->bindValue(2, $object->marca, PDO::PARAM_STR);
        $statement->bindValue(3, $object->linea, PDO::PARAM_STR);
        $statement->bindValue(4, $object->modelo, PDO::PARAM_INT);
        $statement->bindValue(5, $object->color, PDO::PARAM_STR);
        $statement->bindValue(6, (int) $object->idCliente, PDO::PARAM_INT);
    }

    /**
     * Enlaza los campos en el orden de UPDATE_VEHICLE.
     */
    public function updateParameter($object, $statement, $id)
    {
        $this->insertParameter($object, $statement);
        $statement->bindValue(7, $id, PDO::PARAM_INT);
    }

    private function decodePayload()
    {
        $payload = JSONUtil::decodeJSON();

        if (!is_object($payload)) {
            throw new ExcepcionAPI(BAD_REQUEST, ST400, 'Se requiere un cuerpo JSON valido.');
        }

        return $payload;
    }

    /**
     * Valida los datos del vehiculo con las mismas reglas del formulario.
     */
    private function validateVehicle($payload)
    {
        $fields = array('placa', 'marca', 'linea', 'color', 'idCliente');
        $values = array();

        foreach ($fields as $field) {
            if (!property_exists($payload, $field) || !is_string($payload->$field)) {
                throw new ExcepcionAPI(BAD_REQUEST, ST400, $field . ' es obligatorio y debe enviarse como texto.');
            }

            $values[$field] = $this->trimUnicode($payload->$field);

            if ($values[$field] === '') {
                throw new ExcepcionAPI(BAD_REQUEST, ST400, $field . ' no puede estar vacio.');
            }
        }

        $values['placa'] = strtoupper($values['placa']);

        if (!preg_match('/^[A-Z]{3}[0-9]{3}$/D', $values['placa'])) {
            throw new ExcepcionAPI(BAD_REQUEST, ST400, 'La placa debe tener 3 letras y 3 numeros. Ejemplo: ABC123.');
        }

        $this->validateText('marca', $values['marca'], 30);
        $this->validateText('color', $values['color'], 20);

        if (mb_strlen($values['linea'], 'UTF-8') > 30) {
            throw new ExcepcionAPI(BAD_REQUEST, ST400, 'linea permite maximo 30 caracteres.');
        }

        if (!preg_match('/^[\p{L}0-9 .-]+$/u', $values['linea'])) {
            throw new ExcepcionAPI(BAD_REQUEST, ST400, 'linea solo permite letras, numeros, espacios, puntos y guiones.');
        }

        if (!property_exists($payload, 'modelo') || !is_int($payload->modelo)) {
            throw new ExcepcionAPI(BAD_REQUEST, ST400, 'modelo es obligatorio y debe ser un numero entero.');
        }

        $maxYear = (int) date('Y') + 1;

        if ($payload->modelo < 1950 || $payload->modelo > $maxYear) {
            throw new ExcepcionAPI(BAD_REQUEST, ST400, 'El modelo debe ser un año entre 1950 y ' . $maxYear . '.');
        }

        if (!preg_match('/^(?!0000)[0-9]{4}$/D', $values['idCliente'])) {
            throw new ExcepcionAPI(BAD_REQUEST, ST400, 'idCliente debe tener cuatro digitos.');
        }

        return new Vehiculo(
            null,
            $values['placa'],
            $values['marca'],
            $values['linea'],
            $payload->modelo,
            $values['color'],
            $values['idCliente']
        );
    }

    private function validateText($field, $value, $max)
    {
        if (mb_strlen($value, 'UTF-8') > $max) {
            throw new ExcepcionAPI(BAD_REQUEST, ST400, $field . ' permite maximo ' . $max . ' caracteres.');
        }

        if (!preg_match('/^[\p{L} -]+$/u', $value)) {
            throw new ExcepcionAPI(BAD_REQUEST, ST400, $field . ' solo debe contener letras.');
        }
    }

    private function trimUnicode($value)
    {
        return preg_replace('/^\s+|\s+$/u', '', $value);
    }

    private function assertNoPathSegments($request)
    {
        foreach ($request as $segment) {
            if ($segment !== '') {
                throw new ExcepcionAPI(BAD_REQUEST, ST400, 'La URL contiene segmentos no permitidos para esta operacion.');
            }
        }
    }

    private function identifierFromRequest($request)
    {
        $segments = array();

        foreach ($request as $segment) {
            if ($segment !== '') {
                $segments[] = $segment;
            }
        }

        if (count($segments) !== 1 || !preg_match('/^(?!0000)[0-9]{4}$/D', $segments[0])) {
            throw new ExcepcionAPI(BAD_REQUEST, ST400, 'Se requiere un idVehiculo valido de cuatro digitos en la URL.');
        }

        return (int) $segments[0];
    }

    private function publicIdentifier($id)
    {
        return str_pad((string) $id, 4, '0', STR_PAD_LEFT);
    }

    private function vehicleExists($pdo, $id)
    {
        $statement = $pdo->prepare(SELECT_VEHICLE_BY_ID);
        $statement->bindValue(1, $id, PDO::PARAM_INT);
        $statement->execute();

        return $statement->fetch(PDO::FETCH_ASSOC) !== false;
    }

    private function clientExists($pdo, $idCliente)
    {
        $statement = $pdo->prepare(COUNT_CLIENT_FOR_VEHICLE);
        $statement->bindValue(1, (int) $idCliente, PDO::PARAM_INT);
        $statement->execute();

        return (int) $statement->fetchColumn() > 0;
    }

    private function placaExists($pdo, $placa, $excludedId = null)
    {
        if ($excludedId === null) {
            $statement = $pdo->prepare(COUNT_VEHICLE_BY_PLACA);
            $statement->bindValue(1, $placa, PDO::PARAM_STR);
        } else {
            $statement = $pdo->prepare(COUNT_OTHER_VEHICLE_BY_PLACA);
            $statement->bindValue(1, $placa, PDO::PARAM_STR);
            $statement->bindValue(2, $excludedId, PDO::PARAM_INT);
        }

        $statement->execute();

        return (int) $statement->fetchColumn() > 0;
    }

    private function throwDatabaseException($exception, $message)
    {
        $driverCode = isset($exception->errorInfo[1])
            ? (int) $exception->errorInfo[1]
            : 0;

        error_log('[Panther][vehicles] ' . $exception->getMessage());

        if ($driverCode === 1062) {
            throw new ExcepcionAPI(CONFLICT, ST409, 'Ya existe un vehiculo con la placa indicada.');
        }
        if ($driverCode === 1451) {
            throw new ExcepcionAPI(CONFLICT, ST409, 'No se puede eliminar: el auto tiene servicios asociados.');
        }
        if ($driverCode === 1452) {
            throw new ExcepcionAPI(NOT_FOUND, ST404, 'El propietario indicado no existe.');
        }

        if ($driverCode === 3819 || $driverCode === 4025) {
            throw new ExcepcionAPI(CONFLICT, ST409, 'Los datos no cumplen las restricciones de la tabla vehiculos.');
        }

        throw new ExcepcionAPI(INTERNAL_SERVER_ERROR, ST500, $message);
    }
} 
