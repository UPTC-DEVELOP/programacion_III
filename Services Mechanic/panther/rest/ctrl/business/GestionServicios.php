<?php

/**
 * Gestiona el trabajo dentro de un servicio (recurso REST serviceactions).
 *
 *   GET  serviceactions/empleados        Empleados disponibles (Req. 21)
 *   GET  serviceactions/0001             Detalle del servicio con sus repuestos
 *   PUT  serviceactions/0001/empleado    Asignar empleado (Req. 21)
 *   POST serviceactions/0001/repuestos   Registrar repuesto utilizado (Req. 22)
 *   PUT  serviceactions/0001/horas       Registrar horas empleadas (Req. 23)
 *   PUT  serviceactions/0001/valor       Calcular valor del servicio (Req. 24)
 *   PUT  serviceactions/0001/iva         Calcular IVA del 19 % (Req. 25)
 *   PUT  serviceactions/0001/finalizar   Finalizar servicio (Req. 27)
 */
class GestionServicios extends Request
{
    const NAME_TABLE = 'servicios';
    const PORCENTAJE_IVA = 19;

    public function init()
    {
        parent::$nameTable = self::NAME_TABLE;
        parent::$queryInsert = INSERT_SERVICE_SPARE_PART;
        parent::$queryUpdate = UPDATE_SERVICE_HOURS;
    }

    public function get($request)
    {
        UserAction::authenticator();
        $segments = $this->segments($request);

        try {
            $pdo = Connection::getInstance()->getConnection();

            // Lista de empleados disponibles
            if (count($segments) === 1 && $segments[0] === 'empleados') {
                $statement = $pdo->prepare(SELECT_AVAILABLE_EMPLOYEES);
                $statement->execute();
                $employees = $statement->fetchAll(PDO::FETCH_ASSOC);

                return new ContentBody(OK, ST200, array(
                    'message' => count($employees) === 0
                        ? 'No hay empleados disponibles.'
                        : 'Consulta de empleados disponibles realizada exitosamente.',
                    'empleados' => $employees
                ));
            }

            // Detalle de un servicio
            if (count($segments) === 1) {
                $id = $this->identifier($segments[0]);

                return new ContentBody(OK, ST200, array(
                    'message' => 'Consulta del servicio realizada exitosamente.',
                    'servicio' => $this->detail($pdo, $id)
                ));
            }
        } catch (PDOException $exception) {
            $this->throwDatabaseException($exception, 'No fue posible consultar el servicio.');
        }

        throw new ExcepcionAPI(BAD_REQUEST, ST400, 'La URL de la consulta no es valida.');
    }

    /**
     * Req. 22: registrar un repuesto utilizado en el servicio.
     */
    public function post($request)
    {
        UserAction::authenticator();
        $segments = $this->segments($request);

        if (count($segments) !== 2 || $segments[1] !== 'repuestos') {
            throw new ExcepcionAPI(BAD_REQUEST, ST400, 'Use serviceactions/{idServicio}/repuestos.');
        }

        $id = $this->identifier($segments[0]);
        $payload = $this->decodePayload();
        $idRepuesto = $this->fourDigits($payload, 'idRepuesto', 'Debe seleccionar un repuesto.');

        return $this->transaction($id, function ($pdo, $service) use ($id, $idRepuesto) {
            $this->assertActive($service);
            $this->assertEmployee($service, 'registrar repuestos');

            $statement = $pdo->prepare(SELECT_SPARE_PART_FOR_SERVICE);
            $statement->bindValue(1, $idRepuesto, PDO::PARAM_INT);
            $statement->execute();
            $sparePart = $statement->fetch(PDO::FETCH_ASSOC);

            if ($sparePart === false) {
                throw new ExcepcionAPI(NOT_FOUND, ST404, 'El repuesto seleccionado no existe.');
            }

            // Se conservan referencia, descripcion, marca y precio del repuesto
            $statement = $pdo->prepare(INSERT_SERVICE_SPARE_PART);
            $statement->bindValue(1, $id, PDO::PARAM_INT);
            $statement->bindValue(2, $idRepuesto, PDO::PARAM_INT);
            $statement->bindValue(3, $sparePart['referencia'], PDO::PARAM_STR);
            $statement->bindValue(4, $sparePart['descripcion'], PDO::PARAM_STR);
            $statement->bindValue(5, $sparePart['marca'], PDO::PARAM_STR);
            $statement->bindValue(6, $sparePart['precio'], PDO::PARAM_STR);
            $statement->execute();

            $this->resetValues($pdo, $id);

            return 'Repuesto ' . $sparePart['referencia'] . ' registrado en el servicio.';
        });
    }

    public function put($request)
    {
        UserAction::authenticator();
        $segments = $this->segments($request);

        if (count($segments) !== 2) {
            throw new ExcepcionAPI(BAD_REQUEST, ST400, 'Use serviceactions/{idServicio}/{accion}.');
        }

        $id = $this->identifier($segments[0]);

        switch ($segments[1]) {
            case 'empleado':
                return $this->assignEmployee($id);
            case 'horas':
                return $this->registerHours($id);
            case 'valor':
                return $this->calculateValue($id);
            case 'iva':
                return $this->calculateIva($id);
            case 'finalizar':
                return $this->finish($id);
        }

        throw new ExcepcionAPI(BAD_REQUEST, ST400, 'La accion solicitada no existe.');
    }

    /**
     * Req. 21: asigna un empleado Disponible y lo pasa a Ocupado.
     */
    private function assignEmployee($id)
    {
        $payload = $this->decodePayload();
        $idEmpleado = $this->fourDigits($payload, 'idEmpleado', 'Debe seleccionar un empleado.');

        return $this->transaction($id, function ($pdo, $service) use ($id, $idEmpleado) {
            $this->assertActive($service);

            if ($service['id_empleado'] !== null) {
                throw new ExcepcionAPI(CONFLICT, ST409, 'El servicio ya tiene un empleado asignado.');
            }

            $statement = $pdo->prepare(SELECT_EMPLOYEE_STATE);
            $statement->bindValue(1, $idEmpleado, PDO::PARAM_INT);
            $statement->execute();
            $state = $statement->fetchColumn();

            if ($state === false) {
                throw new ExcepcionAPI(NOT_FOUND, ST404, 'El empleado seleccionado no existe.');
            }

            if ($state !== 'Disponible') {
                throw new ExcepcionAPI(CONFLICT, ST409, 'El empleado seleccionado no esta disponible.');
            }

            $statement = $pdo->prepare(ASSIGN_SERVICE_EMPLOYEE);
            $statement->bindValue(1, $idEmpleado, PDO::PARAM_INT);
            $statement->bindValue(2, $id, PDO::PARAM_INT);
            $statement->execute();

            $this->setEmployeeState($pdo, $idEmpleado, 'Ocupado');

            return 'Empleado asignado. Su estado cambio a Ocupado.';
        });
    }

    /**
     * Req. 23: registra las horas empleadas (numero mayor que cero, admite decimales).
     */
    private function registerHours($id)
    {
        $payload = $this->decodePayload();
        $hours = $this->number($payload, 'horasEmpleadas', 'Las horas');

        if ($hours <= 0 || $hours > 999.99) {
            throw new ExcepcionAPI(BAD_REQUEST, ST400, 'Las horas deben ser mayores que cero y maximo 999.99.');
        }

        return $this->transaction($id, function ($pdo, $service) use ($id, $hours) {
            $this->assertActive($service);
            $this->assertEmployee($service, 'registrar horas');

            $statement = $pdo->prepare(UPDATE_SERVICE_HOURS);
            $statement->bindValue(1, number_format($hours, 2, '.', ''), PDO::PARAM_STR);
            $statement->bindValue(2, $id, PDO::PARAM_INT);
            $statement->execute();

            $this->resetValues($pdo, $id);

            return 'Horas empleadas registradas correctamente.';
        });
    }

    /**
     * Req. 24: valor = (horas x valor hora + repuestos) + utilidad.
     */
    private function calculateValue($id)
    {
        $payload = $this->decodePayload();
        $hourValue = $this->number($payload, 'valorHora', 'El valor de la hora');
        $profit = $this->number($payload, 'porcentajeUtilidad', 'El porcentaje de utilidad');

        if ($hourValue <= 0 || $hourValue > 99999999.99) {
            throw new ExcepcionAPI(BAD_REQUEST, ST400, 'El valor de la hora debe ser mayor que cero.');
        }

        if ($profit < 0 || $profit > 999.99) {
            throw new ExcepcionAPI(BAD_REQUEST, ST400, 'El porcentaje de utilidad debe ser mayor o igual a cero.');
        }

        return $this->transaction($id, function ($pdo, $service) use ($id, $hourValue, $profit) {
            if ($service['horas_empleadas'] === null) {
                throw new ExcepcionAPI(CONFLICT, ST409, 'Primero debe registrar las horas empleadas.');
            }

            $statement = $pdo->prepare(SUM_SERVICE_SPARE_PARTS);
            $statement->bindValue(1, $id, PDO::PARAM_INT);
            $statement->execute();

            $laborCost = round((float) $service['horas_empleadas'] * $hourValue, 2);
            $sparePartsCost = round((float) $statement->fetchColumn(), 2);
            $baseValue = round($laborCost + $sparePartsCost, 2);
            $profitValue = round($baseValue * $profit / 100, 2);
            $serviceValue = round($baseValue + $profitValue, 2);

            if ($serviceValue > 99999999.99) {
                throw new ExcepcionAPI(BAD_REQUEST, ST400, 'El valor del servicio supera el maximo permitido.');
            }

            $statement = $pdo->prepare(UPDATE_SERVICE_VALUE);
            $statement->bindValue(1, number_format($hourValue, 2, '.', ''), PDO::PARAM_STR);
            $statement->bindValue(2, number_format($profit, 2, '.', ''), PDO::PARAM_STR);
            $statement->bindValue(3, number_format($laborCost, 2, '.', ''), PDO::PARAM_STR);
            $statement->bindValue(4, number_format($sparePartsCost, 2, '.', ''), PDO::PARAM_STR);
            $statement->bindValue(5, number_format($profitValue, 2, '.', ''), PDO::PARAM_STR);
            $statement->bindValue(6, number_format($serviceValue, 2, '.', ''), PDO::PARAM_STR);
            $statement->bindValue(7, $id, PDO::PARAM_INT);
            $statement->execute();

            return 'Valor del servicio calculado correctamente.';
        });
    }

    /**
     * Req. 25: IVA = 19 % del valor del servicio.
     */
    private function calculateIva($id)
    {
        return $this->transaction($id, function ($pdo, $service) use ($id) {
            if ($service['valor_servicio'] === null) {
                throw new ExcepcionAPI(CONFLICT, ST409, 'Primero debe calcular el valor del servicio.');
            }

            $serviceValue = (float) $service['valor_servicio'];
            $iva = round($serviceValue * self::PORCENTAJE_IVA / 100, 2);
            $total = round($serviceValue + $iva, 2);

            $statement = $pdo->prepare(UPDATE_SERVICE_IVA);
            $statement->bindValue(1, number_format($iva, 2, '.', ''), PDO::PARAM_STR);
            $statement->bindValue(2, number_format($total, 2, '.', ''), PDO::PARAM_STR);
            $statement->bindValue(3, $id, PDO::PARAM_INT);
            $statement->execute();

            return 'IVA del 19 % calculado correctamente.';
        });
    }

    /**
     * Req. 27: finaliza el servicio y deja al empleado Disponible.
     */
    private function finish($id)
    {
        return $this->transaction($id, function ($pdo, $service) use ($id) {
            if ($service['estado'] === 'Finalizado') {
                throw new ExcepcionAPI(CONFLICT, ST409, 'El servicio ya se encuentra finalizado.');
            }

            $this->assertEmployee($service, 'finalizar el servicio');

            if ($service['horas_empleadas'] === null) {
                throw new ExcepcionAPI(CONFLICT, ST409, 'Primero debe registrar las horas empleadas.');
            }

            $statement = $pdo->prepare(FINISH_SERVICE);
            $statement->bindValue(1, $id, PDO::PARAM_INT);
            $statement->execute();

            $this->setEmployeeState($pdo, (int) $service['id_empleado'], 'Disponible');

            return 'Servicio finalizado. El empleado quedo Disponible.';
        });
    }

    /**
     * Ejecuta una accion dentro de una transaccion y devuelve el detalle actualizado.
     */
    private function transaction($id, $action)
    {
        $pdo = Connection::getInstance()->getConnection();

        try {
            $pdo->beginTransaction();

            $statement = $pdo->prepare(SELECT_SERVICE_FOR_ACTION);
            $statement->bindValue(1, $id, PDO::PARAM_INT);
            $statement->execute();
            $service = $statement->fetch(PDO::FETCH_ASSOC);

            if ($service === false) {
                throw new ExcepcionAPI(NOT_FOUND, ST404, 'El servicio indicado no existe.');
            }

            $message = $action($pdo, $service);
            $pdo->commit();

            return new ContentBody(OK, ST200, array(
                'message' => $message,
                'servicio' => $this->detail($pdo, $id)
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
            $this->throwDatabaseException($exception, 'No fue posible completar la operacion del servicio.');
        }
    }

    /**
     * Detalle del servicio con sus repuestos y valores.
     */
    private function detail($pdo, $id)
    {
        $statement = $pdo->prepare(SELECT_SERVICE_DETAIL);
        $statement->bindValue(1, $id, PDO::PARAM_INT);
        $statement->execute();
        $detail = $statement->fetch(PDO::FETCH_ASSOC);

        if ($detail === false) {
            throw new ExcepcionAPI(NOT_FOUND, ST404, 'El servicio indicado no existe.');
        }

        $numbers = array(
            'horasEmpleadas', 'valorHora', 'porcentajeUtilidad', 'costoManoObra',
            'costoRepuestos', 'valorUtilidad', 'valorServicio', 'valorIVA', 'totalConIVA'
        );

        foreach ($numbers as $field) {
            $detail[$field] = $detail[$field] === null ? null : (float) $detail[$field];
        }

        $statement = $pdo->prepare(SELECT_SERVICE_SPARE_PARTS);
        $statement->bindValue(1, $id, PDO::PARAM_INT);
        $statement->execute();
        $spareParts = $statement->fetchAll(PDO::FETCH_ASSOC);

        foreach ($spareParts as $index => $sparePart) {
            $spareParts[$index]['precio'] = (float) $sparePart['precio'];
        }

        $detail['porcentajeIVA'] = self::PORCENTAJE_IVA;
        $detail['repuestos'] = $spareParts;

        return $detail;
    }

    private function setEmployeeState($pdo, $idEmpleado, $state)
    {
        $statement = $pdo->prepare(UPDATE_EMPLOYEE_STATE);
        $statement->bindValue(1, $state, PDO::PARAM_STR);
        $statement->bindValue(2, $idEmpleado, PDO::PARAM_INT);
        $statement->execute();
    }

    private function resetValues($pdo, $id)
    {
        $statement = $pdo->prepare(RESET_SERVICE_VALUES);
        $statement->bindValue(1, $id, PDO::PARAM_INT);
        $statement->execute();
    }

    private function assertActive($service)
    {
        if ($service['estado'] !== 'Activo') {
            throw new ExcepcionAPI(CONFLICT, ST409, 'El servicio esta finalizado y no admite cambios.');
        }
    }

    private function assertEmployee($service, $action)
    {
        if ($service['id_empleado'] === null) {
            throw new ExcepcionAPI(CONFLICT, ST409, 'Para ' . $action . ' el servicio debe tener un empleado asignado.');
        }
    }

    private function decodePayload()
    {
        $payload = JSONUtil::decodeJSON();

        if (!is_object($payload)) {
            throw new ExcepcionAPI(BAD_REQUEST, ST400, 'Se requiere un cuerpo JSON valido.');
        }

        return $payload;
    }

    private function fourDigits($payload, $field, $message)
    {
        if (!property_exists($payload, $field) || !is_string($payload->$field)
            || !preg_match('/^(?!0000)[0-9]{4}$/D', $payload->$field)) {
            throw new ExcepcionAPI(BAD_REQUEST, ST400, $message);
        }

        return (int) $payload->$field;
    }

    private function number($payload, $field, $label)
    {
        if (!property_exists($payload, $field)
            || !(is_int($payload->$field) || is_float($payload->$field))) {
            throw new ExcepcionAPI(BAD_REQUEST, ST400, $label . ' es obligatorio y debe ser numerico.');
        }

        return (float) $payload->$field;
    }

    private function segments($request)
    {
        $segments = array();

        foreach ($request as $segment) {
            if ($segment !== '') {
                $segments[] = $segment;
            }
        }

        return $segments;
    }

    private function identifier($segment)
    {
        if (!preg_match('/^(?!0000)[0-9]{4}$/D', $segment)) {
            throw new ExcepcionAPI(BAD_REQUEST, ST400, 'Se requiere un idServicio valido de cuatro digitos en la URL.');
        }

        return (int) $segment;
    }

    public function insertParameter($object, $statement)
    {
        // No se usa: las inserciones se hacen en cada accion.
    }

    public function updateParameter($object, $statement, $id)
    {
        // No se usa: las actualizaciones se hacen en cada accion.
    }

    private function throwDatabaseException($exception, $message)
    {
        $driverCode = isset($exception->errorInfo[1])
            ? (int) $exception->errorInfo[1]
            : 0;

        error_log('[Panther][serviceactions] ' . $exception->getMessage());

        if ($driverCode === 1452) {
            throw new ExcepcionAPI(NOT_FOUND, ST404, 'El empleado o repuesto seleccionado no existe.');
        }

        if ($driverCode === 3819 || $driverCode === 4025) {
            throw new ExcepcionAPI(CONFLICT, ST409, 'Los datos no cumplen las restricciones de la tabla servicios.');
        }

        throw new ExcepcionAPI(INTERNAL_SERVER_ERROR, ST500, $message);
    }
}
