# Instalación de la base de datos

El instalador principal es `services_mechanic_install.sql`. Este archivo crea
la base de datos `services_mechanic` con las tablas `j4rol`, `j4user`, `person`
y `clientes`, además del trigger que limita los identificadores públicos
de los clientes.

El instalador no contiene registros iniciales ni ejecuta instrucciones sobre
la base de datos `panther`.

El archivo `services_mechanic_clients.sql` permite instalar el módulo de
clientes en una base de datos `services_mechanic` que ya cuente con las
tablas de seguridad de Panther.

## Importación desde phpMyAdmin

1. Ingresar a phpMyAdmin con un usuario que tenga permisos para crear
   bases de datos y tablas.
2. Abrir la pestaña **Importar** desde la página principal.
3. Seleccionar el archivo `services_mechanic_install.sql`.
4. Mantener el formato SQL y ejecutar la importación.
5. Comprobar que se haya creado la base de datos `services_mechanic`
   con las tablas `j4rol`, `j4user`, `person` y `clientes`, junto con
   el trigger `trg_clientes_limite_id`.
6. Configurar `PANTHER_DB_NAME=services_mechanic`.
7. Crear el usuario administrador local y reiniciar Apache.

Si el proveedor de alojamiento no permite ejecutar `CREATE DATABASE`,
se debe crear la base de datos manualmente con la intercalación
`utf8mb4_unicode_ci`, seleccionarla y ejecutar el script desde la
instrucción `CREATE TABLE j4rol` en adelante.

## Administrador de desarrollo

Las contraseñas y los tokens de acceso no deben almacenarse en los
archivos del proyecto.

Para crear un administrador local, se puede generar el hash de la
contraseña y el token mediante PHP de XAMPP. El hash debe utilizar
el mismo algoritmo empleado por `UserAction::encrytPassword()`.

Desde PowerShell:

```powershell
$securePassword = Read-Host 'Contrasena del administrador de desarrollo' -AsSecureString
$passwordPointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePassword)

try {
    $plainPassword = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($passwordPointer)
    $passwordHash = $plainPassword | & 'C:\xampp\php\php.exe' -r '$value = rtrim(stream_get_contents(STDIN), "\r\n"); echo password_hash($value, PASSWORD_BCRYPT);'
} finally {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($passwordPointer)
    $plainPassword = $null
}

$apiToken = & 'C:\xampp\php\php.exe' -r 'echo bin2hex(random_bytes(16));'
```

En phpMyAdmin se crea primero el rol de desarrollo:

```sql
INSERT INTO j4rol (name, description)
VALUES ('ADMIN_DEV', 'Administrador local de desarrollo');

SELECT id FROM j4rol
WHERE name = 'ADMIN_DEV' AND dateDelete IS NULL;
```

Con el identificador del rol se registra el usuario, reemplazando los
marcadores por los valores generados localmente:

```sql
INSERT INTO j4user (`user`, `password`, `keyAPI`, `roles`)
VALUES (
    '<USUARIO_LOCAL>',
    '<HASH_PASSWORD>',
    '<TOKEN_ALEATORIO>',
    <ID_ROL>
);
```

La función `password_hash()` genera un valor diferente en cada ejecución.
Panther verifica la contraseña mediante `password_verify()` y utiliza
la clave API para autenticar las solicitudes protegidas.

El token se envía mediante la cabecera:

```text
Authorization: Bearer <token>
```

Una vez creado el usuario, se recomienda eliminar las variables sensibles
de la sesión de PowerShell:

```powershell
$securePassword = $null
$passwordHash = $null
$apiToken = $null
```

Los valores reales no deben incluirse en el repositorio, capturas de
pantalla ni documentos compartidos.

## Instalación incremental de Repuestos

El archivo `services_mechanic_repuestos.sql` agrega la tabla `repuestos`
a una base de datos `services_mechanic` existente.

Este script no elimina ni reconstruye otras tablas y tampoco contiene
registros iniciales.

Para instalarlo:

1. Abrir la base de datos `services_mechanic` en phpMyAdmin.
2. Seleccionar la pestaña **Importar**.
3. Elegir el archivo `services_mechanic_repuestos.sql`.
4. Ejecutar la importación en formato SQL.
5. Comprobar que exista la tabla `repuestos` y el trigger
   `trg_repuestos_limite_id`.

La eliminación desde Panther permanece bloqueada hasta que el módulo
Servicios defina una relación verificable con `repuestos.id_repuesto`.

Consulte el contrato en `../rest/docs/repuestos-api.md`.

## Instalación incremental de Solicitudes de información

El módulo de solicitudes permite recibir la información de los talleres
interesados en Services Mechanic mediante el formulario disponible en
la página principal.

Las solicitudes se almacenan en la base de datos y pueden consultarse
desde la sección **Solicitudes** del panel administrativo.

Para instalar este módulo se utiliza el archivo:

`services_mechanic_solicitudes.sql`

El script crea las siguientes tablas:

- `solicitudes_informacion`: almacena los datos enviados desde el formulario.
- `solicitudes_control_automatizacion`: controla la frecuencia de los envíos.
- `solicitudes_deduplicacion`: evita el registro de solicitudes repetidas.

También se crean dos triggers encargados de controlar el estado inicial
y las transiciones de las solicitudes.

El script es compatible con MariaDB 10.4.32, no elimina las tablas
existentes y no contiene datos de ejemplo.

### Verificación previa

La tabla `solicitudes_informacion` se relaciona con `j4user` mediante
el campo `actualizada_por`, que identifica al administrador encargado
de actualizar el estado de una solicitud.

Antes de realizar la importación, se debe comprobar la estructura
de la tabla `j4user`:

```sql
USE `services_mechanic`;

SHOW CREATE TABLE `j4user`;
SHOW COLUMNS FROM `j4user` LIKE 'id';
```

El campo `id` debe ser de tipo `INT UNSIGNED`, no admitir valores nulos
y corresponder a la clave primaria de la tabla.

Si la estructura es diferente, se debe revisar la compatibilidad del
esquema antes de ejecutar el instalador.

### Importación desde phpMyAdmin

1. Realizar una copia de seguridad de la base de datos `services_mechanic`.
2. Verificar la estructura de la tabla `j4user`.
3. Seleccionar la base de datos `services_mechanic`.
4. Abrir la pestaña **Importar**.
5. Seleccionar `services_mechanic_solicitudes.sql`.
6. Mantener el formato SQL y ejecutar la importación.
7. Comprobar que existan las tres tablas y los dos triggers del módulo.

El script puede ejecutarse nuevamente sin generar tablas, índices
o triggers duplicados cuando la instalación existente es compatible.

### Verificación de la instalación

```sql
USE `services_mechanic`;

SHOW CREATE TABLE `solicitudes_informacion`;
SHOW CREATE TABLE `solicitudes_control_automatizacion`;
SHOW CREATE TABLE `solicitudes_deduplicacion`;

SHOW INDEX FROM `solicitudes_informacion`;
SHOW TRIGGERS LIKE 'solicitudes_informacion';

SELECT COUNT(*) AS solicitudes
FROM `solicitudes_informacion`;
```

En una instalación nueva, la última consulta debe devolver cero registros.

Los triggers correspondientes al módulo son:

- `trg_solicitudes_estado_inicial`
- `trg_solicitudes_cambio_estado`

### Configuración en Apache

El módulo utiliza una clave privada para controlar los envíos repetidos
y limitar las solicitudes automatizadas.

Esta clave debe configurarse mediante la variable de entorno:

`PANTHER_SOLICITUDES_HMAC_SECRET`

Para generar una clave aleatoria de 32 bytes desde PowerShell:

```powershell
$bytes = New-Object byte[] 32
$rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()

try {
    $rng.GetBytes($bytes)
} finally {
    $rng.Dispose()
}

'base64:' + [Convert]::ToBase64String($bytes)
```

El valor generado debe configurarse en el archivo:

```text
C:\xampp\apache\conf\extra\httpd-xampp.conf
```

Agregar la siguiente instrucción, reemplazando el marcador por el valor
generado:

```apache
SetEnv PANTHER_SOLICITUDES_HMAC_SECRET "base64:<CLAVE_GENERADA>"
```

Si la variable ya está configurada, se debe evitar crear una segunda
definición.

Guardar el archivo y verificar la configuración de Apache:

```powershell
& "C:\xampp\apache\bin\httpd.exe" -t
```

Si el resultado es `Syntax OK`, reiniciar Apache desde el panel de
control de XAMPP.

La clave debe permanecer en la configuración local del servidor.
No debe incluirse en los archivos PHP ni subirse al repositorio.

Sin esta configuración, el formulario no podrá registrar solicitudes.

Por defecto, el módulo permite el acceso administrativo al rol
`ADMIN_DEV`. Si la instalación utiliza otro nombre de rol, puede
configurarse mediante `PANTHER_ADMIN_ROLE_NAMES`.

### Funcionamiento del módulo

El visitante puede diligenciar el formulario de solicitud de información
sin necesidad de iniciar sesión.

Una vez recibido el formulario, Panther valida los datos y registra
la solicitud con el estado inicial `NUEVA`.

Desde el panel administrativo se pueden consultar las solicitudes,
realizar búsquedas, visualizar los datos completos y actualizar su estado.

Los estados disponibles son:

- `NUEVA`: solicitud recién registrada.
- `EN_GESTION`: solicitud que está siendo atendida.
- `ATENDIDA`: gestión finalizada.
- `DESCARTADA`: solicitud cerrada sin continuar su gestión.

Las solicitudes atendidas o descartadas no admiten nuevos cambios
de estado.

### Recursos REST

| Método | Recurso | Descripción |
|--------|---------|-------------|
| POST | `/solicitudes` | Registrar una solicitud pública. |
| GET | `/solicitudes` | Consultar y buscar solicitudes. |
| GET | `/solicitudes/{id}` | Consultar el detalle de una solicitud. |
| PUT | `/solicitudes/{id}` | Actualizar el estado de una solicitud. |

Las operaciones de consulta y actualización requieren autenticación
y autorización administrativa mediante Panther.

El módulo no permite eliminar solicitudes desde la interfaz.

### Prueba de funcionamiento

1. Iniciar Apache y MySQL desde XAMPP.
2. Abrir `http://localhost/services-mechanic/`.
3. Diligenciar el formulario **Solicitar información** con datos de prueba.
4. Enviar el formulario y comprobar el mensaje de confirmación.
5. Iniciar sesión con el usuario administrador.
6. Seleccionar la opción **Solicitudes** del menú.
7. Verificar que aparezca el registro enviado.
8. Abrir el detalle y cambiar su estado a **En gestión**.
9. Comprobar en phpMyAdmin que el cambio se haya almacenado correctamente.

Las tablas auxiliares utilizan huellas HMAC-SHA-256 para controlar los
envíos sin almacenar la dirección IP en texto claro. La limpieza de
los registros auxiliares expirados debe gestionarse desde la aplicación
o la infraestructura del servidor.

Para instalaciones en otros equipos o servidores, se debe configurar
una clave privada propia antes de habilitar el formulario.