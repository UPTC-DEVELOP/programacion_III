<?php
declare(strict_types=1);

namespace panther\cxn;

use RuntimeException;

/**
 * ============================================================
 * Clase: LoginMysql
 * ------------------------------------------------------------
 * Gestiona las credenciales y configuración de conexión
 * a la base de datos MySQL según el entorno definido.
 *
 * Compatible con PSR-4 y Composer Autoload.
 *
 * @author
 *     Josué Nicolás Pinzón Villamil
 * @updated
 *     Actualizado por Proyecto Actualización Panther 2025
 * ============================================================
 */
final class LoginMysql
{
    /**
     * Entorno actual del sistema (dev, test, prod)
     */
    private const ENVIRONMENT = 'prod';

    /**
     * Configuración de conexión para cada entorno
     */	
    private const CONFIG = [
        'dev' => [
            'HOST_NAME' => 'localhost',
            'DATA_BASE' => 'panther',
            'USER'      => 'root',
            'PASSWORD'  => '',
        ],
        'test' => [
            'HOST_NAME' => 'localhost',
            'DATA_BASE' => 'panther_test',
            'USER'      => 'root',
            'PASSWORD'  => '',
        ],
        'prod' => [
	'HOST_NAME' => 'sql303.infinityfree.com',
       'DATA_BASE' => 'if0_43570054_panther',
       'USER' => 'if0_43570054',
    'PASSWORD' => 'O570Z8o9vF'
        ],
    ];

    /**
     * Obtiene la configuración activa según el entorno
     *
     * @return array<string,string>
     * @throws RuntimeException si el entorno es inválido
     */
    public static function getConfig(): array
    {
        $env = self::ENVIRONMENT;
        return self::CONFIG[$env]
            ?? throw new RuntimeException("Entorno de ejecución no válido: {$env}");
    }

    /**
     * Retorna una constante específica del entorno actual
     *
     * @param string $key
     * @return string
     * @throws RuntimeException
     */
    public static function get(string $key): string
    {
        $config = self::getConfig();

        return $config[$key]
            ?? throw new RuntimeException("Parámetro de conexión no encontrado: {$key}");
    }
}

