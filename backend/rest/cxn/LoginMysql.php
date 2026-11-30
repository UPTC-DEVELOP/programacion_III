<?php
declare(strict_types=1);

namespace panther\cxn;

use RuntimeException;

final class LoginMysql
{
    private static bool $envCargado = false;

    private const CONFIG = [
        'dev' => [
            'HOST_NAME' => '127.0.0.1',
            'PORT'      => '3306',
            'DATA_BASE' => 'taller_mecanico',
            'USER'      => 'root',
            'PASSWORD'  => '12345',
            'CHARSET'   => 'utf8mb4',
        ],
        'test' => [
            'HOST_NAME' => '127.0.0.1',
            'PORT'      => '3306',
            'DATA_BASE' => 'taller_mecanico',
            'USER'      => 'root',
            'PASSWORD'  => '12345',
            'CHARSET'   => 'utf8mb4',
        ],
        'prod' => [
            'HOST_NAME' => 'mysql-olimac-taller.alwaysdata.net',
            'PORT'      => '3306',
            'DATA_BASE' => 'olimac-taller_mecanico',
            'USER'      => 'olimac-taller',
            'PASSWORD'  => '',
            'CHARSET'   => 'utf8mb4',
        ],
    ];

    private static function cargarEnv(): void
    {
        if (self::$envCargado) {
            return;
        }
        self::$envCargado = true;

        $candidatos = [
            dirname(__DIR__, 3) . DIRECTORY_SEPARATOR . '.env',
            dirname(__DIR__, 2) . DIRECTORY_SEPARATOR . '.env',
            dirname(__DIR__) . DIRECTORY_SEPARATOR . '.env',
        ];

        foreach ($candidatos as $ruta) {
            if (!is_file($ruta) || !is_readable($ruta)) {
                continue;
            }
            $lineas = file($ruta, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
            if ($lineas === false) {
                continue;
            }
            foreach ($lineas as $linea) {
                $linea = trim($linea);
                if ($linea === '' || str_starts_with($linea, '#') || !str_contains($linea, '=')) {
                    continue;
                }
                [$clave, $valor] = explode('=', $linea, 2);
                $clave = trim($clave);
                $valor = trim($valor);
                if ($clave === '') {
                    continue;
                }
                if (
                    (str_starts_with($valor, '"') && str_ends_with($valor, '"'))
                    || (str_starts_with($valor, "'") && str_ends_with($valor, "'"))
                ) {
                    $valor = substr($valor, 1, -1);
                }
                if (getenv($clave) === false) {
                    putenv($clave . '=' . $valor);
                    $_ENV[$clave] = $valor;
                }
            }
            break;
        }
    }

    private static function env(string $key, ?string $default = null): ?string
    {
        self::cargarEnv();
        $valor = getenv($key);
        if ($valor === false || $valor === '') {
            $valor = $_ENV[$key] ?? null;
        }
        if ($valor === null || $valor === '') {
            return $default;
        }
        return (string) $valor;
    }

    private static function detectarEntorno(): string
    {
        $forzado = strtolower((string) (self::env('OLIMAC_APP_ENV') ?? self::env('APP_ENV') ?? ''));
        if (in_array($forzado, ['dev', 'test', 'prod'], true)) {
            return $forzado;
        }

        $hostHttp = strtolower((string) ($_SERVER['HTTP_HOST'] ?? $_SERVER['SERVER_NAME'] ?? ''));
        if (
            $hostHttp !== ''
            && !str_contains($hostHttp, 'localhost')
            && !str_contains($hostHttp, '127.0.0.1')
        ) {
            return 'prod';
        }

        return 'dev';
    }

    public static function getConfig(): array
    {
        $env = self::detectarEntorno();
        $base = self::CONFIG[$env]
            ?? throw new RuntimeException("Entorno de ejecución no válido: {$env}");

        return [
            'HOST_NAME' => (string) (self::env('OLIMAC_DB_HOST', $base['HOST_NAME']) ?? $base['HOST_NAME']),
            'PORT'      => (string) (self::env('OLIMAC_DB_PORT', $base['PORT']) ?? $base['PORT']),
            'DATA_BASE' => (string) (self::env('OLIMAC_DB_NAME', $base['DATA_BASE']) ?? $base['DATA_BASE']),
            'USER'      => (string) (self::env('OLIMAC_DB_USER', $base['USER']) ?? $base['USER']),
            'PASSWORD'  => (string) (self::env('OLIMAC_DB_PASSWORD', $base['PASSWORD']) ?? $base['PASSWORD']),
            'CHARSET'   => (string) (self::env('OLIMAC_DB_CHARSET', $base['CHARSET']) ?? $base['CHARSET']),
        ];
    }

    public static function get(string $key): string
    {
        $config = self::getConfig();

        return $config[$key]
            ?? throw new RuntimeException("Parámetro de conexión no encontrado: {$key}");
    }
}
