<?php
declare(strict_types=1);

namespace panther\integracion;

use RuntimeException;

class ClarisaAPI
{
    private const URL_LOGIN =
        'https://pru.clarisacloud.com:8443/seguridad/rest/api/v1/login/';

    private const URL_FACTURA =
        'https://pru.clarisacloud.com:8443/api/factura/rest/v1/factura/nacional';

    // Autenticacion en Clarisa
    public static function login(
        string $usuario,
        string $contrasenia
    ): array
    {
        $datos = [
            'usuario' => $usuario,
            'contrasenia' => $contrasenia
        ];

        $curl = curl_init(self::URL_LOGIN);

        curl_setopt_array($curl, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_POST => true,
            CURLOPT_HTTPHEADER => [
                'Content-Type: application/json',
                'Accept: application/json'
            ],
            CURLOPT_POSTFIELDS => json_encode($datos),
            CURLOPT_CONNECTTIMEOUT => 15,
            CURLOPT_TIMEOUT => 30,
            CURLOPT_SSL_VERIFYPEER => true,
            CURLOPT_SSL_VERIFYHOST => 2
        ]);

        $respuesta = curl_exec($curl);

        $codigoHTTP = curl_getinfo(
            $curl, CURLINFO_HTTP_CODE
        );

        $error = curl_error($curl);

        curl_close($curl);

        if ($respuesta === false) {
            throw new RuntimeException(
                'Error de conexion con Clarisa: ' . $error
            );
        }

        $resultado = json_decode($respuesta, true);

        if (!is_array($resultado)) {
            throw new RuntimeException(
                'Respuesta invalida de Clarisa.'
            );
        }

        if ($codigoHTTP !== 200 ||
            empty($resultado['success']) ||
            empty($resultado['data']['token'])) {

            throw new RuntimeException(
                $resultado['textResponse'] ??
                'Error de autenticacion en Clarisa.'
            );
        }

        return $resultado['data'];
    }

    // Enviar factura electronica a Clarisa
    public static function enviarFactura(
        string $token,
        array $factura
    ): array
    {
        $curl = curl_init(self::URL_FACTURA);

        curl_setopt_array($curl, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_POST => true,

            CURLOPT_HTTPHEADER => [
                'Content-Type: application/json',
                'Accept: application/json',
                'Authorization: ' . $token
            ],

            CURLOPT_POSTFIELDS => json_encode(
                $factura,
                JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR
            ),

            CURLOPT_CONNECTTIMEOUT => 15,
            CURLOPT_TIMEOUT => 60,
            CURLOPT_SSL_VERIFYPEER => true,
            CURLOPT_SSL_VERIFYHOST => 2
        ]);

        $respuesta = curl_exec($curl);

        $codigoHTTP = curl_getinfo(
            $curl, CURLINFO_HTTP_CODE
        );

        $error = curl_error($curl);

        curl_close($curl);

        if ($respuesta === false) {
            throw new RuntimeException(
                'Error de conexion con Clarisa: ' . $error
            );
        }

        $resultado = json_decode($respuesta, true);

        if (!is_array($resultado)) {
            throw new RuntimeException(
                'Respuesta invalida de Clarisa.'
            );
        }

        return [
            'codigoHTTP' => $codigoHTTP,
            'respuesta' => $resultado
        ];
    }
}