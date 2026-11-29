-- Services Mechanic - Modulo Solicitudes de informacion (instalacion incremental)
-- Compatible con MariaDB 10.4.32.
-- Requiere la tabla j4user creada por services_mechanic_install.sql.
-- No elimina ni reconstruye tablas existentes y no inserta datos.

USE `services_mechanic`;

-- j4user.id esta definido en el instalador principal como INT UNSIGNED.
-- actualizada_por conserva exactamente ese tipo para permitir la clave foranea.
CREATE TABLE IF NOT EXISTS `solicitudes_informacion` (
    `id_solicitud` INT UNSIGNED NOT NULL AUTO_INCREMENT,
    `nombre_contacto` VARCHAR(80) NOT NULL,
    `nombre_taller` VARCHAR(100) NOT NULL,
    `correo` VARCHAR(254) NOT NULL,
    `telefono` VARCHAR(20) NOT NULL,
    `numero_empleados` SMALLINT UNSIGNED NULL DEFAULT NULL,
    `plan_interes` VARCHAR(20)
        CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    `mensaje` VARCHAR(500) NOT NULL,
    `estado` VARCHAR(20)
        CHARACTER SET ascii COLLATE ascii_bin NOT NULL DEFAULT 'NUEVA',
    `fecha_creacion` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `fecha_actualizacion` TIMESTAMP NOT NULL
        DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    `fecha_cambio_estado` DATETIME NULL DEFAULT NULL,
    `actualizada_por` INT UNSIGNED NULL DEFAULT NULL,

    PRIMARY KEY (`id_solicitud`),
    KEY `idx_solicitudes_estado_fecha` (`estado`, `fecha_creacion`),
    KEY `idx_solicitudes_plan_fecha` (`plan_interes`, `fecha_creacion`),
    KEY `idx_solicitudes_correo` (`correo`),
    KEY `idx_solicitudes_telefono` (`telefono`),
    KEY `idx_solicitudes_actualizada_por` (`actualizada_por`),

    CONSTRAINT `fk_solicitudes_actualizada_por`
        FOREIGN KEY (`actualizada_por`) REFERENCES `j4user` (`id`)
        ON UPDATE RESTRICT ON DELETE RESTRICT,

    CONSTRAINT `chk_solicitudes_nombre_contacto`
        CHECK (
            CHAR_LENGTH(TRIM(`nombre_contacto`)) BETWEEN 3 AND 80
            AND `nombre_contacto` NOT REGEXP '[[:cntrl:]]'
        ),
    CONSTRAINT `chk_solicitudes_nombre_taller`
        CHECK (
            CHAR_LENGTH(TRIM(`nombre_taller`)) BETWEEN 3 AND 100
            AND `nombre_taller` NOT REGEXP '[[:cntrl:]]'
        ),
    CONSTRAINT `chk_solicitudes_correo`
        CHECK (
            CHAR_LENGTH(TRIM(`correo`)) BETWEEN 3 AND 254
            AND `correo` REGEXP '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
        ),
    CONSTRAINT `chk_solicitudes_telefono`
        CHECK (
            `telefono` REGEXP '^[0-9+() -]{7,20}$'
            AND CHAR_LENGTH(
                REPLACE(
                    REPLACE(
                        REPLACE(
                            REPLACE(
                                REPLACE(`telefono`, '+', ''),
                                '(', ''
                            ),
                            ')', ''
                        ),
                        '-', ''
                    ),
                    ' ', ''
                )
            ) BETWEEN 7 AND 15
        ),
    CONSTRAINT `chk_solicitudes_numero_empleados`
        CHECK (
            `numero_empleados` IS NULL
            OR `numero_empleados` BETWEEN 1 AND 500
        ),
    CONSTRAINT `chk_solicitudes_plan_interes`
        CHECK (`plan_interes` IN ('basico', 'profesional', 'info')),
    CONSTRAINT `chk_solicitudes_mensaje`
        CHECK (CHAR_LENGTH(TRIM(`mensaje`)) BETWEEN 10 AND 500),
    CONSTRAINT `chk_solicitudes_estado`
        CHECK (`estado` IN ('NUEVA', 'EN_GESTION', 'ATENDIDA', 'DESCARTADA')),
    CONSTRAINT `chk_solicitudes_datos_estado`
        CHECK (
            (
                `estado` = 'NUEVA'
                AND `fecha_cambio_estado` IS NULL
                AND `actualizada_por` IS NULL
            )
            OR
            (
                `estado` <> 'NUEVA'
                AND `fecha_cambio_estado` IS NOT NULL
                AND `actualizada_por` IS NOT NULL
            )
        )
) ENGINE=InnoDB
  DEFAULT CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci
  COMMENT='Solicitudes de informacion recibidas desde la landing page';

-- Contadores por ventana temporal para limitar automatizacion.
-- origen_hash debe ser un HMAC-SHA-256 binario calculado en el servidor con
-- una clave secreta externa a la base de datos. Nunca se almacena la IP real.
CREATE TABLE IF NOT EXISTS `solicitudes_control_automatizacion` (
    `origen_hash` BINARY(32) NOT NULL,
    `ventana_inicio` DATETIME NOT NULL,
    `intentos` INT UNSIGNED NOT NULL DEFAULT 1,
    `fecha_expiracion` DATETIME NOT NULL,
    `fecha_ultimo_intento` TIMESTAMP NOT NULL
        DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    PRIMARY KEY (`origen_hash`, `ventana_inicio`),
    KEY `idx_control_solicitudes_expiracion` (`fecha_expiracion`),

    CONSTRAINT `chk_control_solicitudes_intentos`
        CHECK (`intentos` >= 1),
    CONSTRAINT `chk_control_solicitudes_fechas`
        CHECK (`fecha_expiracion` > `ventana_inicio`)
) ENGINE=InnoDB
  DEFAULT CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci
  COMMENT='Ventanas de rate limiting para solicitudes publicas';

-- Reserva una combinacion origen/contenido/ventana para impedir altas
-- repetidas. huella_contenido tambien debe ser un HMAC-SHA-256 binario.
-- El alta de la solicitud y esta reserva deben ejecutarse en una transaccion.
CREATE TABLE IF NOT EXISTS `solicitudes_deduplicacion` (
    `origen_hash` BINARY(32) NOT NULL,
    `huella_contenido` BINARY(32) NOT NULL,
    `ventana_inicio` DATETIME NOT NULL,
    `id_solicitud` INT UNSIGNED NOT NULL,
    `fecha_expiracion` DATETIME NOT NULL,
    `fecha_creacion` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY (`origen_hash`, `huella_contenido`, `ventana_inicio`),
    UNIQUE KEY `uq_deduplicacion_id_solicitud` (`id_solicitud`),
    KEY `idx_deduplicacion_expiracion` (`fecha_expiracion`),

    CONSTRAINT `fk_deduplicacion_solicitud`
        FOREIGN KEY (`id_solicitud`)
        REFERENCES `solicitudes_informacion` (`id_solicitud`)
        ON UPDATE RESTRICT ON DELETE CASCADE,
    CONSTRAINT `chk_deduplicacion_fechas`
        CHECK (`fecha_expiracion` > `ventana_inicio`)
) ENGINE=InnoDB
  DEFAULT CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci
  COMMENT='Control temporal de envios repetidos de solicitudes';

-- La base garantiza el estado inicial y conserva los datos de auditoria vacios.
DELIMITER $$

DROP TRIGGER IF EXISTS `trg_solicitudes_estado_inicial`$$

CREATE TRIGGER `trg_solicitudes_estado_inicial`
BEFORE INSERT ON `solicitudes_informacion`
FOR EACH ROW
BEGIN
    IF NEW.`estado` <> 'NUEVA' THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Una solicitud nueva debe iniciar en estado NUEVA';
    END IF;

    SET NEW.`fecha_cambio_estado` = NULL;
    SET NEW.`actualizada_por` = NULL;
END$$

-- Transiciones admitidas:
-- NUEVA -> EN_GESTION | DESCARTADA
-- EN_GESTION -> ATENDIDA | DESCARTADA
-- ATENDIDA y DESCARTADA son estados terminales.
DROP TRIGGER IF EXISTS `trg_solicitudes_cambio_estado`$$

CREATE TRIGGER `trg_solicitudes_cambio_estado`
BEFORE UPDATE ON `solicitudes_informacion`
FOR EACH ROW
BEGIN
    IF NEW.`estado` <> OLD.`estado` THEN
        IF NOT (
            (OLD.`estado` = 'NUEVA' AND NEW.`estado` IN ('EN_GESTION', 'DESCARTADA'))
            OR
            (OLD.`estado` = 'EN_GESTION' AND NEW.`estado` IN ('ATENDIDA', 'DESCARTADA'))
        ) THEN
            SIGNAL SQLSTATE '45000'
                SET MESSAGE_TEXT = 'Transicion de estado de solicitud no permitida';
        END IF;

        IF NEW.`actualizada_por` IS NULL THEN
            SIGNAL SQLSTATE '45000'
                SET MESSAGE_TEXT = 'El cambio de estado requiere el usuario administrador';
        END IF;

        SET NEW.`fecha_cambio_estado` = CURRENT_TIMESTAMP;
    ELSE
        SET NEW.`fecha_cambio_estado` = OLD.`fecha_cambio_estado`;
        SET NEW.`actualizada_por` = OLD.`actualizada_por`;
    END IF;
END$$

DELIMITER ;

-- Las filas expiradas de las tablas auxiliares deben limpiarse desde una tarea
-- controlada por la aplicacion o la infraestructura. No se crea un EVENT global
-- porque su habilitacion y sus privilegios dependen de cada instalacion.
