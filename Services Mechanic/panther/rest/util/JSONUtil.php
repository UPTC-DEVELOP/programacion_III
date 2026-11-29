<?php

/**<b>Descripcion:</b> Clase que <br/> que contiene los metodos utilitarios JSON
 * <b>Caso de Uso:</b> PANTHER-Seguridad <br/>
 * @author Josué Nicolás Pinzón Villamil <a href = "mailto:jpinzon@j4sysol.com">jpinzon@j4sysol.com</a>
 */
class JSONUtil
{

    const MAX_BODY_BYTES = 8192;

    /**
     * Decodifica a objeto el JSON de la solicitud
     */
    public static function decodeJSON()
    {
        $body = file_get_contents('php://input');
        $object = json_decode($body);

        return $object;
    }

    /**
     * Lee un objeto JSON con validacion estricta y sin conversiones implicitas.
     * decodeJSON() se conserva sin cambios para los consumidores existentes.
     *
     * Tipos admitidos en el esquema: string, integer, number, boolean, object
     * y array.
     *
     * @param array $schema
     * @param bool $allowAdditional
     * @param int $maxBytes
     * @return object
     */
    public static function decodeStrictObject(
        $schema = array(),
        $allowAdditional = false,
        $maxBytes = self::MAX_BODY_BYTES
    ) {
        self::assertMaximumSize($maxBytes);
        self::assertJSONContentType();

        $body = self::readLimitedBody($maxBytes);

        if (trim($body) === '') {
            throw new ExcepcionAPI(BAD_REQUEST, ST400, 'El cuerpo JSON es obligatorio.');
        }

        $object = json_decode($body, false, 64);

        if (json_last_error() !== JSON_ERROR_NONE) {
            throw new ExcepcionAPI(BAD_REQUEST, ST400, 'El cuerpo contiene JSON invalido.');
        }

        if (!is_object($object)) {
            throw new ExcepcionAPI(
                BAD_REQUEST,
                ST400,
                'El cuerpo JSON debe ser un objeto.'
            );
        }

        self::validateObjectSchema($object, $schema, $allowAdditional);

        return $object;
    }

    private static function assertMaximumSize($maxBytes)
    {
        if (!is_int($maxBytes) || $maxBytes < 1) {
            throw new InvalidArgumentException('El limite del cuerpo debe ser un entero positivo.');
        }

        if (!isset($_SERVER['CONTENT_LENGTH']) || $_SERVER['CONTENT_LENGTH'] === '') {
            return;
        }

        $contentLength = (string) $_SERVER['CONTENT_LENGTH'];

        if (!preg_match('/^[0-9]+$/D', $contentLength)) {
            throw new ExcepcionAPI(BAD_REQUEST, ST400, 'Content-Length no es valido.');
        }

        if ((float) $contentLength > $maxBytes) {
            throw new ExcepcionAPI(
                PAYLOAD_TOO_LARGE,
                ST413,
                'El cuerpo supera el limite de 8 KiB.'
            );
        }
    }

    private static function assertJSONContentType()
    {
        $contentType = isset($_SERVER['CONTENT_TYPE'])
            ? $_SERVER['CONTENT_TYPE']
            : '';

        if (!is_string($contentType)) {
            $contentType = '';
        }

        $parts = explode(';', $contentType, 2);
        $mediaType = strtolower(trim($parts[0]));

        if ($mediaType !== 'application/json') {
            throw new ExcepcionAPI(
                UNSUPPORTED_MEDIA_TYPE,
                ST415,
                'Content-Type debe ser application/json.'
            );
        }
    }

    private static function readLimitedBody($maxBytes)
    {
        $stream = fopen('php://input', 'rb');

        if ($stream === false) {
            throw new ExcepcionAPI(BAD_REQUEST, ST400, 'No fue posible leer el cuerpo JSON.');
        }

        $body = stream_get_contents($stream, $maxBytes + 1);
        fclose($stream);

        if ($body === false) {
            throw new ExcepcionAPI(BAD_REQUEST, ST400, 'No fue posible leer el cuerpo JSON.');
        }

        if (strlen($body) > $maxBytes) {
            throw new ExcepcionAPI(
                PAYLOAD_TOO_LARGE,
                ST413,
                'El cuerpo supera el limite de 8 KiB.'
            );
        }

        return $body;
    }

    private static function validateObjectSchema($object, $schema, $allowAdditional)
    {
        if (!is_array($schema) || !is_bool($allowAdditional)) {
            throw new InvalidArgumentException('El esquema JSON no es valido.');
        }

        $values = get_object_vars($object);

        if (!$allowAdditional) {
            foreach ($values as $field => $value) {
                if (!array_key_exists($field, $schema)) {
                    throw new ExcepcionAPI(
                        BAD_REQUEST,
                        ST400,
                        'El campo ' . $field . ' no esta permitido.'
                    );
                }
            }
        }

        foreach ($schema as $field => $rules) {
            if (!is_string($field) || $field === '' || !is_array($rules)) {
                throw new InvalidArgumentException('Una regla del esquema JSON no es valida.');
            }

            $required = isset($rules['required']) ? $rules['required'] : false;
            $nullable = isset($rules['nullable']) ? $rules['nullable'] : false;
            $type = isset($rules['type']) ? $rules['type'] : null;

            if (!is_bool($required) || !is_bool($nullable) || !is_string($type)) {
                throw new InvalidArgumentException(
                    'La configuracion del campo ' . $field . ' no es valida.'
                );
            }

            if (!array_key_exists($field, $values)) {
                if ($required) {
                    throw new ExcepcionAPI(
                        BAD_REQUEST,
                        ST400,
                        'El campo ' . $field . ' es obligatorio.'
                    );
                }

                continue;
            }

            if ($values[$field] === null) {
                if (!$nullable) {
                    throw new ExcepcionAPI(
                        BAD_REQUEST,
                        ST400,
                        'El campo ' . $field . ' no puede ser null.'
                    );
                }

                continue;
            }

            if (!self::valueMatchesType($values[$field], $type)) {
                throw new ExcepcionAPI(
                    BAD_REQUEST,
                    ST400,
                    'El campo ' . $field . ' debe ser de tipo ' . $type . '.'
                );
            }
        }
    }

    private static function valueMatchesType($value, $type)
    {
        switch ($type) {
            case 'string':
                return is_string($value);
            case 'integer':
                return is_int($value);
            case 'number':
                return is_int($value) || is_float($value);
            case 'boolean':
                return is_bool($value);
            case 'object':
                return is_object($value);
            case 'array':
                return is_array($value);
            default:
                throw new InvalidArgumentException('El tipo JSON ' . $type . ' no es compatible.');
        }
    }
}
