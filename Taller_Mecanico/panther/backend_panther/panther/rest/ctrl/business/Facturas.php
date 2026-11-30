<?php

class Facturas
{
    public function init()
    {}

    public static function get($request)
    {
        UserAction::authenticator();
        $pdo = Connection::getInstance()->getConnection();
        $sql = 'SELECT id, fecha_creacion, nit_emisor, numero_resolucion, prefijo,
                       consecutivo, fecha_vencimiento, forma_pago, medio_pago,
                       cliente_id, servicio_id, cliente_nombre, cliente_tipo_doc,
                       cliente_num_doc, cliente_naturaleza, cliente_resp_fiscales,
                       cliente_resp_tributarias, item_codigo, item_descripcion,
                       precio_unitario, cantidad, tarifa_iva, subtotal, valor_iva,
                       total, estado_clarisa, respuesta_clarisa
                FROM factura';

        if (isset($request[0]) && $request[0] !== '') {
            $id = self::parseId($request[0]);
            $statement = $pdo->prepare($sql . ' WHERE id = ?');
            $statement->execute(array($id));
        } else {
            $statement = $pdo->query($sql . ' ORDER BY id DESC');
        }

        $facturas = $statement->fetchAll(PDO::FETCH_ASSOC);
        if (isset($id) && count($facturas) === 0) {
            throw new ExcepcionAPI(NOT_FOUND, ST404, error_notExist);
        }

        return new ContentBody(OK, ST200, $facturas);
    }

    public static function post($request)
    {
        UserAction::authenticator();
        if (isset($request[0]) && $request[0] !== '') {
            throw new ExcepcionAPI(BAD_REQUEST, ST400, 'Usa la ruta /facturas/ para registrar una factura.');
        }

        $datos = self::validarDatos(JSONUtil::decodeJSON());
        $montos = self::calcularTotales(
            $datos['precio_unitario'],
            $datos['cantidad'],
            $datos['tarifa_iva']
        );

        $pdo = Connection::getInstance()->getConnection();
        self::validarServicioSiAplica($pdo, $datos['servicio_id']);

        try {
            $pdo->beginTransaction();
            $consecutivo = self::obtenerSiguienteConsecutivo($pdo, $datos['prefijo']);

            $statement = $pdo->prepare(
                'INSERT INTO factura (
                    nit_emisor, numero_resolucion, prefijo, consecutivo,
                    fecha_vencimiento, forma_pago, medio_pago, cliente_id,
                    servicio_id, cliente_nombre, cliente_tipo_doc, cliente_num_doc,
                    cliente_naturaleza, cliente_resp_fiscales,
                    cliente_resp_tributarias, item_codigo, item_descripcion,
                    precio_unitario, cantidad, tarifa_iva, subtotal,
                    valor_iva, total, estado_clarisa, respuesta_clarisa
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
            );

            $statement->execute(array(
                $datos['nit_emisor'],
                $datos['numero_resolucion'],
                $datos['prefijo'],
                $consecutivo,
                $datos['fecha_vencimiento'],
                $datos['forma_pago'],
                $datos['medio_pago'],
                $datos['cliente_id'],
                $datos['servicio_id'],
                $datos['cliente_nombre'],
                $datos['cliente_tipo_doc'],
                $datos['cliente_num_doc'],
                $datos['cliente_naturaleza'],
                $datos['cliente_resp_fiscales'],
                $datos['cliente_resp_tributarias'],
                $datos['item_codigo'],
                $datos['item_descripcion'],
                $datos['precio_unitario'],
                $datos['cantidad'],
                $datos['tarifa_iva'],
                $montos['subtotal'],
                $montos['valor_iva'],
                $montos['total'],
                $datos['estado_clarisa'],
                $datos['respuesta_clarisa']
            ));

            $id = (int) $pdo->lastInsertId();
            $pdo->commit();
        } catch (PDOException $exception) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            self::convertirErrorDeUnicidad($exception);
            throw $exception;
        } catch (Exception $exception) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $exception;
        }

        return new ContentBody(CREATE, ST201, array(
            'id' => $id,
            'prefijo' => $datos['prefijo'],
            'consecutivo' => $consecutivo,
            'subtotal' => $montos['subtotal'],
            'valor_iva' => $montos['valor_iva'],
            'total' => $montos['total']
        ));
    }

    private static function validarDatos($datos)
    {
        if (!is_object($datos)) {
            throw new ExcepcionAPI(BAD_REQUEST, ST400, 'El cuerpo de la solicitud debe ser un objeto JSON.');
        }

        $prefijo = self::textoOpcional($datos, 'prefijo', 20, 'SETP');
        $fechaVencimiento = null;
        if (isset($datos->fecha_vencimiento) && trim((string) $datos->fecha_vencimiento) !== '') {
            $fechaVencimiento = trim((string) $datos->fecha_vencimiento);
        }

        $precioUnitario = self::numeroNoNegativo($datos, 'precio_unitario', 0.0);
        $cantidad = self::numeroPositivo($datos, 'cantidad', 1.0);
        $tarifaIva = self::numeroNoNegativo($datos, 'tarifa_iva', 19.0);

        $respuestaClarisa = null;
        if (isset($datos->respuesta_clarisa)) {
            $respuestaClarisa = is_string($datos->respuesta_clarisa)
                ? $datos->respuesta_clarisa
                : json_encode($datos->respuesta_clarisa);
        }

        return array(
            'nit_emisor' => self::textoOpcional($datos, 'nit_emisor', 30, '12345'),
            'numero_resolucion' => self::textoOpcional($datos, 'numero_resolucion', 50, '18760000001'),
            'prefijo' => strtoupper($prefijo),
            'fecha_vencimiento' => $fechaVencimiento,
            'forma_pago' => self::textoOpcional($datos, 'forma_pago', 10, '1'),
            'medio_pago' => self::textoOpcional($datos, 'medio_pago', 10, '10'),
            'cliente_id' => self::idOpcional($datos, 'cliente_id'),
            'servicio_id' => self::idOpcional($datos, 'servicio_id'),
            'cliente_nombre' => self::textoOpcional($datos, 'cliente_nombre', 150, 'CONSUMIDOR FINAL'),
            'cliente_tipo_doc' => self::textoOpcional($datos, 'cliente_tipo_doc', 20, 'CC'),
            'cliente_num_doc' => self::textoOpcional($datos, 'cliente_num_doc', 50, '222222222222'),
            'cliente_naturaleza' => self::textoOpcional($datos, 'cliente_naturaleza', 20, 'NATURAL'),
            'cliente_resp_fiscales' => self::codigoResponsabilidad(
                $datos,
                'cliente_resp_fiscales',
                array('GRC', 'ART', 'RIV', 'RST', 'NOA')
            ),
            'cliente_resp_tributarias' => self::codigoResponsabilidad(
                $datos,
                'cliente_resp_tributarias',
                array('IVA', 'INC', 'IEC', 'ZZ')
            ),
            'item_codigo' => self::textoOpcional($datos, 'item_codigo', 50, 'SRV-01'),
            'item_descripcion' => self::textoOpcional($datos, 'item_descripcion', 255, 'Servicio de Taller'),
            'precio_unitario' => $precioUnitario,
            'cantidad' => $cantidad,
            'tarifa_iva' => $tarifaIva,
            'estado_clarisa' => self::textoOpcional($datos, 'estado_clarisa', 30, 'PENDIENTE'),
            'respuesta_clarisa' => $respuestaClarisa
        );
    }

    private static function codigoResponsabilidad($datos, $campo, $codigosPermitidos)
    {
        if (
            !isset($datos->$campo) ||
            !is_string($datos->$campo) ||
            !in_array($datos->$campo, $codigosPermitidos, true)
        ) {
            throw new ExcepcionAPI(
                BAD_REQUEST,
                ST400,
                'Selecciona un código válido para ' . str_replace('_', ' ', $campo) . '.'
            );
        }

        return $datos->$campo;
    }

    private static function calcularTotales($precioUnitario, $cantidad, $tarifaIva)
    {
        $subtotal = round($precioUnitario * $cantidad, 2);
        $valorIva = round($subtotal * ($tarifaIva / 100), 2);
        $total = round($subtotal + $valorIva, 2);

        return array(
            'subtotal' => $subtotal,
            'valor_iva' => $valorIva,
            'total' => $total
        );
    }

    private static function obtenerSiguienteConsecutivo(PDO $pdo, $prefijo)
    {
        $statement = $pdo->prepare(
            'SELECT COALESCE(MAX(consecutivo), 992999999) + 1 AS siguiente
             FROM factura
             WHERE prefijo = ?
             FOR UPDATE'
        );
        $statement->execute(array($prefijo));
        $siguiente = (int) $statement->fetchColumn();

        return $siguiente < 993000000 ? 993000000 : $siguiente;
    }

    private static function validarServicioSiAplica(PDO $pdo, $servicioId)
    {
        if ($servicioId === null) {
            return;
        }

        $statement = $pdo->prepare(
            'SELECT COUNT(*) FROM servicios WHERE id_servicio = ?'
        );
        $statement->execute(array($servicioId));
        if ((int) $statement->fetchColumn() === 0) {
            throw new ExcepcionAPI(BAD_REQUEST, ST400, 'El servicio indicado no existe.');
        }
    }

    private static function textoOpcional($datos, $campo, $longitudMaxima, $valorPorDefecto)
    {
        if (!isset($datos->$campo) || trim((string) $datos->$campo) === '') {
            return $valorPorDefecto;
        }

        $valor = trim((string) $datos->$campo);
        if (strlen($valor) > $longitudMaxima) {
            throw new ExcepcionAPI(
                BAD_REQUEST,
                ST400,
                'El campo ' . $campo . ' supera la longitud permitida de ' . $longitudMaxima . ' caracteres.'
            );
        }

        return $valor;
    }

    private static function idOpcional($datos, $campo)
    {
        if (!isset($datos->$campo) || $datos->$campo === '' || $datos->$campo === null) {
            return null;
        }

        if (!ctype_digit((string) $datos->$campo) || (int) $datos->$campo < 1) {
            throw new ExcepcionAPI(BAD_REQUEST, ST400, 'El campo ' . $campo . ' no es un identificador válido.');
        }

        return (int) $datos->$campo;
    }

    private static function numeroNoNegativo($datos, $campo, $valorPorDefecto)
    {
        if (!isset($datos->$campo) || $datos->$campo === '' || $datos->$campo === null) {
            return (float) $valorPorDefecto;
        }

        if (!is_numeric($datos->$campo) || (float) $datos->$campo < 0) {
            throw new ExcepcionAPI(BAD_REQUEST, ST400, 'El campo ' . $campo . ' debe ser un número mayor o igual a 0.');
        }

        return (float) $datos->$campo;
    }

    private static function numeroPositivo($datos, $campo, $valorPorDefecto)
    {
        if (!isset($datos->$campo) || $datos->$campo === '' || $datos->$campo === null) {
            return (float) $valorPorDefecto;
        }

        if (!is_numeric($datos->$campo) || (float) $datos->$campo <= 0) {
            throw new ExcepcionAPI(BAD_REQUEST, ST400, 'El campo ' . $campo . ' debe ser un número mayor que 0.');
        }

        return (float) $datos->$campo;
    }

    private static function parseId($valor)
    {
        if (!ctype_digit((string) $valor) || (int) $valor < 1) {
            throw new ExcepcionAPI(BAD_REQUEST, ST400, 'El identificador de la factura no es válido.');
        }

        return (int) $valor;
    }

    private static function convertirErrorDeUnicidad(PDOException $exception)
    {
        if (
            (string) $exception->getCode() === '23000' &&
            isset($exception->errorInfo[1]) &&
            (int) $exception->errorInfo[1] === 1062
        ) {
            throw new ExcepcionAPI('CONFLICT', 409, 'Ya existe una factura registrada con ese prefijo y consecutivo.');
        }
    }
}