# API REST Panther — Servi-Auto

## Alcance

Este documento describe los recursos REST de `panther-api`, su persistencia en MySQL y las reglas encontradas en los controladores, modelos y consultas. El frontend de `Caso_estudio` consume varios de estos recursos, pero no es el objeto principal de esta referencia.

La API enruta las peticiones a través de `panther-api/index.php`. Apache redirige rutas que no corresponden a archivos o directorios a ese punto de entrada y entrega la ruta en `PATH_INFO`. Los nombres de recursos registrados son `users`, `useraction`, `roles`, `persons`, `facturas`, `Clientes`, `vehiculos`, `repuestos`, `empleados`, `configuraciones` y `servicios`. El recurso `Clientes` está registrado con mayúscula inicial.

Las respuestas JSON tienen la forma:

```json
{
  "state": "OK",
  "code": 200,
  "data": {}
}
```

El parámetro `format=xml` selecciona la vista XML. JSON es el formato predeterminado.

## Módulos

### Autenticación y usuarios

**Descripción general.** `UserAction` administra el inicio de sesión local y el inicio de sesión contra Clarisacloud. Los usuarios autenticados reciben una `keyAPI`, que se envía en el encabezado `Authorization` para los recursos protegidos. `Users` administra las cuentas y el cambio de contraseña local.

**Modelo de datos (`j4user`).** Los tipos PHP son los utilizados por las propiedades o valores que reciben los controladores; la mayoría de los campos heredados no tienen una declaración PHP estricta.

| Campo | Tipo de dato | Requerido | Validaciones | Descripción |
|---|---|---:|---|---|
| `id` | PHP `mixed`; DB `INT(11)` | Sí | Clave primaria autoincremental | Identificador. |
| `user` | PHP `string`; DB `VARCHAR(254)` | Sí | Único en la base de datos | Nombre de usuario. |
| `password` | PHP `string`; DB `VARCHAR(128)` | Sí | El cambio de contraseña local exige al menos 8 caracteres; el login verifica el hash con `password_verify`. El controlador de creación no aplica esa longitud antes de hashear. Se almacena con `password_hash`/bcrypt. | Hash de contraseña local. |
| `keyAPI` | PHP `string`; DB `VARCHAR(60)` | Sí | Se busca contra el encabezado `Authorization`; la clave generada por Panther es una cadena hexadecimal. | Credencial de acceso a la API. |
| `roles` | PHP `mixed`/entero en consultas; DB `INT(30)` | Sí | La configuración financiera exige el valor `1` para administrador. | ID del rol. |
| `dateDelete` | PHP `?string`; DB `TIMESTAMP NULL` | No | `NULL` significa activo; se usa para baja lógica. | Marca de baja. |
| `token_clarisa` | PHP `?string`; DB `TEXT NULL` | No | Lo crea el flujo de inicio de sesión de Clarisacloud. | Token externo asociado a la cuenta. |
| `fecha_expedicion_token` | PHP fecha/hora; DB `TIMESTAMP NULL` | No | Debe poder obtenerse del inicio de sesión o de los claims JWT. | Emisión del token externo. |
| `fecha_expiracion` | PHP fecha/hora; DB `DATETIME NULL` | No | El inicio de sesión externo exige una expiración posterior a la emisión; se comprueba al emitir facturas. | Vencimiento del token externo. |
| `creado_en` | PHP fecha/hora; DB `TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP` | No | Valor por defecto de la base de datos. | Fecha de creación. |

El flujo de inicio de sesión de Clarisacloud crea o actualiza el usuario local asociado y asigna el rol `user` encontrado en `j4rol`. El token API local se genera independientemente del token externo.

### Roles

**Descripción general.** `Roles` es un CRUD genérico para los roles almacenados en `j4rol`.

| Campo | Tipo de dato | Requerido | Validaciones | Descripción |
|---|---|---:|---|---|
| `id` | PHP `mixed`; DB `INT(11)` | Sí | Clave primaria autoincremental. | Identificador. |
| `name` | PHP `mixed`; DB `VARCHAR(30)` | Sí | No hay validación de longitud en el controlador; se aplica el límite de la columna. | Nombre del rol. |
| `description` | PHP `mixed`; DB `VARCHAR(200)` | Sí | No hay validación de longitud en el controlador; se aplica el límite de la columna. | Descripción. |
| `dateDelete` | DB `DATETIME NULL` | No | La baja lógica la escribe el CRUD genérico. | Marca de baja. |

### Personas

**Descripción general.** `Persons` expone el CRUD heredado de `Request` para la tabla legada `person`.

| Campo | Tipo de dato | Requerido | Validaciones | Descripción |
|---|---|---:|---|---|
| `id` | PHP `mixed`; DB `INT(11)` | Sí | Clave primaria autoincremental. | Identificador. |
| `name` | PHP `mixed`; DB `VARCHAR(30)` | Sí | Límite aplicado por la base de datos. | Nombre. |
| `lastName` | PHP `mixed`; DB `VARCHAR(30)` | Sí | Límite aplicado por la base de datos. | Apellido. |
| `phone` | PHP `mixed`; DB `INT(10)` | Sí | Debe poder convertirse al tipo entero de la columna. | Teléfono. |
| `dateDelete` | DB `DATETIME NULL` | No | Baja lógica mediante el CRUD genérico. | Marca de baja. |

### Clientes

**Descripción general.** `Clientes` gestiona los clientes. Sus operaciones de creación, actualización, consulta y eliminación usan el CRUD genérico y la tabla `cliente`.

| Campo | Tipo de dato | Requerido | Validaciones | Descripción |
|---|---|---:|---|---|
| `id` | PHP `mixed`; DB `INT(11)` | Sí | Clave primaria autoincremental. | Identificador. |
| `nombres` | PHP `mixed`; DB `VARCHAR(40)` | Sí | Sin validación de negocio adicional en el controlador; límite de columna. | Nombres. |
| `apellidos` | PHP `mixed`; DB `VARCHAR(40)` | Sí | Límite de columna. | Apellidos. |
| `tipo_identificacion` | PHP `mixed`; DB `ENUM` | Sí | `Cédula de ciudadanía`, `Cédula de extranjería`, `Pasaporte`, `NIT`. | Tipo de documento. |
| `numero_identificacion` | PHP `mixed`; DB `VARCHAR(20)` | Sí | Límite de columna; no se comprueba unicidad en el SQL de la tabla. | Número de documento. |
| `correo` | PHP `mixed`; DB `VARCHAR(100)` | Sí | Límite de columna; el controlador no valida formato de correo. | Correo electrónico. |
| `direccion` | PHP `mixed`; DB `VARCHAR(80)` | Sí | Límite de columna. | Dirección. |
| `telefono` | PHP `mixed`; DB `VARCHAR(15)` | Sí | Límite de columna. | Teléfono. |
| `fecha_registro` | DB `TIMESTAMP DEFAULT CURRENT_TIMESTAMP` | Sí | Asignado por SQL en la inserción del CRUD. | Fecha de registro. |
| `dateDelete` | DB `DATETIME NULL` | No | Baja lógica. | Marca de baja. |

### Vehículos

**Descripción general.** `Vehiculos` gestiona los vehículos y su propietario. El acceso es mediante CRUD genérico.

| Campo | Tipo de dato | Requerido | Validaciones | Descripción |
|---|---|---:|---|---|
| `id` | PHP `mixed`; DB `INT(11)` | Sí | Clave primaria autoincremental. | Identificador. |
| `placa` | PHP `mixed`; DB `VARCHAR(15)` | Sí | Única en la base de datos; máximo 15 caracteres. | Placa del vehículo. |
| `modelo` | PHP `mixed`; DB `VARCHAR(40)` | Sí | Límite de columna. | Modelo. |
| `color` | PHP `mixed`; DB `VARCHAR(25)` | Sí | Límite de columna. | Color. |
| `propietario_id` | PHP `mixed`; DB `INT(11)` | Sí | Clave foránea a `cliente.id`. | Propietario. |
| `fecha_ingreso` | PHP `mixed`; DB `DATE` | Sí | Formato admitido por MySQL. | Fecha de ingreso. |
| `hora_ingreso` | PHP `mixed`; DB `TIME` | Sí | Formato admitido por MySQL. | Hora de ingreso. |
| `dateDelete` | DB `DATETIME NULL` | No | Baja lógica. | Marca de baja. |

### Empleados

**Descripción general.** `Empleados` permite listar empleados activos, consultar por ID o filtrar por estado, además de crear, actualizar y dar de baja mediante el CRUD heredado.

| Campo | Tipo de dato | Requerido | Validaciones | Descripción |
|---|---|---:|---|---|
| `id` | PHP `mixed`; DB `INT(11)` | Sí | Clave primaria autoincremental. | Identificador. |
| `nombres` | PHP `mixed`; DB `VARCHAR(50)` | Sí | Límite de columna. | Nombres. |
| `apellidos` | PHP `mixed`; DB `VARCHAR(50)` | Sí | Límite de columna. | Apellidos. |
| `tipo_identificacion` | PHP `mixed`; DB `ENUM` | Sí | `Cédula de ciudadanía`, `Cédula de extranjería`, `Pasaporte`, `NIT`. | Tipo de documento. |
| `identificacion` | PHP `mixed`; DB `VARCHAR(20)` | Sí | Único junto con `tipo_identificacion`. | Número de documento. |
| `telefono` | PHP `mixed`; DB `VARCHAR(15)` | Sí | Límite de columna. | Teléfono. |
| `direccion` | PHP `mixed`; DB `VARCHAR(100)` | Sí | Límite de columna. | Dirección. |
| `cargo` | PHP `mixed`; DB `VARCHAR(50)` | Sí | Límite de columna. | Cargo. |
| `especialidad` | PHP `mixed`; DB `VARCHAR(100)` | Sí | Límite de columna. | Especialidad. |
| `estado` | PHP `mixed`; DB `ENUM` | Sí | `Disponible`, `Ocupado`, `No disponible`; `Disponible` es el default SQL. El filtro GET acepta estos estados en forma normalizada. | Estado laboral. |
| `fecha_registro` | DB `TIMESTAMP DEFAULT CURRENT_TIMESTAMP` | Sí | Asignado por SQL. | Fecha de registro. |
| `dateDelete` | DB `DATETIME NULL` | No | Baja lógica. | Marca de baja. |

### Repuestos

**Descripción general.** `Repuestos` administra el catálogo de repuestos. El controlador enlaza los campos al CRUD genérico; el modelo incluye funciones de cálculo de precio, subtotal y rango de stock, pero el controlador CRUD no las ejecuta para validar las operaciones.

| Campo | Tipo de dato | Requerido | Validaciones | Descripción |
|---|---|---:|---|---|
| `id` | PHP `mixed`; DB `INT(11)` | Sí | Clave primaria autoincremental. | Identificador. |
| `referencia` | PHP `mixed`; DB `VARCHAR(50)` | Sí | Única; máximo 50 caracteres. | Referencia de catálogo. |
| `descripcion` | PHP `mixed`; DB `VARCHAR(255)` | Sí | Límite de columna. | Descripción. |
| `marca` | PHP `mixed`; DB `VARCHAR(50)` | Sí | Límite de columna. | Marca. |
| `precio_unitario` | PHP `float` en cálculos; DB `DECIMAL(12,2)` | Sí | `calcularPrecioUnitario` limita la base a cero o más y redondea a dos decimales; no es invocado por el CRUD. | Precio unitario. |
| `stock_actual` | PHP `int` en cálculos; DB `INT(11) DEFAULT 0` | Sí | `validarRangoStock` comprueba no negativo y que no supere el máximo; no es invocado por el CRUD. | Existencias actuales. |
| `stock_minimo` | PHP `int` en cálculos; DB `INT(11) DEFAULT 0` | Sí | El método de rango exige valor no negativo y no superior al máximo; no es invocado por el CRUD. | Umbral mínimo. |
| `stock_maximo` | PHP `int` en cálculos; DB `INT(11) DEFAULT 100` | Sí | El método de rango exige que sea al menos el mínimo; no es invocado por el CRUD. | Límite de existencias. |
| `fecha_registro` | DB `TIMESTAMP DEFAULT CURRENT_TIMESTAMP` | Sí | Asignado por SQL. | Fecha de registro. |
| `dateDelete` | DB `DATETIME NULL` | No | Baja lógica. | Marca de baja. |

### Configuración financiera

**Descripción general.** `Configuraciones` lista configuraciones activas y permite crearlas o actualizarlas solo a un usuario cuyo rol tenga ID `1`. Los cálculos de IVA, utilidad y servicio se encuentran en `Configuracion`.

| Campo | Tipo de dato | Requerido | Validaciones | Descripción |
|---|---|---:|---|---|
| `id` | PHP `?int`; DB `INT(11)` | Sí | Clave primaria autoincremental. | Identificador. |
| `iva` | PHP `float`; DB `DECIMAL(5,2) DEFAULT 19.00` | Sí | Obligatorio y numérico; valores permitidos: `15` o `19`. | Porcentaje de IVA. |
| `valor_mano_obra` | PHP `float`; DB `DECIMAL(12,2) DEFAULT 0.00` | Sí | Obligatorio, numérico y no negativo. | Tarifa de mano de obra. |
| `porcentaje_utilidad` | PHP `float`; DB `DECIMAL(5,2) DEFAULT 0.00` | Sí | Obligatorio, numérico y no negativo. | Porcentaje de utilidad. |
| `fecha_actualizacion` | PHP `?string`; DB `TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP` | Sí | Actualizado por MySQL. | Fecha de actualización. |
| `dateDelete` | PHP `?string`; DB `DATETIME NULL` | No | Las consultas de configuración activa filtran valores no nulos. | Marca de baja. |

### Servicios y repuestos asociados

**Descripción general.** `Servicios` gestiona órdenes de trabajo y sus repuestos asociados. El modelo calcula el costo de mano de obra como horas por tarifa y suma los repuestos. Al completar un servicio, su facturación queda disponible; las facturas pueden enlazar servicios finalizados y disponibles.

**Campos de `servicio`:**

| Campo | Tipo de dato | Requerido | Validaciones | Descripción |
|---|---|---:|---|---|
| `id` | PHP `?int`; DB `INT(11)` | Sí | Clave primaria autoincremental. | Identificador. |
| `cliente_id` | PHP `int`; DB `INT(11)` | Sí | FK a `cliente.id`. | Cliente asociado. |
| `vehiculo_id` | PHP `int`; DB `INT(11)` | Sí | FK a `vehiculo.id`. | Vehículo asociado. |
| `empleado_id` | PHP `int`; DB `INT(11)` | Sí | FK a `empleado.id`. | Empleado asociado. |
| `configuracion_id` | PHP `?int`; DB `INT(11) NULL` | No | FK a `configuracion.id`, `ON DELETE SET NULL`. | Configuración asociada, si existe. |
| `estado` | PHP `string`; DB `ENUM DEFAULT 'Pendiente'` | Sí | `Pendiente`, `En proceso`, `Finalizado`. La base de datos impone el `ENUM`. | Estado de ejecución. |
| `estado_facturacion` | PHP `string`; DB `ENUM DEFAULT 'No disponible'` | Sí | `No disponible`, `Disponible`, `Facturado`. No se acepta un estado de negocio distinto al previsto por la columna. | Estado de facturación. |
| `descripcion` | PHP `string`; DB `TEXT` | Sí | El setter recorta espacios; no define máximo de longitud. | Descripción del trabajo. |
| `horas_empleadas` | PHP `float`; DB `DECIMAL(6,2) DEFAULT 0.00` | Sí | El setter redondea a dos decimales; el cálculo limita valores negativos a cero. | Horas para cálculo de mano de obra. |
| `valor_mano_obra` | PHP `float`; DB `DECIMAL(12,2) DEFAULT 0.00` | Sí | El setter redondea a dos decimales; el cálculo limita valores negativos a cero. | Tarifa por hora. |
| `fecha_inicio` | PHP `string`; DB `DATE` | Sí | Se recortan espacios; el formato final lo valida MySQL. | Inicio del servicio. |
| `fecha_estimada_fin` | PHP `string`; DB `DATE` | Sí | Se recortan espacios; el formato final lo valida MySQL. | Fecha estimada de finalización. |
| `prioridad` | PHP `string`; DB `ENUM DEFAULT 'Media'` | Sí | `Baja`, `Media`, `Alta`, `Urgente`, conforme al esquema. | Prioridad. |
| `observaciones` | PHP `?string`; DB `TEXT NULL` | No | Se recortan espacios cuando no es `NULL`. | Notas adicionales. |
| `fecha_registro` | PHP `?string`; DB `TIMESTAMP DEFAULT CURRENT_TIMESTAMP` | Sí | Asignado por SQL. | Fecha de creación. |
| `dateDelete` | PHP `?string`; DB `DATETIME NULL` | No | Baja lógica. | Marca de baja. |

**Campos de `servicio_repuesto`:**

| Campo | Tipo de dato | Requerido | Validaciones | Descripción |
|---|---|---:|---|---|
| `servicio_id` | PHP `int`; DB `INT(11)` | Sí | PK compuesta y FK a `servicio.id`; eliminación del servicio elimina la asociación. | Servicio. |
| `repuesto_id` | PHP `int`; DB `INT(11)` | Sí | PK compuesta y FK a `repuesto.id`. | Repuesto utilizado. |
| `cantidad` | PHP `int`; DB `INT(11) DEFAULT 1` | Sí | El modelo convierte a entero; el esquema no define `CHECK` de positividad. | Unidades utilizadas. |
| `precio_unitario` | PHP `float`; DB `DECIMAL(12,2) DEFAULT 0.00` | Sí | El modelo convierte y redondea a dos decimales. | Precio capturado para el servicio. |

### Facturas y detalle

**Descripción general.** `Facturas` lista facturas, guarda un encabezado y sus líneas en Panther y, según la acción, puede solicitar su emisión a Clarisacloud. El modelo `Factura` valida y calcula importes en el servidor. El guardado del encabezado, detalle y actualización de los servicios enlazados se realiza en una transacción.

**Campos de `factura`:**

| Campo | Tipo de dato | Requerido | Validaciones | Descripción |
|---|---|---:|---|---|
| `id` | PHP `?int`; DB `INT(11)` | Sí | Clave primaria autoincremental. | Identificador. |
| `cliente_id` | PHP `int`; DB `INT(11) NULL` | En solicitudes de factura: sí | Debe corresponder a un cliente activo. FK permite `NULL` al borrar el cliente. | Cliente facturado. |
| `nit_emisor` | PHP `string`; DB `VARCHAR(20) NULL` | En solicitudes: sí | Máximo 20; solo dígitos. | NIT del emisor sin dígito verificador. |
| `numero_resolucion` | PHP `string`; DB `VARCHAR(30) NULL` | En solicitudes: sí | Máximo 30; no vacío. | Resolución de facturación. |
| `numero_documento_comercial` | PHP `string`; DB `VARCHAR(40) NULL` | En solicitudes: sí | Máximo 40; debe ser único en la tabla. | Número comercial de la factura. |
| `tipo_factura` | PHP `string`; DB `VARCHAR(30) NULL` | En solicitudes: sí | `venta-nacional`, `aiu`, `exportacion`. | Tipo de factura. |
| `fecha` | PHP `string`; DB `DATE NOT NULL` | Sí | Formato exacto `YYYY-MM-DD`. | Fecha de emisión. |
| `fecha_vencimiento` | PHP `string`; DB `DATE NULL` | En solicitudes: sí | `YYYY-MM-DD` y no anterior a `fecha`. | Vencimiento. |
| `medio_pago` | PHP `string`; DB `VARCHAR(20) NULL` | En solicitudes: sí | `efectivo`, `tarjeta-credito`, `tarjeta-debito`. | Medio de pago. |
| `naturaleza_cliente` | PHP `string`; DB `VARCHAR(20) NULL` | En solicitudes: sí | `NATURALES` o `JURIDICAS`. | Naturaleza del cliente para Clarisacloud. |
| `observacion` | PHP `string`; DB `VARCHAR(500) NULL` | No | Máximo 500 caracteres. | Observación general. |
| `tipo_descuento_general` | PHP `string`; DB `VARCHAR(20) NULL` | No | `valor` o `porcentaje`; porcentaje máximo 100. Default de modelo: `valor`. | Tipo del descuento global. |
| `descuento_general_valor` | PHP `float`; DB `DECIMAL(14,2) DEFAULT 0.00` | No | Numérico y no negativo; se limita al subtotal. | Valor o porcentaje solicitado de descuento. |
| `subtotal` | PHP `float`; DB `DECIMAL(14,2) DEFAULT 0.00` | Calculado | Sumatoria de subtotales de líneas; redondeo a dos decimales. | Subtotal antes de descuento general e impuestos. |
| `descuento_lineas` | PHP `float`; DB `DECIMAL(14,2) DEFAULT 0.00` | Calculado | Suma de descuentos de línea. | Descuentos por ítem. |
| `descuento_general` | PHP `float`; DB `DECIMAL(14,2) DEFAULT 0.00` | Calculado | Se limita al subtotal. | Descuento general aplicado. |
| `impuestos` | PHP `float`; DB `DECIMAL(14,2) DEFAULT 0.00` | Calculado | El IVA configurado debe ser válido; los importes se redondean a dos decimales. | Impuestos de las líneas. |
| `total` | PHP `float`; DB `DECIMAL(14,2) NOT NULL` | Calculado | No menor que cero; suma de subtotal menos descuento general más impuestos. | Total. |
| `estado_envio` | PHP `string`; DB `ENUM DEFAULT 'BORRADOR'` | Sí | `BORRADOR`, `PENDIENTE`, `ENVIADA`, `ERROR`. | Estado de emisión. |
| `respuesta_envio` | PHP `?string`; DB `TEXT NULL` | No | Se almacena la respuesta del proveedor o el error de emisión. | Respuesta externa. |
| `fecha_registro` | PHP fecha/hora; DB `TIMESTAMP DEFAULT CURRENT_TIMESTAMP` | Sí | Asignado por SQL. | Fecha de registro. |

**Campos de `factura_detalle`:**

| Campo | Tipo de dato | Requerido | Validaciones | Descripción |
|---|---|---:|---|---|
| `id` | PHP `int`; DB `INT(11)` | Sí | Clave primaria autoincremental. | Identificador de línea. |
| `factura_id` | PHP `int`; DB `INT(11)` | Sí | FK a `factura.id`; al borrar factura se eliminan sus detalles. | Factura. |
| `servicio_id` | PHP `?int`; DB `INT(11) NULL` | No | Si se informa, debe ser entero positivo, único en detalle, pertenecer al mismo cliente de la factura y estar `Finalizado` y `Disponible`. | Servicio enlazado, si aplica. |
| `nombre` | PHP `string`; DB `VARCHAR(120)` | Sí | No vacío; máximo 120 caracteres. | Producto o servicio. |
| `precio_unitario` | PHP `float`; DB `DECIMAL(14,2)` | Sí | Numérico no negativo; debe resultar mayor que cero, salvo que se use precio de referencia. | Precio base por unidad. |
| `precio_referencia` | PHP `float`; DB `DECIMAL(14,2) DEFAULT 0.00` | Sí | Numérico no negativo; puede usarse si el precio unitario es cero. | Precio alternativo de referencia. |
| `cantidad` | PHP `float`; DB `DECIMAL(12,2)` | Sí | Numérica y mayor que cero. | Cantidad facturada. |
| `codigo` | PHP `string`; DB `VARCHAR(40)` | Sí | No vacío; máximo 40 caracteres. | Código del ítem. |
| `unidad` | PHP `string`; DB `VARCHAR(20)` | Sí | `unidad`, `pieza`, `cm`, `m`, `pulgada`, `kg`. | Unidad de venta. |
| `impuesto` | PHP `string`; DB `ENUM` | Sí | `iva-19`, `iva-5`, `excluido`, `exento`. | Tipo de impuesto. |
| `tasa_impuesto` | PHP `float`; DB `DECIMAL(5,2) DEFAULT 0.00` | Sí | Calculada en servidor: IVA configurado para `iva-19`, 5 para `iva-5`, 0 en los demás casos. | Porcentaje aplicado. |
| `descuento_porcentaje` | PHP `float`; DB `DECIMAL(5,2) DEFAULT 0.00` | Sí | Numérico entre 0 y 100. | Porcentaje de descuento de la línea. |
| `descuento_valor` | PHP `float`; DB `DECIMAL(14,2) DEFAULT 0.00` | Sí | Calculado por servidor. | Valor del descuento de línea. |
| `subtotal` | PHP `float`; DB `DECIMAL(14,2)` | Sí | Calculado como precio por cantidad menos descuento. | Subtotal de línea. |
| `valor_impuesto` | PHP `float`; DB `DECIMAL(14,2) DEFAULT 0.00` | Sí | Calculado por servidor. | Impuesto de línea. |
| `total` | PHP `float`; DB `DECIMAL(14,2)` | Sí | Calculado por servidor. | Total de línea. |
| `observacion` | PHP `string`; DB `VARCHAR(300) DEFAULT ''` | No | Máximo 300 caracteres. | Observación de línea. |

## Reglas de negocio y seguridad

- Los recursos CRUD genéricos requieren autenticación mediante el valor de `keyAPI` en `Authorization`. Las operaciones de acceso a base de datos usan PDO y sentencias preparadas en los controladores especializados y en las consultas definidas.
- `POST /useraction/login` valida que `user` y `password` sean cadenas y verifica la contraseña almacenada con `password_verify`.
- `POST /useraction/clarisa-login` valida usuario y contraseña, llama al endpoint de autenticación de Clarisacloud, valida la respuesta y los tiempos de emisión/expiración del token y asocia el token a una cuenta local.
- El cambio de contraseña local requiere `current_password` y `new_password`, mínimo 8 caracteres, una sesión válida, una cuenta local sin `token_clarisa` y verificación de la contraseña actual. El servidor no exige mayúscula, minúscula, número y símbolo, aunque la interfaz web sí aplica esa política antes de enviar.
- Crear o actualizar configuración financiera requiere autenticación y rol `1`. Los tres campos `iva`, `valor_mano_obra` y `porcentaje_utilidad` son obligatorios y numéricos. El IVA solo puede ser 15 o 19; mano de obra y utilidad no pueden ser negativas.
- Empleados: la consulta admite un ID numérico o estados `disponible`, `ocupado`, `no-disponible`, `no_disponible` y `no disponible`. Un parámetro distinto produce 400.
- Servicios: GET filtra registros con `dateDelete IS NULL`, agrega las relaciones de repuestos y devuelve subtotal y total calculados. POST y PUT guardan encabezado y asociaciones de repuestos en una transacción. Al crear, el estado de facturación se deriva del estado de ejecución: finalizado implica disponible; los demás estados implican no disponible. En actualizaciones, un servicio ya facturado conserva ese estado.
- El total del servicio es `horas_empleadas × valor_mano_obra + subtotal de repuestos`. Los setters redondean horas y precios a dos decimales; la fórmula limita componentes negativos a cero.
- Facturas: el cuerpo debe ser un objeto JSON; la acción opcional es `guardar` o `enviar`. El cliente debe existir y estar activo, el número comercial no puede repetirse y se requiere al menos un detalle.
- Los campos enviados para el cálculo de factura no sustituyen los importes calculados por Panther. El servidor calcula descuentos, IVA, subtotal e importes totales.
- Un servicio agregado a una factura debe estar finalizado, disponible para facturación y pertenecer al cliente seleccionado. No se puede incluir el mismo servicio dos veces en una factura. El precio se calcula en Panther con datos persistidos del servicio, no con el precio enviado por el navegador.
- Al guardar una factura con servicios asociados, Panther inserta encabezado y detalle y cambia el servicio a `Facturado` en la misma transacción. La acción `enviar` primero guarda y luego intenta emitir; un rechazo de Clarisacloud queda registrado como `ERROR` sin deshacer la factura guardada.
- La emisión externa solo se permite para facturas en `BORRADOR` o `ERROR` (y, durante el flujo de creación con envío, también `PENDIENTE`). La sesión de Clarisacloud debe estar asociada a la `keyAPI` y no expirada.
- El CRUD genérico implementa eliminación lógica asignando `dateDelete`. El método genérico permite una ruta sin ID que puede aplicar la baja a todos los registros de la tabla configurada; los consumidores deben proporcionar siempre el ID.
- La base de datos impone restricciones adicionales: claves foráneas, claves únicas, campos `NOT NULL` y valores `ENUM`. Los controladores genéricos de clientes, vehículos, repuestos, roles y personas enlazan los campos, pero no implementan validaciones de negocio detalladas en PHP.

## Endpoints (Rutas)

Las rutas asumen la raíz desplegada de `panther-api`; el nombre exacto de recurso debe respetarse según `RESOURCES_URL`. Salvo inicio de sesión, se debe enviar `Authorization: <keyAPI>`.

| Método | Ruta | Descripción | Parámetros |
|---|---|---|---|
| `POST` | `/useraction/login` | Iniciar sesión local. | JSON: `user`, `password`. |
| `POST` | `/useraction/clarisa-login` | Iniciar sesión con Clarisacloud y asociar el token a Panther. | JSON: `usuario`, `contrasenia`. |
| `GET` | `/users` | Listar usuarios mediante CRUD genérico. | Encabezado `Authorization`. |
| `GET` | `/users/{id}` | Consultar usuario. | `id` numérico. |
| `POST` | `/users` | Crear usuario mediante CRUD genérico. | JSON: `user`, `password`, `roles`. |
| `PUT` | `/users/{id}` | Actualizar usuario mediante CRUD genérico. | `id`; JSON: `password`, `roles`. |
| `PUT` | `/users/change-password` | Cambiar contraseña local. | JSON: `current_password`, `new_password`. |
| `DELETE` | `/users/{id}` | Baja lógica de usuario. | `id`. |
| `GET` | `/roles` | Listar roles mediante CRUD genérico. | Encabezado `Authorization`. |
| `GET` | `/roles/{id}` | Consultar rol. | `id`. |
| `POST` | `/roles` | Crear rol. | JSON: `name`, `description`. |
| `PUT` | `/roles/{id}` | Actualizar rol. | `id`; JSON: `name`, `description`. |
| `DELETE` | `/roles/{id}` | Baja lógica de rol. | `id`. |
| `GET` | `/persons` | Listar personas mediante CRUD genérico. | Encabezado `Authorization`. |
| `GET` | `/persons/{id}` | Consultar persona. | `id`. |
| `POST` | `/persons` | Crear persona. | JSON: `name`, `lastName`, `phone`. |
| `PUT` | `/persons/{id}` | Actualizar persona. | `id`; JSON: `name`, `lastName`, `phone`. |
| `DELETE` | `/persons/{id}` | Baja lógica de persona. | `id`. |
| `GET` | `/Clientes` | Listar clientes mediante CRUD genérico. | Encabezado `Authorization`. |
| `GET` | `/Clientes/{id}` | Consultar cliente. | `id`. |
| `POST` | `/Clientes` | Crear cliente. | JSON: campos de cliente salvo `id`, `fecha_registro` y `dateDelete`. |
| `PUT` | `/Clientes/{id}` | Actualizar cliente. | `id`; JSON: campos de cliente editables. |
| `DELETE` | `/Clientes/{id}` | Baja lógica de cliente. | `id`. |
| `GET` | `/vehiculos` | Listar vehículos mediante CRUD genérico. | Encabezado `Authorization`. |
| `GET` | `/vehiculos/{id}` | Consultar vehículo. | `id`. |
| `POST` | `/vehiculos` | Crear vehículo. | JSON: `placa`, `modelo`, `color`, `propietario_id`, `fecha_ingreso`, `hora_ingreso`. |
| `PUT` | `/vehiculos/{id}` | Actualizar vehículo. | `id`; los mismos campos que en creación. |
| `DELETE` | `/vehiculos/{id}` | Baja lógica de vehículo. | `id`. |
| `GET` | `/repuestos` | Listar repuestos mediante CRUD genérico. | Encabezado `Authorization`. |
| `GET` | `/repuestos/{id}` | Consultar repuesto. | `id`. |
| `POST` | `/repuestos` | Crear repuesto. | JSON: `referencia`, `descripcion`, `marca`, `precio_unitario`, `stock_actual`, `stock_minimo`, `stock_maximo`. |
| `PUT` | `/repuestos/{id}` | Actualizar repuesto. | `id`; los mismos campos editables que en creación. |
| `DELETE` | `/repuestos/{id}` | Baja lógica de repuesto. | `id`. |
| `GET` | `/empleados` | Listar empleados activos. | Encabezado `Authorization`. |
| `GET` | `/empleados/{id}` | Consultar empleado por ID. | `id` numérico. |
| `GET` | `/empleados/{estado}` | Filtrar por estado. | Estado admitido: `disponible`, `ocupado`, `no-disponible`, `no_disponible` o `no disponible`. |
| `POST` | `/empleados` | Crear empleado. | JSON: campos de empleado salvo `id`, `fecha_registro` y `dateDelete`. |
| `PUT` | `/empleados/{id}` | Actualizar empleado. | `id`; JSON con los campos editables. |
| `DELETE` | `/empleados/{id}` | Baja lógica de empleado. | `id`. |
| `GET` | `/configuraciones` | Listar configuraciones activas ordenadas desde la más reciente. | Encabezado `Authorization`. |
| `GET` | `/configuraciones/{id}` | Consultar configuración activa. | `id` numérico. |
| `POST` | `/configuraciones` | Crear configuración. | Solo administrador; JSON: `iva`, `valor_mano_obra`, `porcentaje_utilidad`. |
| `PUT` | `/configuraciones/{id}` | Actualizar configuración. | Solo administrador; `id` numérico y los tres campos anteriores. |
| `GET` | `/servicios` | Listar servicios activos con repuestos y totales calculados. | Encabezado `Authorization`. |
| `GET` | `/servicios/{id}` | Consultar servicio activo con sus repuestos. | `id` numérico. |
| `POST` | `/servicios` | Crear servicio y sus asociaciones de repuestos. | JSON de servicio; `repuestos` es una lista opcional. |
| `PUT` | `/servicios/{id}` | Actualizar servicio y reemplazar su lista de repuestos. | `id` positivo y JSON de servicio. |
| `DELETE` | `/servicios/{id}` | Baja lógica de servicio. | `id`. |
| `GET` | `/facturas` | Listar facturas con sus detalles. | Encabezado `Authorization`. |
| `GET` | `/facturas/{id}` | Consultar factura por ID con detalles. | `id` numérico positivo. |
| `POST` | `/facturas` | Guardar factura como borrador o guardar e intentar emitir. | JSON de factura; `accion` es opcional: `guardar` (default) o `enviar`. |
| `POST` | `/facturas/{id}/enviar` | Intentar emitir una factura guardada en estado `BORRADOR` o `ERROR`. | `id` numérico positivo. |

El controlador de facturas no implementa `PUT` ni `DELETE`. Para actualizar o eliminar factura no hay una ruta equivalente implementada en ese controlador.

## Request de ejemplo

### Iniciar sesión local

```http
POST /useraction/login
Content-Type: application/json
```

```json
{
  "user": "usuario_demo",
  "password": "CambiarEstaClave123!"
}
```

Respuesta exitosa (el `data` expone usuario, rol y `keyAPI`; no devuelve el hash de contraseña):

```json
{
  "state": "OK",
  "code": 200,
  "data": {
    "id": 12,
    "user": "usuario_demo",
    "roles": 2,
    "keyAPI": "clave_api_devuelta_por_panther"
  }
}
```

### Crear una factura en borrador

```http
POST /facturas
Authorization: clave_api_devuelta_por_panther
Content-Type: application/json
```

```json
{
  "cliente_id": 7,
  "nit_emisor": "900123456",
  "numero_resolucion": "18760000001",
  "numero_documento_comercial": "FACTURA-DEMO-001",
  "tipo_factura": "venta-nacional",
  "fecha": "2026-11-27",
  "fecha_vencimiento": "2026-12-27",
  "medio_pago": "efectivo",
  "naturaleza_cliente": "NATURALES",
  "tipo_descuento_general": "valor",
  "descuento_general_valor": 0,
  "observacion": "",
  "items": [
    {
      "nombre": "Repuesto de ejemplo",
      "precio_unitario": 25000,
      "precio_referencia": 0,
      "cantidad": 1,
      "codigo": "REP-DEMO-001",
      "unidad": "unidad",
      "impuesto": "iva-19",
      "descuento_porcentaje": 0,
      "observacion": ""
    }
  ]
}
```

Para vincular un servicio, un elemento de `items` puede incluir `servicio_id`. Panther verifica el estado, el cliente y el valor desde la base de datos. Los totales enviados por el cliente no forman parte del contrato de cálculo.

Respuesta de creación (`201`):

```json
{
  "state": "OK",
  "code": 201,
  "data": {
    "id": 42,
    "numero_documento_comercial": "FACTURA-DEMO-001",
    "estado_envio": "BORRADOR"
  }
}
```

## Códigos de respuesta y errores

| Código | Estado habitual | Descripción |
|---:|---|---|
| `200` | `OK` | Operación completada. |
| `201` | `OK` o `CREATE` | Registro creado; facturas y algunos recursos especializados devuelven este código. |
| `204` | `NO_CONTENT` | Sin resultados o registro no modificado en el CRUD genérico. |
| `400` | `BAD_REQUEST` | Ruta, parámetro, JSON o regla de validación no válida. |
| `401` | `UNAUTHORIZED` | Token API ausente o inválido, o sesión no válida. |
| `403` | `FORBIDDEN` | Credenciales rechazadas, contraseña actual incorrecta, cuenta externa o rol no autorizado. |
| `404` | `NOT_FOUND` | Recurso o factura no encontrado. |
| `500` | `INTERNAL_SERVER_ERROR` | Error de conexión, configuración, integración externa o excepción no manejada. |

El cuerpo de error utiliza los campos `state`, `code` y `data`; `data` contiene el mensaje. El código HTTP se establece desde `ContentBody`.

## Flujo de funcionamiento

1. Apache reescribe la ruta de API a `index.php` y la proporciona mediante `PATH_INFO`.
2. `index.php` carga controladores, modelos, consultas, conexión PDO y utilidades. Selecciona la vista JSON por defecto o XML si se solicita.
3. El enrutador resuelve el primer segmento contra `RESOURCES_URL`, obtiene el método HTTP y llama al método correspondiente del controlador.
4. Los recursos CRUD heredados de `Request` inicializan la tabla y consultas SQL, autentican con `UserAction::authenticator()` y ejecutan el CRUD. La eliminación lógica actualiza `dateDelete`.
5. Los controladores especializados validan parámetros adicionales y coordinan modelos, transacciones y consultas. `Servicios` gestiona la asociación con `servicio_repuesto`; `Facturas` calcula y persiste encabezado y detalle.
6. Para emitir una factura, Panther actualiza su estado a `PENDIENTE`, obtiene el token externo asociado a la clave local, construye el payload y llama a Clarisacloud. Guarda `ENVIADA` o `ERROR` y la respuesta obtenida.
7. El controlador devuelve `ContentBody`. La vista elegida serializa el resultado y asigna el código HTTP.

## Dependencias

- **Persistencia:** MySQL/MariaDB mediante PDO y `PDO::ERRMODE_EXCEPTION`.
- **Modelos:** `Cliente`, `vehiculo`, `Empleado`, `Repuesto`, `Configuracion`, `Servicio`, `Factura`, `User`, `Rol` y `Person`.
- **Controladores y lógica compartida:** `Request`, `UserAction`, `Users`, `Roles`, `Clientes`, `Vehiculos`, `Repuestos`, `Empleados`, `Configuraciones`, `Servicios`, `Facturas` y `Persons`.
- **Consultas:** `querys/core/SegurityQuery.php` y `querys/business/BusinessQuery.php`.
- **Middleware/autorización:** no se encuentra middleware independiente; `UserAction::authenticator()` se invoca desde los controladores y el CRUD base. La autorización administrativa de configuración se realiza en `Configuraciones`.
- **Formato y errores:** `ContentBody`, `ExcepcionAPI`, `JSONUtil`, `ViewJSON`, `ViewXML`, `Status`, `FormatType` y `ResourcesURL`.
- **Integración externa:** endpoints de autenticación y facturación de Clarisacloud definidos en el código de `UserAction` y `Facturas`.
- **Servidor web:** Apache con `mod_rewrite` y los encabezados CORS configurados en `panther-api/.htaccess`.
- **Gestión de dependencias:** no se encontró un manifiesto Composer en el directorio de la API.

## Observaciones técnicas

- La configuración de conexión está definida en `panther-api/cxn/LoginMysql.php`. No se documentan aquí credenciales; conviene trasladarlas a variables de entorno o a un gestor de secretos antes de desplegar.
- El `.htaccess` permite `Access-Control-Allow-Origin: *` y también habilita credenciales CORS. Debe revisarse y restringirse al origen de la aplicación en entornos no locales.
- La autenticación local genera `keyAPI` con `md5(microtime() . rand())`; para producción se recomienda un generador criptográficamente seguro y rotación/revocación documentada de claves.
- Las rutas dependen de la escritura del recurso tal como está registrado; `Clientes` es el único recurso de negocio con mayúscula inicial.
- El CRUD base no aplica reglas de validación de los modelos heredados de negocio antes de escribir en la base de datos; gran parte de los rechazos proviene de restricciones SQL.
- Las consultas de listado del CRUD base no excluyen automáticamente las filas con `dateDelete` informado. Aunque `DELETE` sea lógico, los consumidores de listas genéricas deben filtrar esos registros; empleados, configuraciones y servicios sí aplican filtros propios en sus consultas de listado.
- El CRUD genérico de usuarios usa `SELECT *`; por tanto, el endpoint de listado o consulta puede incluir campos sensibles de `j4user`, como hash de contraseña, claves API y token externo. Debe limitarse el acceso y conviene cambiar la consulta para proyectar solo los campos necesarios.
- El cálculo y asociación de servicio a factura está implementado en `Facturas`; no existe un controlador REST independiente para `factura_detalle`.
- El recurso `persons` y sus campos `name`, `lastName`, `phone` son un módulo legado separado de `Clientes`.
- El esquema declara `latin1` en varias tablas mientras la conexión PDO inicializa la sesión con `SET NAMES UTF8`; conviene unificar la codificación y verificar los datos existentes antes de migrar.
- El archivo SQL contiene datos de prueba. No se deben tratar sus filas de ejemplo como datos iniciales obligatorios ni distribuir credenciales o tokens que pudieran aparecer en volcados locales.
