<?php

/**
 * Configuracion de autorizacion y HMAC para recursos sensibles de Panther.
 * Los secretos se leen exclusivamente del entorno del proceso.
 */
class ConfiguracionSeguridad
{
    const VARIABLE_ROLES_ADMINISTRATIVOS = 'PANTHER_ADMIN_ROLE_NAMES';
    const VARIABLE_SECRETO_HMAC_SOLICITUDES = 'PANTHER_SOLICITUDES_HMAC_SECRET';
    const ROL_ADMINISTRATIVO_LOCAL = 'ADMIN_DEV';
    const LONGITUD_MINIMA_SECRETO = 32;
    const LONGITUD_MAXIMA_SECRETO = 128;

    /**
     * Obtiene nombres exactos de roles administrativos separados por coma.
     *
     * @return array
     */
    public static function obtenerRolesAdministrativos()
    {
        $valor = getenv(self::VARIABLE_ROLES_ADMINISTRATIVOS);

        if ($valor === false) {
            $valor = self::ROL_ADMINISTRATIVO_LOCAL;
        } elseif (trim($valor) === '') {
            throw new RuntimeException(
                self::VARIABLE_ROLES_ADMINISTRATIVOS . ' no puede estar vacia.'
            );
        }

        $roles = array();

        foreach (explode(',', $valor) as $rol) {
            $rol = trim($rol);

            if (
                $rol === ''
                || mb_strlen($rol, 'UTF-8') > 100
                || preg_match('/[\x00-\x1F\x7F]/u', $rol)
            ) {
                throw new RuntimeException(
                    self::VARIABLE_ROLES_ADMINISTRATIVOS . ' contiene un rol invalido.'
                );
            }

            if (!in_array($rol, $roles, true)) {
                $roles[] = $rol;
            }
        }

        if (count($roles) === 0) {
            throw new RuntimeException('No hay roles administrativos configurados.');
        }

        return $roles;
    }

    /**
     * Calcula un HMAC-SHA-256 binario con separacion de dominio.
     *
     * @param string $proposito Debe ser origen o contenido.
     * @param string $valor Valor canonico que se desea proteger.
     * @return string 32 bytes binarios.
     */
    public static function calcularHmacSolicitudes($proposito, $valor)
    {
        if (!in_array($proposito, array('origen', 'contenido'), true)) {
            throw new InvalidArgumentException('El proposito HMAC no esta permitido.');
        }

        if (!is_string($valor) || $valor === '') {
            throw new InvalidArgumentException('El valor HMAC debe ser texto no vacio.');
        }

        return hash_hmac(
            'sha256',
            $proposito . "\0" . $valor,
            self::obtenerSecretoHmacSolicitudes(),
            true
        );
    }

    /**
     * Lee y valida una clave binaria en formato base64:... o hex:....
     *
     * @return string
     */
    private static function obtenerSecretoHmacSolicitudes()
    {
        $valor = getenv(self::VARIABLE_SECRETO_HMAC_SOLICITUDES);

        if ($valor === false || trim($valor) === '') {
            throw new RuntimeException(
                self::VARIABLE_SECRETO_HMAC_SOLICITUDES . ' no esta configurada.'
            );
        }

        $valor = trim($valor);
        $secreto = false;

        if (strpos($valor, 'base64:') === 0) {
            $secreto = base64_decode(substr($valor, 7), true);
        } elseif (strpos($valor, 'hex:') === 0) {
            $hexadecimal = substr($valor, 4);

            if (
                $hexadecimal !== ''
                && strlen($hexadecimal) % 2 === 0
                && ctype_xdigit($hexadecimal)
            ) {
                $secreto = hex2bin($hexadecimal);
            }
        } else {
            throw new RuntimeException(
                self::VARIABLE_SECRETO_HMAC_SOLICITUDES
                . ' debe usar el prefijo base64: o hex:.'
            );
        }

        if ($secreto === false) {
            throw new RuntimeException('El secreto HMAC no tiene una codificacion valida.');
        }

        $longitud = strlen($secreto);

        if (
            $longitud < self::LONGITUD_MINIMA_SECRETO
            || $longitud > self::LONGITUD_MAXIMA_SECRETO
        ) {
            throw new RuntimeException(
                'El secreto HMAC debe contener entre 32 y 128 bytes aleatorios.'
            );
        }

        return $secreto;
    }
}

