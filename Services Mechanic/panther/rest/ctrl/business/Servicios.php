<?php

/**
 * Gestiona el recurso REST services (CRUD de servicios, requerimientos 17 al 20).
 * Cada servicio pertenece a un cliente y a uno de sus autos.
 */
class Servicios extends Request
{
    const NAME_TABLE = 'servicios';

    public function init()
    {
        parent::$nameTable = self::NAME_TABLE;
        parent::$queryInsert = INSERT_SERVICE;
        parent::$queryUpdate = UPDATE_SERVICE;
    }

    /**
     * Req. 18: lista servicios o busca por nombre del cliente o placa (?q=).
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

        if (mb_strlen($criterion, 'UTF-8') > 80) {
            throw new ExcepcionAPI(BAD_REQUEST, ST400, 'El criterio de busqueda permite maximo 80 caracteres.');
        }

        try {
            $pdo = Connection::getInstance()->getConnection();

            if ($criterion === '') {
                $statement = $pdo->prepare(SELECT_SERVICES);
            } else {
                $statement = $pdo->prepare(SEARCH_SERVICES);
                $statement->bindValue(1, $criterion, PDO::PARAM_STR);
                $statement->bindValue(2, strtoupper($criterion), PDO::PARAM_STR);
            }

            $statement->execute();
            $rows = $statement->fetchAll(PDO::FETCH_ASSOC);
            $services = array();

            foreach ($rows as $row) {
                $services[] = Servicio::fromRow($row);
            }

            if (count($services) === 0) {
                $message = $criterion === ''
                    ? 'No hay servicios registrados.'
                    : 'No se encontraron servicios para el criterio indicado.';
            } else {
                $message = 'Consulta de servicios realizada exitosamente.';
            }

            return new ContentBody(OK, ST200, array(
                'message' => $message,
                'servicios' => $services
            ));
        } catch (PDOException $exception) {
            $this->throwDatabaseException($exception, 'No fue posible consultar los servicios.');
        }
    }

    /**
     * Req. 17: registra un servicio con estado Activo y fecha automatica.
     */
    public function post($request)
    {
        UserAction::authenticator();
        $this->assertNoPathSegments($request);

        $payload = $this->decodePayload();

        if (property_exists($payload, 'idServicio')) {
            throw new ExcepcionAPI(BAD_REQUEST, ST400, 'idServicio es generado automaticamente y no debe enviarse.');
        }

        $data = $this->validateService($payload);
        $pdo = Connection::getInstance()->getConnection();

        try {
            $pdo->beginTransaction();

            $this->assertClientAndVehicle($pdo, $data['idCliente'], $data['idVehiculo']);

            $statement = $pdo->prepare(INSERT_SERVICE);
            $this->insertParameter((object) $data, $statement);
            $statement->execute();

            $id = (int) $pdo->lastInsertId();

            if ($id < 1 || $id > 9999) {
                throw new ExcepcionAPI(CONFLICT, ST409, 'No hay identificadores de servicio disponibles entre 0001 y 9999.');
            }

            $pdo->commit();

            return new ContentBody(CREATE, ST201, array(
                'message' => 'Servicio registrado exitosamente.',
                'idServicio' => $this->publicIdentifier($id),
                'estadoServicio' => 'Activo'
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
            $this->throwDatabaseException($exception, 'No fue posible registrar el servicio.');
        }
    }

    /**
     * Req. 19: actualiza el cliente y el auto del servicio (services/0001).
     */
    public function put($request)
    {
        UserAction::authenticator();
        $id = $this->identifierFromRequest($request);
        $publicId = $this->publicIdentifier($id);
        $payload = $this->decodePayload();

        if (property_exists($payload, 'idServicio') && $payload->idServicio !== $publicId) {
            throw new ExcepcionAPI(BAD_REQUEST, ST400, 'El identificador del servicio no puede modificarse.');
        }

        $data = $this->validateService($payload);
        $pdo = Connection::getInstance()->getConnection();

        try {
            $pdo->beginTransaction();

            $service = $this->findService($pdo, $id);

            if ($service === false) {
                throw new ExcepcionAPI(NOT_FOUND, ST404, 'El servicio indicado no existe.');
            }

            if ($service['estadoServicio'] === 'Finalizado') {
                throw new ExcepcionAPI(CONFLICT, ST409, 'No se puede modificar un servicio finalizado.');
            }

            $this->assertClientAndVehicle($pdo, $data['idCliente'], $data['idVehiculo']);

            $statement = $pdo->prepare(UPDATE_SERVICE);
            $this->updateParameter((object) $data, $statement, $id);
            $statement->execute();
            $pdo->commit();

            return new ContentBody(OK, ST200, array(
                'message' => 'Servicio actualizado exitosamente.',
                'idServicio' => $publicId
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
            $this->throwDatabaseException($exception, 'No fue posible actualizar el servicio.');
        }
    }

    /**
     * Req. 20: elimina el servicio si no tiene empleado, horas, repuestos ni valores calculados.
     */
    public function delete($request)
    {
        UserAction::authenticator();
        $id = $this->identifierFromRequest($request);
        $publicId = $this->publicIdentifier($id);
        $payload = $this->decodePayload();

        if (!property_exists($payload, 'confirmacion') || $payload->confirmacion !== true) {
            throw new ExcepcionAPI(BAD_REQUEST, ST400, 'Se requiere confirmacion explicita para eliminar el servicio.');
        }

        try {
            $pdo = Connection::getInstance()->getConnection();

            $statement = $pdo->prepare(SELECT_SERVICE_DEPENDENCIES);
            $statement->bindValue(1, $id, PDO::PARAM_INT);
            $statement->execute();
            $dependencies = $statement->fetch(PDO::FETCH_ASSOC);

            if ($dependencies === false) {
                throw new ExcepcionAPI(NOT_FOUND, ST404, 'El servicio indicado no existe.');
            }

            if ($dependencies['id_empleado'] !== null) {
                throw new ExcepcionAPI(CONFLICT, ST409, 'No se puede eliminar: el servicio tiene un empleado asignado.');
            }

            if ((int) $dependencies['repuestos'] > 0) {
                throw new ExcepcionAPI(CONFLICT, ST409, 'No se puede eliminar: el servicio tiene repuestos utilizados.');
            }

            if ($dependencies['horas_empleadas'] !== null) {
                throw new ExcepcionAPI(CONFLICT, ST409, 'No se puede eliminar: el servicio tiene horas trabajadas.');
            }

            if ($dependencies['valor_servicio'] !== null) {
                throw new ExcepcionAPI(CONFLICT, ST409, 'No se puede eliminar: el servicio ya tiene valores calculados para facturar.');
            }

            $statement = $pdo->prepare(DELETE_SERVICE);
            $statement->bindValue(1, $id, PDO::PARAM_INT);
            $statement->execute();

            return new ContentBody(OK, ST200, array(
                'message' => 'Servicio eliminado exitosamente.',
                'idServicio' => $publicId,
                'eliminado' => true
            ));
        } catch (ExcepcionAPI $exception) {
            throw $exception;
        } catch (PDOException $exception) {
            $this->throwDatabaseException($exception, 'No fue posible eliminar el servicio.');
        }
    }

    /**
     * Enlaza los campos en el orden de INSERT_SERVICE.
     */
    public function insertParameter($object, $statement)
    {
        $statement->bindValue(1, (int) $object->idCliente, PDO::PARAM_INT);
        $statement->bindValue(2, (int) $object->idVehiculo, PDO::PARAM_INT);
    }

    /**
     * Enlaza los campos en el orden de UPDATE_SERVICE.
     */
    public function updateParameter($object, $statement, $id)
    {
        $this->insertParameter($object, $statement);
        $statement->bindValue(3, $id, PDO::PARAM_INT);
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
     * Valida que lleguen el cliente y el auto con ID de cuatro digitos.
     */
    private function validateService($payload)
    {
        $data = array();

        foreach (array('idCliente' => 'el cliente', 'idVehiculo' => 'el auto') as $field => $label) {
            if (!property_exists($payload, $field) || !is_string($payload->$field)) {
                throw new ExcepcionAPI(BAD_REQUEST, ST400, 'Debe seleccionar ' . $label . '.');
            }

            $value = $this->trimUnicode($payload->$field);

            if (!preg_match('/^(?!0000)[0-9]{4}$/D', $value)) {
                throw new ExcepcionAPI(BAD_REQUEST, ST400, $field . ' debe tener cuatro digitos.');
            }

            $data[$field] = $value;
        }

        return $data;
    }

    /**
     * El cliente debe existir y el auto debe existir y pertenecer a ese cliente.
     */
    private function assertClientAndVehicle($pdo, $idCliente, $idVehiculo)
    {
        $statement = $pdo->prepare(COUNT_CLIENT_FOR_SERVICE);
        $statement->bindValue(1, (int) $idCliente, PDO::PARAM_INT);
        $statement->execute();

        if ((int) $statement->fetchColumn() === 0) {
            throw new ExcepcionAPI(NOT_FOUND, ST404, 'El cliente seleccionado no existe.');
        }

        $statement = $pdo->prepare(SELECT_VEHICLE_OWNER_FOR_SERVICE);
        $statement->bindValue(1, (int) $idVehiculo, PDO::PARAM_INT);
        $statement->execute();
        $owner = $statement->fetchColumn();

        if ($owner === false) {
            throw new ExcepcionAPI(NOT_FOUND, ST404, 'El auto seleccionado no existe.');
        }

        if ((int) $owner !== (int) $idCliente) {
            throw new ExcepcionAPI(CONFLICT, ST409, 'El auto seleccionado no pertenece al cliente.');
        }
    }

    private function findService($pdo, $id)
    {
        $statement = $pdo->prepare(SELECT_SERVICE_BY_ID);
        $statement->bindValue(1, $id, PDO::PARAM_INT);
        $statement->execute();

        return $statement->fetch(PDO::FETCH_ASSOC);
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
            throw new ExcepcionAPI(BAD_REQUEST, ST400, 'Se requiere un idServicio valido de cuatro digitos en la URL.');
        }

        return (int) $segments[0];
    }

    private function publicIdentifier($id)
    {
        return str_pad((string) $id, 4, '0', STR_PAD_LEFT);
    }

    private function throwDatabaseException($exception, $message)
    {
        $driverCode = isset($exception->errorInfo[1])
            ? (int) $exception->errorInfo[1]
            : 0;

        error_log('[Panther][services] ' . $exception->getMessage());

        if ($driverCode === 1451) {
            throw new ExcepcionAPI(CONFLICT, ST409, 'No se puede eliminar: el servicio tiene informacion asociada.');
        }

        if ($driverCode === 1452) {
            throw new ExcepcionAPI(NOT_FOUND, ST404, 'El cliente o el auto seleccionado no existe.');
        }

        if ($driverCode === 3819 || $driverCode === 4025) {
            throw new ExcepcionAPI(CONFLICT, ST409, 'Los datos no cumplen las restricciones de la tabla servicios.');
        }

        throw new ExcepcionAPI(INTERNAL_SERVER_ERROR, ST500, $message);
    }
}
