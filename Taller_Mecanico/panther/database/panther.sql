--
-- Base de datos: `panther`
--
-- Estructura de tabla para la tabla `rol`
--

-- Ingreso a por restful
-- Authorization: 750e8b43e5ed564462c90ef0d382db26
-- {
--  "user":"admin",
--  "password":"12345"  
-- }

CREATE TABLE `j4rol` (
  `id` int(11) NOT NULL,
  `name` varchar(30) NOT NULL,
  `description` varchar(200) NOT NULL,
  `dateDelete` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=latin1;

--
-- Volcado de datos para la tabla `rol`
--

INSERT INTO `j4rol` (`id`, `name`, `description`) VALUES
(1, 'admin', 'Admin'),
(2, 'user', 'User generic');

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `user`
--

CREATE TABLE `j4user` (
  `id` int(11) NOT NULL,
  `user` varchar(254) NOT NULL,
  `password` varchar(128) NOT NULL,
  `keyAPI` varchar(60) NOT NULL,
  `roles` int(2) NOT NULL DEFAULT 3,
  `dateDelete` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=latin1;

--
-- Volcado de datos para la tabla `user`
--

INSERT INTO `j4user` (`id`, `user`, `password`, `keyAPI`, `roles`, `dateDelete`) VALUES
(1, 'admin', '$2y$10$rCdykaN0YQL/H4VJW0RKae69B2QekbrO3Iuj8OxFy/V1syHOmpfmO', '750e8b43e5ed564462c90ef0d382db26', 1, NULL);


--
-- Indices de la tabla `rol`
--
ALTER TABLE `j4rol`
  ADD PRIMARY KEY (`id`);

--
-- Indices de la tabla `user`
--
ALTER TABLE `j4user`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `j4user` (`user`) USING BTREE;

--
-- AUTO_INCREMENT de la tabla `user`
--
ALTER TABLE `j4user`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=17;

CREATE TABLE `documenttype` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `nombre_corto` varchar(5) DEFAULT NULL,
  `nombre_largo` text DEFAULT NULL,
  `dateDelete` datetime DEFAULT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

INSERT INTO `documenttype` (`id`, `nombre_corto`, `nombre_largo`, `dateDelete`) VALUES
(1, 'CC', 'Cedula ciudadania', NULL),
(2, 'CE', 'Cedula Extranjeria', NULL),
(3, 'NIT', 'Numero Identificacion Tributario', NULL),
(11, 'PA', 'Pasaporte', NULL);

CREATE TABLE `cargos` (
  `id_cargo` int(11) NOT NULL AUTO_INCREMENT,
  `nombre` varchar(100) NOT NULL,
  PRIMARY KEY (`id_cargo`),
  UNIQUE KEY `nombre` (`nombre`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT INTO `cargos` (`id_cargo`, `nombre`) VALUES
(7, 'Administrador'),
(3, 'Electricista Automotriz'),
(5, 'Jefe de Taller'),
(2, 'Mecánico Especialista'),
(1, 'Mecánico General'),
(8, 'nada'),
(6, 'Recepcionista'),
(4, 'Técnico de Diagnóstico');

CREATE TABLE `especialidades` (
  `id_especialidad` int(11) NOT NULL AUTO_INCREMENT,
  `nombre` varchar(100) NOT NULL,
  PRIMARY KEY (`id_especialidad`),
  UNIQUE KEY `nombre` (`nombre`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT INTO `especialidades` (`id_especialidad`, `nombre`) VALUES
(7, 'Administración'),
(5, 'Aire acondicionado'),
(6, 'Carrocería y pintura'),
(4, 'Diagnóstico general'),
(2, 'Electricidad automotriz'),
(3, 'Frenos y suspensión'),
(1, 'Motor y transmisión');

CREATE TABLE `tecnicos` (
  `id_tecnico` int(11) NOT NULL AUTO_INCREMENT,
  `cedula` varchar(20) NOT NULL,
  `nombres` varchar(100) NOT NULL,
  `apellidos` varchar(100) NOT NULL,
  `telefono` varchar(20) DEFAULT NULL,
  `id_cargo` int(11) NOT NULL,
  `id_especialidad` int(11) DEFAULT NULL,
  `fecha_ingreso` date NOT NULL,
  `estado` enum('Activo','Inactivo') NOT NULL DEFAULT 'Activo',
  PRIMARY KEY (`id_tecnico`),
  UNIQUE KEY `cedula` (`cedula`),
  CONSTRAINT `fk_tecnico_cargo` FOREIGN KEY (`id_cargo`) REFERENCES `cargos` (`id_cargo`)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_tecnico_especialidad` FOREIGN KEY (`id_especialidad`) REFERENCES `especialidades` (`id_especialidad`)
    ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE `person` (
  `id` int(11) NOT NULL,
  `name` varchar(30) NOT NULL,
  `lastName` varchar(30) NOT NULL,
  `phone` varchar(20) NOT NULL,
  `dateDelete` datetime DEFAULT NULL,
  `document_type_id` int(11) NOT NULL,
  `identitydocument` varchar(20) NOT NULL,
  `email` text DEFAULT NULL,
  `address` varchar(60) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=latin1;

--
-- Indices de la tabla `person`
--
ALTER TABLE `person`
  ADD PRIMARY KEY (`id`),
  ADD KEY `documenttype` (`document_type_id`);

--
-- AUTO_INCREMENT de la tabla `person`
--
ALTER TABLE `person`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `person`
  ADD CONSTRAINT `fk_person_documenttype`
  FOREIGN KEY (`document_type_id`) REFERENCES `documenttype` (`id`)
  ON UPDATE CASCADE;

COMMIT;

INSERT INTO person(name, lastName, phone, document_type_id, identitydocument)
VALUES ('Nicolás', 'Pinzón', '3419478', 1, '3419478');


-- TABLA: PRODUCTOS


CREATE TABLE IF NOT EXISTS productos (
  id int(11) NOT NULL AUTO_INCREMENT,
  nombre varchar(150) NOT NULL,
  categoria varchar(100) NOT NULL,
  imagen varchar(255) DEFAULT NULL,
  descripcion text DEFAULT NULL,
  precio decimal(12,2) NOT NULL DEFAULT 0.00,
  cantidad int(11) NOT NULL DEFAULT 0,
  dateDelete datetime DEFAULT NULL,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;



-- TABLA: SERVICIOS


CREATE TABLE IF NOT EXISTS servicios (
  id_servicio int(11) NOT NULL AUTO_INCREMENT,
  nombre varchar(120) NOT NULL,
  descripcion text NOT NULL,
  precio decimal(10,2) DEFAULT NULL,
  estado enum('Activo','Inactivo') NOT NULL DEFAULT 'Activo',
  PRIMARY KEY (id_servicio),
  UNIQUE KEY uk_servicio_nombre (nombre)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;



-- TABLA: SOLICITUDES_SERVICIO


CREATE TABLE IF NOT EXISTS solicitudes_servicio (
  id_solicitud int(11) NOT NULL AUTO_INCREMENT,
  id_cliente int(11) NOT NULL,
  id_servicio int(11) NOT NULL,
  descripcion_cliente text DEFAULT NULL,
  fecha_solicitud datetime NOT NULL DEFAULT current_timestamp(),
  estado enum('Pendiente','Asignado','En proceso','Terminado','Cancelado') NOT NULL DEFAULT 'Pendiente',
  PRIMARY KEY (id_solicitud),
  KEY idx_solicitud_cliente (id_cliente),
  KEY idx_solicitud_servicio (id_servicio),
  CONSTRAINT fk_solicitud_cliente
    FOREIGN KEY (id_cliente) REFERENCES person (id)
    ON UPDATE CASCADE,
  CONSTRAINT fk_solicitud_servicio
    FOREIGN KEY (id_servicio) REFERENCES servicios (id_servicio)
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;



-- TABLA: ASIGNACIONES_SERVICIO


CREATE TABLE IF NOT EXISTS asignaciones_servicio (
  id_asignacion int(11) NOT NULL AUTO_INCREMENT,
  id_solicitud int(11) NOT NULL,
  id_tecnico int(11) NOT NULL,
  fecha_asignacion datetime NOT NULL DEFAULT current_timestamp(),
  observaciones text DEFAULT NULL,
  PRIMARY KEY (id_asignacion),
  UNIQUE KEY uk_asignacion_solicitud (id_solicitud),
  KEY idx_asignacion_tecnico (id_tecnico),
  CONSTRAINT fk_asignacion_solicitud
    FOREIGN KEY (id_solicitud) REFERENCES solicitudes_servicio (id_solicitud)
    ON UPDATE CASCADE,
  CONSTRAINT fk_asignacion_tecnico
    FOREIGN KEY (id_tecnico) REFERENCES tecnicos (id_tecnico)
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;



