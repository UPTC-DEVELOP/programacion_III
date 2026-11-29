# Importar países, estados y ciudades

En phpMyAdmin, selecciona la misma base de datos configurada en `rest/cxn/LoginMysql.php` e importa estos archivos en este orden:

1. `countries.sql`
2. `states.sql`
3. `cities.sql`

Importa primero `database/panther.sql` si la base de datos aún no tiene las tablas base. Después de importar las tres tablas de ubicación, inicia la API: su migración agrega `person.city_id` y la clave foránea hacia `tbl_cities`.

El formulario de clientes usa la API `locations/` para cargar países, estados y ciudades en cascada. Las personas existentes conservan la dirección registrada y pueden seguir sin una ciudad asignada.
