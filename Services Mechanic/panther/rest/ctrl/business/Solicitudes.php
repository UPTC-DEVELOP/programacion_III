<?php

/**
 * Gestiona el alta publica y la consulta administrativa de solicitudes.
 */
class Solicitudes
{
    const ESTADO_NUEVA = 'NUEVA';
    const ESTADO_EN_GESTION = 'EN_GESTION';
    const ESTADO_ATENDIDA = 'ATENDIDA';
    const ESTADO_DESCARTADA = 'DESCARTADA';

    /**
     * El recurso no usa la inicializacion mutable del CRUD generico.
     */
    public function init()
    {}

    /**
     * Lista solicitudes o consulta un detalle. Ambas operaciones son
     * exclusivamente administrativas.
     */
    public function get($request)
    {
        $this->sendNoStoreHeader();
        UserAction::authorizeAdministrator();
        $segments = $this->pathSegments($request);

        if (count($segments) === 0) {
            return $this->listRequests();
        }

        if (count($segments) === 1) {
            return $this->requestDetail($this->positiveIdentifier($segments[0]));
        }

        throw new ExcepcionAPI(NOT_FOUND, ST404, 'La ruta de solicitudes no existe.');
    }

    /**
     * Registra una solicitud publica. El estado y las fechas quedan bajo el
     * control de MariaDB; el cuerpo no puede enviarlos.
     */
    public function post($request)
    {
        $this->sendNoStoreHeader();
        $this->assertCollectionPath($request);
        $pdo = Connection::getInstance()->getConnection();
        $origenHash = LimitadorSolicitudes::obtenerOrigenHash();

        LimitadorSolicitudes::registrarIntento($pdo, $origenHash);

        $payload = JSONUtil::decodeStrictObject($this->creationSchema());
        $solicitud = $this->validateCreation($payload);
        $huellaContenido = LimitadorSolicitudes::calcularHuellaContenido($solicitud);

        try {
            $pdo->beginTransaction();

            $statement = $pdo->prepare(INSERT_SOLICITUD);
            $statement->bindValue(1, $solicitud->nombreContacto, PDO::PARAM_STR);
            $statement->bindValue(2, $solicitud->nombreTaller, PDO::PARAM_STR);
            $statement->bindValue(3, $solicitud->correo, PDO::PARAM_STR);
            $statement->bindValue(4, $solicitud->telefono, PDO::PARAM_STR);

            if ($solicitud->numeroEmpleados === null) {
                $statement->bindValue(5, null, PDO::PARAM_NULL);
            } else {
                $statement->bindValue(5, $solicitud->numeroEmpleados, PDO::PARAM_INT);
            }

            $statement->bindValue(6, $solicitud->planInteres, PDO::PARAM_STR);
            $statement->bindValue(7, $solicitud->mensaje, PDO::PARAM_STR);
            $statement->execute();
            $idSolicitud = (int) $pdo->lastInsertId();

            $reservada = LimitadorSolicitudes::reservarDeduplicacion(
                $pdo,
                $origenHash,
                $huellaContenido,
                $idSolicitud
            );

            if (!$reservada) {
                $pdo->rollBack();

                return new ContentBody(ACCEPTED, ST202, array(
                    'mensaje' => 'La solicitud fue recibida correctamente.'
                ));
            }

            $pdo->commit();

            return new ContentBody(CREATE, ST201, array(
                'mensaje' => 'La solicitud fue recibida correctamente.'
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

            $this->throwDatabaseException(
                $exception,
                'No fue posible registrar la solicitud.'
            );
        }
    }

    /**
     * Cambia exclusivamente el estado y registra al administrador autenticado.
     */
    public function put($request)
    {
        $this->sendNoStoreHeader();
        $administrator = UserAction::authorizeAdministrator();
        $idSolicitud = $this->identifierFromOnlySegment($request);
        $payload = JSONUtil::decodeStrictObject(array(
            'estado' => array(
                'type' => 'string',
                'required' => true,
                'nullable' => false
            )
        ));
        $newState = $this->validateState($payload->estado);
        $pdo = Connection::getInstance()->getConnection();

        try {
            $pdo->beginTransaction();

            $statement = $pdo->prepare(LOCK_SOLICITUD_STATE_BY_ID);
            $statement->bindValue(1, $idSolicitud, PDO::PARAM_INT);
            $statement->execute();
            $currentState = $statement->fetchColumn();

            if ($currentState === false) {
                throw new ExcepcionAPI(
                    NOT_FOUND,
                    ST404,
                    'La solicitud indicada no existe.'
                );
            }

            if ($currentState === $newState) {
                $pdo->commit();

                return new ContentBody(OK, ST200, array(
                    'idSolicitud' => $idSolicitud,
                    'estado' => $newState,
                    'mensaje' => 'La solicitud ya se encontraba en el estado indicado.'
                ));
            }

            if (!$this->transitionAllowed($currentState, $newState)) {
                throw new ExcepcionAPI(
                    CONFLICT,
                    ST409,
                    'La transicion de estado solicitada no esta permitida.'
                );
            }

            $statement = $pdo->prepare(UPDATE_SOLICITUD_STATE);
            $statement->bindValue(1, $newState, PDO::PARAM_STR);
            $statement->bindValue(2, $administrator->idUsuario, PDO::PARAM_INT);
            $statement->bindValue(3, $idSolicitud, PDO::PARAM_INT);
            $statement->execute();
            $pdo->commit();

            return new ContentBody(OK, ST200, array(
                'idSolicitud' => $idSolicitud,
                'estado' => $newState,
                'mensaje' => 'Estado de la solicitud actualizado exitosamente.'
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

            $this->throwDatabaseException(
                $exception,
                'No fue posible actualizar la solicitud.'
            );
        }
    }

    /**
     * No se permite eliminar solicitudes ni su auditoria.
     */
    public function delete($request)
    {
        if (!headers_sent()) {
            header('Allow: GET, POST, PUT');
        }

        throw new ExcepcionAPI(
            METHOD_NOT_ALLOWED,
            ST405,
            'El recurso solicitudes no permite DELETE.'
        );
    }

    private function listRequests()
    {
        $filters = $this->listFilters();
        $where = count($filters['conditions']) > 0
            ? ' WHERE ' . implode(' AND ', $filters['conditions'])
            : '';
        $pdo = Connection::getInstance()->getConnection();

        try {
            $statement = $pdo->prepare(COUNT_SOLICITUDES_BASE . $where);
            $this->bindListValues($statement, $filters['values']);
            $statement->execute();
            $total = (int) $statement->fetchColumn();

            $query = SELECT_SOLICITUDES_BASE . $where
                . ' ORDER BY s.fecha_creacion DESC, s.id_solicitud DESC LIMIT ? OFFSET ?';
            $statement = $pdo->prepare($query);
            $position = $this->bindListValues($statement, $filters['values']);
            $statement->bindValue($position, $filters['limit'], PDO::PARAM_INT);
            $statement->bindValue($position + 1, $filters['offset'], PDO::PARAM_INT);
            $statement->execute();
            $requests = array();

            foreach ($statement->fetchAll(PDO::FETCH_ASSOC) as $row) {
                $requests[] = SolicitudInformacion::fromRow($row)->toSummary();
            }

            return new ContentBody(OK, ST200, array(
                'mensaje' => count($requests) > 0
                    ? 'Consulta de solicitudes realizada exitosamente.'
                    : 'No se encontraron solicitudes para los criterios indicados.',
                'solicitudes' => $requests,
                'paginacion' => array(
                    'pagina' => $filters['page'],
                    'limite' => $filters['limit'],
                    'total' => $total,
                    'totalPaginas' => $total === 0
                        ? 0
                        : (int) ceil($total / $filters['limit'])
                )
            ));
        } catch (PDOException $exception) {
            $this->throwDatabaseException(
                $exception,
                'No fue posible consultar las solicitudes.'
            );
        }
    }

    private function requestDetail($idSolicitud)
    {
        try {
            $statement = Connection::getInstance()
                ->getConnection()
                ->prepare(SELECT_SOLICITUD_BY_ID);
            $statement->bindValue(1, $idSolicitud, PDO::PARAM_INT);
            $statement->execute();
            $row = $statement->fetch(PDO::FETCH_ASSOC);

            if ($row === false) {
                throw new ExcepcionAPI(
                    NOT_FOUND,
                    ST404,
                    'La solicitud indicada no existe.'
                );
            }

            return new ContentBody(
                OK,
                ST200,
                SolicitudInformacion::fromRow($row)->toDetail()
            );
        } catch (ExcepcionAPI $exception) {
            throw $exception;
        } catch (PDOException $exception) {
            $this->throwDatabaseException(
                $exception,
                'No fue posible consultar la solicitud.'
            );
        }
    }

    private function listFilters()
    {
        $criterion = $this->queryString('q', '', 80);
        $state = $this->queryString('estado', '', 20);
        $plan = $this->queryString('planInteres', '', 20);
        $page = $this->positiveQueryInteger('pagina', 1, 2147483647);
        $limit = $this->positiveQueryInteger('limite', 20, 100);
        $conditions = array();
        $values = array();

        if ($criterion !== '') {
            $conditions[] = '(LOCATE(?, CAST(s.id_solicitud AS CHAR)) > 0'
                . ' OR LOCATE(?, s.nombre_contacto) > 0'
                . ' OR LOCATE(?, s.nombre_taller) > 0'
                . ' OR LOCATE(?, s.correo) > 0'
                . ' OR LOCATE(?, s.telefono) > 0)';

            for ($i = 0; $i < 5; $i++) {
                $values[] = $criterion;
            }
        }

        if ($state !== '') {
            $this->validateState($state);
            $conditions[] = 's.estado = ?';
            $values[] = $state;
        }

        if ($plan !== '') {
            $this->validatePlan($plan);
            $conditions[] = 's.plan_interes = ?';
            $values[] = $plan;
        }

        return array(
            'conditions' => $conditions,
            'values' => $values,
            'page' => $page,
            'limit' => $limit,
            'offset' => ($page - 1) * $limit
        );
    }

    private function bindListValues($statement, $values)
    {
        $position = 1;

        foreach ($values as $value) {
            $statement->bindValue($position, $value, PDO::PARAM_STR);
            $position++;
        }

        return $position;
    }

    private function creationSchema()
    {
        return array(
            'nombreContacto' => array('type' => 'string', 'required' => true, 'nullable' => false),
            'nombreTaller' => array('type' => 'string', 'required' => true, 'nullable' => false),
            'correo' => array('type' => 'string', 'required' => true, 'nullable' => false),
            'telefono' => array('type' => 'string', 'required' => true, 'nullable' => false),
            'numeroEmpleados' => array('type' => 'integer', 'required' => false, 'nullable' => true),
            'planInteres' => array('type' => 'string', 'required' => true, 'nullable' => false),
            'mensaje' => array('type' => 'string', 'required' => true, 'nullable' => false)
        );
    }

    private function validateCreation($payload)
    {
        $request = new SolicitudInformacion();
        $request->nombreContacto = $this->cleanText(
            $payload->nombreContacto,
            'nombreContacto',
            3,
            80,
            false
        );
        $request->nombreTaller = $this->cleanText(
            $payload->nombreTaller,
            'nombreTaller',
            3,
            100,
            false
        );
        $request->correo = $this->trimUnicode($payload->correo);

        if (
            mb_strlen($request->correo, 'UTF-8') > 254
            || filter_var($request->correo, FILTER_VALIDATE_EMAIL) === false
        ) {
            throw new ExcepcionAPI(BAD_REQUEST, ST400, 'correo no es una direccion valida.');
        }

        $request->telefono = $this->trimUnicode($payload->telefono);
        $digits = preg_replace('/[^0-9]/', '', $request->telefono);

        if (
            !preg_match('/^[0-9+() -]{7,20}$/D', $request->telefono)
            || strlen($digits) < 7
            || strlen($digits) > 15
        ) {
            throw new ExcepcionAPI(BAD_REQUEST, ST400, 'telefono no tiene un formato valido.');
        }

        $request->numeroEmpleados = property_exists($payload, 'numeroEmpleados')
            ? $payload->numeroEmpleados
            : null;

        if (
            $request->numeroEmpleados !== null
            && ($request->numeroEmpleados < 1 || $request->numeroEmpleados > 500)
        ) {
            throw new ExcepcionAPI(
                BAD_REQUEST,
                ST400,
                'numeroEmpleados debe estar entre 1 y 500.'
            );
        }

        $request->planInteres = $this->validatePlan($payload->planInteres);
        $request->mensaje = $this->cleanText(
            str_replace(array("\r\n", "\r"), "\n", $payload->mensaje),
            'mensaje',
            10,
            500,
            true
        );
        $request->estado = self::ESTADO_NUEVA;

        return $request;
    }

    private function cleanText($value, $field, $minimum, $maximum, $allowLineBreaks)
    {
        $value = $this->trimUnicode($value);
        $length = mb_strlen($value, 'UTF-8');

        if ($length < $minimum || $length > $maximum) {
            throw new ExcepcionAPI(
                BAD_REQUEST,
                ST400,
                $field . ' debe contener entre ' . $minimum . ' y ' . $maximum . ' caracteres.'
            );
        }

        $controlPattern = $allowLineBreaks
            ? '/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u'
            : '/[\x00-\x1F\x7F]/u';

        if (preg_match($controlPattern, $value)) {
            throw new ExcepcionAPI(
                BAD_REQUEST,
                ST400,
                $field . ' contiene caracteres de control no permitidos.'
            );
        }

        return $value;
    }

    private function validatePlan($plan)
    {
        if (!is_string($plan) || !in_array($plan, array('basico', 'profesional', 'info'), true)) {
            throw new ExcepcionAPI(
                BAD_REQUEST,
                ST400,
                'planInteres debe ser basico, profesional o info.'
            );
        }

        return $plan;
    }

    private function validateState($state)
    {
        $states = array(
            self::ESTADO_NUEVA,
            self::ESTADO_EN_GESTION,
            self::ESTADO_ATENDIDA,
            self::ESTADO_DESCARTADA
        );

        if (!is_string($state) || !in_array($state, $states, true)) {
            throw new ExcepcionAPI(BAD_REQUEST, ST400, 'El estado indicado no es valido.');
        }

        return $state;
    }

    private function transitionAllowed($currentState, $newState)
    {
        $transitions = array(
            self::ESTADO_NUEVA => array(self::ESTADO_EN_GESTION, self::ESTADO_DESCARTADA),
            self::ESTADO_EN_GESTION => array(self::ESTADO_ATENDIDA, self::ESTADO_DESCARTADA),
            self::ESTADO_ATENDIDA => array(),
            self::ESTADO_DESCARTADA => array()
        );

        return isset($transitions[$currentState])
            && in_array($newState, $transitions[$currentState], true);
    }

    private function queryString($name, $default, $maxLength)
    {
        if (!isset($_GET[$name])) {
            return $default;
        }

        if (!is_string($_GET[$name])) {
            throw new ExcepcionAPI(BAD_REQUEST, ST400, $name . ' debe ser texto.');
        }

        $value = $this->trimUnicode($_GET[$name]);

        if (mb_strlen($value, 'UTF-8') > $maxLength) {
            throw new ExcepcionAPI(
                BAD_REQUEST,
                ST400,
                $name . ' permite maximo ' . $maxLength . ' caracteres.'
            );
        }

        return $value;
    }

    private function positiveQueryInteger($name, $default, $maximum)
    {
        if (!isset($_GET[$name])) {
            return $default;
        }

        $value = $_GET[$name];

        if (!is_string($value) || !preg_match('/^[1-9][0-9]*$/D', $value)) {
            throw new ExcepcionAPI(BAD_REQUEST, ST400, $name . ' debe ser un entero positivo.');
        }

        $integer = (int) $value;

        if ($integer > $maximum) {
            throw new ExcepcionAPI(
                BAD_REQUEST,
                ST400,
                $name . ' permite un valor maximo de ' . $maximum . '.'
            );
        }

        return $integer;
    }

    private function identifierFromOnlySegment($request)
    {
        $segments = $this->pathSegments($request);

        if (count($segments) !== 1) {
            throw new ExcepcionAPI(
                BAD_REQUEST,
                ST400,
                'Se requiere el identificador de la solicitud en la URL.'
            );
        }

        return $this->positiveIdentifier($segments[0]);
    }

    private function positiveIdentifier($value)
    {
        if (
            !is_string($value)
            || !preg_match('/^[1-9][0-9]*$/D', $value)
            || strlen($value) > 10
            || (float) $value > 4294967295
        ) {
            throw new ExcepcionAPI(
                BAD_REQUEST,
                ST400,
                'El identificador de la solicitud no es valido.'
            );
        }

        return (int) $value;
    }

    private function pathSegments($request)
    {
        $segments = array();

        foreach ($request as $segment) {
            if ($segment !== '') {
                $segments[] = $segment;
            }
        }

        return $segments;
    }

    private function assertCollectionPath($request)
    {
        if (count($this->pathSegments($request)) !== 0) {
            throw new ExcepcionAPI(NOT_FOUND, ST404, 'La ruta de solicitudes no existe.');
        }
    }

    private function trimUnicode($value)
    {
        return preg_replace('/^\s+|\s+$/u', '', $value);
    }

    private function sendNoStoreHeader()
    {
        if (!headers_sent()) {
            header('Cache-Control: no-store');
        }
    }

    private function throwDatabaseException($exception, $message)
    {
        $driverCode = isset($exception->errorInfo[1])
            ? (int) $exception->errorInfo[1]
            : 0;

        error_log('[Panther][solicitudes] ' . $exception->getMessage());

        if ($driverCode === 1452) {
            throw new ExcepcionAPI(
                CONFLICT,
                ST409,
                'El usuario administrador ya no se encuentra disponible.'
            );
        }

        if ($driverCode === 1644 || $driverCode === 3819 || $driverCode === 4025) {
            throw new ExcepcionAPI(
                CONFLICT,
                ST409,
                'La operacion no cumple las reglas de las solicitudes.'
            );
        }

        throw new ExcepcionAPI(INTERNAL_SERVER_ERROR, ST500, $message);
    }
}
