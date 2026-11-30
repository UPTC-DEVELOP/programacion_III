<?php

header('Content-Type: text/plain');

if (!function_exists('curl_init')) {
    exit('cURL no esta disponible.');
}

$ch = curl_init(
    'https://pru.clarisacloud.com:8443/seguridad/rest/api/v1/login/'
);

curl_setopt_array($ch, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_CONNECTTIMEOUT => 10,
    CURLOPT_TIMEOUT => 15,
    CURLOPT_SSL_VERIFYPEER => true,
    CURLOPT_SSL_VERIFYHOST => 2
]);

curl_exec($ch);

echo 'Codigo HTTP: ' . curl_getinfo($ch, CURLINFO_HTTP_CODE);
echo "\nError cURL: " . curl_error($ch);
echo "\nNumero de error: " . curl_errno($ch);

curl_close($ch);