# panther

English
Panther Framework PHP-OO is an API to create restful microservices for web applications, based on PHP

Español
Framework Panther PHP-OO es un API para crear microservicios tipo restful para aplicaciones web, basado en PHP

## Base de datos

Para una instalación nueva, cree la base de datos `panther` e importe `database/panther.sql`.
En instalaciones existentes, la API aplica automáticamente las modificaciones de esquema
al abrir la primera conexión a la base de datos. Los campos nuevos de las personas quedan
en `NULL` para registros antiguos que no tienen esa información; los datos existentes se conservan.
La migración también crea `cargos`, `especialidades` y `tecnicos`, incluidas sus relaciones.
El usuario de MySQL configurado en `LoginMysql.php` necesita permisos para crear y modificar tablas.

## Técnicos

El panel `../tecnicos.html` usa la API autenticada para consultar y guardar técnicos:

- `GET /tecnicos/` y `GET /tecnicos/{id}` consultan registros.
- `POST /tecnicos/` crea y `PUT /tecnicos/{id}` actualiza.
- `DELETE /tecnicos/{id}` cambia el estado a `Inactivo`.
- `GET /cargos/` y `GET /especialidades/` cargan las opciones disponibles en los selectores.

La cédula, nombres, apellidos, cargo y fecha de ingreso son obligatorios; teléfono y especialidad son opcionales.

## Vehículos

La tabla `vehiculos` guarda placa, marca, modelo, año y el propietario vinculado a `person`.
En instalaciones existentes se crea automáticamente con la migración de Panther.
El recurso requiere autenticación y permite consultar, registrar, actualizar y eliminar:

- `GET /vehiculos/` y `GET /vehiculos/{id}` consultan vehículos.
- `POST /vehiculos/` crea y `PUT /vehiculos/{id}` actualiza.
- `DELETE /vehiculos/{id}` marca `dateDelete` para eliminarlo suavemente.

El cuerpo de creación y actualización usa `placa`, `marca`, `modelo`, `anio` y `person_id`.
