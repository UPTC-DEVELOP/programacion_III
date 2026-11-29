-- Services Mechanic - Modulo Servicios (instalacion modular)
-- Requiere que ya existan las tablas clientes, vehiculos, empleados y repuestos.
-- Requerimientos DAD: 17 al 25 y 27.

USE `services_mechanic`;

-- Req. 5, 21 y 27: estado de disponibilidad del empleado (Disponible / Ocupado).
-- Los empleados que ya existen quedan como Disponible.
ALTER TABLE `empleados`
    ADD COLUMN IF NOT EXISTS `estado_disponibilidad` VARCHAR(10) NOT NULL DEFAULT 'Disponible';

-- Req. 17 a 25 y 27: servicios del taller.
CREATE TABLE IF NOT EXISTS `servicios` (
    `id_servicio` SMALLINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `id_cliente` SMALLINT UNSIGNED NOT NULL,
    `id_vehiculo` SMALLINT UNSIGNED NOT NULL,
    `estado` VARCHAR(15) NOT NULL DEFAULT 'Activo',
    `fecha_registro` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    -- Req. 21: empleado asignado (vacio hasta que se asigne)
    `id_empleado` SMALLINT UNSIGNED NULL,

    -- Req. 23: horas empleadas
    `horas_empleadas` DECIMAL(5,2) NULL,

    -- Req. 24: calculo del valor del servicio
    `valor_hora` DECIMAL(10,2) NULL,
    `porcentaje_utilidad` DECIMAL(5,2) NULL,
    `costo_mano_obra` DECIMAL(10,2) NULL,
    `costo_repuestos` DECIMAL(10,2) NULL,
    `valor_utilidad` DECIMAL(10,2) NULL,
    `valor_servicio` DECIMAL(10,2) NULL,

    -- Req. 25: IVA del 19 %
    `valor_iva` DECIMAL(10,2) NULL,
    `total_con_iva` DECIMAL(10,2) NULL,

    `fecha_actualizacion` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    PRIMARY KEY (`id_servicio`),
    KEY `idx_servicios_cliente` (`id_cliente`),
    KEY `idx_servicios_vehiculo` (`id_vehiculo`),
    KEY `idx_servicios_empleado` (`id_empleado`),

    CONSTRAINT `fk_servicios_cliente`
        FOREIGN KEY (`id_cliente`) REFERENCES `clientes` (`id_cliente`)
        ON UPDATE RESTRICT ON DELETE RESTRICT,

    CONSTRAINT `fk_servicios_vehiculo`
        FOREIGN KEY (`id_vehiculo`) REFERENCES `vehiculos` (`id_vehiculo`)
        ON UPDATE RESTRICT ON DELETE RESTRICT,

    CONSTRAINT `fk_servicios_empleado`
        FOREIGN KEY (`id_empleado`) REFERENCES `empleados` (`id_empleado`)
        ON UPDATE RESTRICT ON DELETE RESTRICT,

    CONSTRAINT `chk_servicios_estado`
        CHECK (`estado` IN ('Activo', 'Finalizado')),

    CONSTRAINT `chk_servicios_horas`
        CHECK (`horas_empleadas` IS NULL OR `horas_empleadas` > 0),

    CONSTRAINT `chk_servicios_valor_hora`
        CHECK (`valor_hora` IS NULL OR `valor_hora` > 0),

    CONSTRAINT `chk_servicios_utilidad`
        CHECK (`porcentaje_utilidad` IS NULL OR `porcentaje_utilidad` >= 0)

) ENGINE=InnoDB
  DEFAULT CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci
  COMMENT='Servicios realizados por Services Mechanic';

-- Req. 22: repuestos utilizados en cada servicio.
-- Se copia referencia, descripcion, marca y precio para conservar los datos del momento.
CREATE TABLE IF NOT EXISTS `servicio_repuestos` (
    `id_servicio_repuesto` INT UNSIGNED NOT NULL AUTO_INCREMENT,
    `id_servicio` SMALLINT UNSIGNED NOT NULL,
    `id_repuesto` SMALLINT UNSIGNED NOT NULL,
    `referencia` VARCHAR(20) NOT NULL,
    `descripcion` VARCHAR(100) NOT NULL,
    `marca` VARCHAR(40) NOT NULL,
    `precio` DECIMAL(10,2) NOT NULL,
    `fecha_registro` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY (`id_servicio_repuesto`),
    KEY `idx_servicio_repuestos_servicio` (`id_servicio`),
    KEY `idx_servicio_repuestos_repuesto` (`id_repuesto`),

    CONSTRAINT `fk_servicio_repuestos_servicio`
        FOREIGN KEY (`id_servicio`) REFERENCES `servicios` (`id_servicio`)
        ON UPDATE RESTRICT ON DELETE RESTRICT,

    CONSTRAINT `fk_servicio_repuestos_repuesto`
        FOREIGN KEY (`id_repuesto`) REFERENCES `repuestos` (`id_repuesto`)
        ON UPDATE RESTRICT ON DELETE RESTRICT,

    CONSTRAINT `chk_servicio_repuestos_precio`
        CHECK (`precio` > 0)

) ENGINE=InnoDB
  DEFAULT CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci
  COMMENT='Repuestos utilizados en los servicios';
  