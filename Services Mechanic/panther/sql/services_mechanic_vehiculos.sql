-- Services Mechanic - Modulo Vehiculos (instalacion modular)

USE `services_mechanic`;

CREATE TABLE IF NOT EXISTS `vehiculos` (
    `id_vehiculo` SMALLINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `placa` CHAR(6) NOT NULL,
    `marca` VARCHAR(30) NOT NULL,
    `linea` VARCHAR(30) NOT NULL,
    `modelo` SMALLINT UNSIGNED NOT NULL,
    `color` VARCHAR(20) NOT NULL,
    `id_cliente` SMALLINT UNSIGNED NOT NULL,
    `fecha_ingreso` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `fecha_actualizacion` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    PRIMARY KEY (`id_vehiculo`),
    UNIQUE KEY `uq_vehiculos_placa` (`placa`),
    KEY `idx_vehiculos_cliente` (`id_cliente`),

    CONSTRAINT `fk_vehiculos_cliente`
        FOREIGN KEY (`id_cliente`) REFERENCES `clientes` (`id_cliente`)
        ON UPDATE RESTRICT ON DELETE RESTRICT,

    CONSTRAINT `chk_vehiculos_placa`
        CHECK (`placa` REGEXP '^[A-Z]{3}[0-9]{3}$'),

    CONSTRAINT `chk_vehiculos_modelo`
        CHECK (`modelo` BETWEEN 1950 AND 2100),

    CONSTRAINT `chk_vehiculos_marca`
        CHECK (CHAR_LENGTH(TRIM(`marca`)) BETWEEN 1 AND 30),

    CONSTRAINT `chk_vehiculos_linea`
        CHECK (CHAR_LENGTH(TRIM(`linea`)) BETWEEN 1 AND 30),

    CONSTRAINT `chk_vehiculos_color`
        CHECK (CHAR_LENGTH(TRIM(`color`)) BETWEEN 1 AND 20)

) ENGINE=InnoDB
  DEFAULT CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci
  COMMENT='Vehiculos de los clientes de Services Mechanic';