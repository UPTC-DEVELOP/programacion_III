<?php

class DatabaseMigrations
{
    const MIGRATION_VERSION = '2026112908';
    const LOCK_NAME = 'panther_schema_migrations';

    public static function run(PDO $pdo)
    {
        $lock = $pdo->prepare('SELECT GET_LOCK(?, 10)');
        $lock->execute(array(self::LOCK_NAME));

        if ((int) $lock->fetchColumn() !== 1) {
            throw new RuntimeException('No fue posible obtener el bloqueo para actualizar el esquema de Panther.');
        }

        try {
            $pdo->exec(
                'CREATE TABLE IF NOT EXISTS panther_schema_migrations (
                    version VARCHAR(64) NOT NULL PRIMARY KEY,
                    applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
                ) ENGINE=InnoDB DEFAULT CHARSET=latin1'
            );

            $statement = $pdo->prepare(
                'SELECT COUNT(*) FROM panther_schema_migrations WHERE version = ?'
            );
            $statement->execute(array(self::MIGRATION_VERSION));

            if ((int) $statement->fetchColumn() > 0) {
                return;
            }

            self::migrate($pdo);

            $statement = $pdo->prepare(
                'INSERT INTO panther_schema_migrations (version) VALUES (?)'
            );
            $statement->execute(array(self::MIGRATION_VERSION));
        } finally {
            $release = $pdo->prepare('SELECT RELEASE_LOCK(?)');
            $release->execute(array(self::LOCK_NAME));
        }
    }

    private static function migrate(PDO $pdo)
    {
        if (!self::tableExists($pdo, 'person') || !self::tableExists($pdo, 'j4rol')) {
            throw new RuntimeException(
                'Faltan tablas base de Panther. Importe database/panther.sql antes de iniciar la API.'
            );
        }

        foreach (array('tbl_countries', 'tbl_states', 'tbl_cities') as $table) {
            if (!self::tableExists($pdo, $table)) {
                throw new RuntimeException(
                    'Faltan tablas de ubicación. Importe los archivos de database/country_state_city antes de iniciar la API.'
                );
            }
        }

        $pdo->exec(
            'CREATE TABLE IF NOT EXISTS documenttype (
                id INT(11) NOT NULL AUTO_INCREMENT,
                nombre_corto VARCHAR(5) DEFAULT NULL,
                nombre_largo TEXT DEFAULT NULL,
                dateDelete DATETIME DEFAULT NULL,
                PRIMARY KEY (id)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci'
        );

        $pdo->exec(
            "INSERT IGNORE INTO documenttype (id, nombre_corto, nombre_largo, dateDelete) VALUES
                (1, 'CC', 'Cedula ciudadania', NULL),
                (2, 'CE', 'Cedula Extranjeria', NULL),
                (3, 'NIT', 'Numero Identificacion Tributario', NULL),
                (11, 'PA', 'Pasaporte', NULL)"
        );

        $pdo->exec(
            'CREATE TABLE IF NOT EXISTS cargos (
                id_cargo INT NOT NULL AUTO_INCREMENT,
                nombre VARCHAR(100) NOT NULL,
                PRIMARY KEY (id_cargo),
                UNIQUE KEY nombre (nombre)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4'
        );

        $pdo->exec(
            'CREATE TABLE IF NOT EXISTS especialidades (
                id_especialidad INT NOT NULL AUTO_INCREMENT,
                nombre VARCHAR(100) NOT NULL,
                PRIMARY KEY (id_especialidad),
                UNIQUE KEY nombre (nombre)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4'
        );

        $pdo->exec(
            "INSERT IGNORE INTO cargos (id_cargo, nombre) VALUES
                (7, 'Administrador'),
                (3, 'Electricista Automotriz'),
                (5, 'Jefe de Taller'),
                (2, 'Mecánico Especialista'),
                (1, 'Mecánico General'),
                (8, 'nada'),
                (6, 'Recepcionista'),
                (4, 'Técnico de Diagnóstico')"
        );

        $pdo->exec(
            "INSERT IGNORE INTO especialidades (id_especialidad, nombre) VALUES
                (7, 'Administración'),
                (5, 'Aire acondicionado'),
                (6, 'Carrocería y pintura'),
                (4, 'Diagnóstico general'),
                (2, 'Electricidad automotriz'),
                (3, 'Frenos y suspensión'),
                (1, 'Motor y transmisión')"
        );

        $pdo->exec(
            "CREATE TABLE IF NOT EXISTS tecnicos (
                id_tecnico INT NOT NULL AUTO_INCREMENT,
                cedula VARCHAR(20) NOT NULL,
                nombres VARCHAR(100) NOT NULL,
                apellidos VARCHAR(100) NOT NULL,
                telefono VARCHAR(20) DEFAULT NULL,
                id_cargo INT NOT NULL,
                id_especialidad INT DEFAULT NULL,
                fecha_ingreso DATE NOT NULL,
                estado ENUM('Activo', 'Inactivo') NOT NULL DEFAULT 'Activo',
                PRIMARY KEY (id_tecnico),
                UNIQUE KEY cedula (cedula)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4"
        );

        self::addColumn($pdo, 'tecnicos', 'estado', "ENUM('Activo', 'Inactivo') NOT NULL DEFAULT 'Activo'");

        if (!self::foreignKeyExists($pdo, 'tecnicos', 'id_cargo', 'cargos', 'id_cargo')) {
            $pdo->exec(
                'ALTER TABLE tecnicos
                    ADD CONSTRAINT fk_tecnico_cargo
                    FOREIGN KEY (id_cargo) REFERENCES cargos (id_cargo)
                    ON UPDATE CASCADE ON DELETE RESTRICT'
            );
        }

        if (!self::foreignKeyExists($pdo, 'tecnicos', 'id_especialidad', 'especialidades', 'id_especialidad')) {
            $pdo->exec(
                'ALTER TABLE tecnicos
                    ADD CONSTRAINT fk_tecnico_especialidad
                    FOREIGN KEY (id_especialidad) REFERENCES especialidades (id_especialidad)
                    ON UPDATE CASCADE ON DELETE SET NULL'
            );
        }

        self::addColumn($pdo, 'j4rol', 'dateDelete', 'TIMESTAMP NULL DEFAULT NULL');
        $pdo->exec('ALTER TABLE j4user MODIFY roles INT(2) NOT NULL DEFAULT 3');
        self::addColumn($pdo, 'person', 'dateDelete', 'DATETIME DEFAULT NULL');
        self::addColumn($pdo, 'person', 'document_type_id', 'INT(11) NULL DEFAULT NULL');
        self::addColumn($pdo, 'person', 'identitydocument', 'VARCHAR(20) NULL DEFAULT NULL');
        self::addColumn($pdo, 'person', 'email', 'TEXT DEFAULT NULL');
        self::addColumn($pdo, 'person', 'address', 'VARCHAR(60) DEFAULT NULL');
        self::addColumn($pdo, 'person', 'city_id', 'INT(11) DEFAULT NULL');

        $pdo->exec('ALTER TABLE person MODIFY phone VARCHAR(20) NOT NULL');

        if (!self::indexExists($pdo, 'person', 'documenttype')) {
            $pdo->exec('ALTER TABLE person ADD KEY documenttype (document_type_id)');
        }

        if (!self::foreignKeyExists($pdo, 'person', 'document_type_id', 'documenttype', 'id')) {
            $pdo->exec(
                'ALTER TABLE person
                    ADD CONSTRAINT fk_person_documenttype
                    FOREIGN KEY (document_type_id) REFERENCES documenttype (id)
                    ON UPDATE CASCADE'
            );
        }

        if (!self::indexExists($pdo, 'person', 'city_id')) {
            $pdo->exec('ALTER TABLE person ADD KEY city_id (city_id)');
        }

        if (!self::foreignKeyExists($pdo, 'person', 'city_id', 'tbl_cities', 'id')) {
            $pdo->exec(
                'ALTER TABLE person
                    ADD CONSTRAINT fk_person_city
                    FOREIGN KEY (city_id) REFERENCES tbl_cities (id)
                    ON UPDATE CASCADE ON DELETE SET NULL'
            );
        }

        $pdo->exec(
            'CREATE TABLE IF NOT EXISTS vehiculos (
                id INT NOT NULL AUTO_INCREMENT,
                placa VARCHAR(20) NOT NULL,
                marca VARCHAR(60) NOT NULL,
                modelo VARCHAR(60) NOT NULL,
                anio SMALLINT UNSIGNED NOT NULL,
                person_id INT(11) NOT NULL,
                dateDelete DATETIME DEFAULT NULL,
                PRIMARY KEY (id),
                UNIQUE KEY placa (placa),
                KEY person_id (person_id),
                CONSTRAINT fk_vehiculo_person
                    FOREIGN KEY (person_id) REFERENCES person (id)
                    ON UPDATE CASCADE ON DELETE RESTRICT
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci'
        );
        self::addColumn($pdo, 'vehiculos', 'dateDelete', 'DATETIME NULL DEFAULT NULL');

        $pdo->exec(
            'CREATE TABLE IF NOT EXISTS productos (
                id INT(11) NOT NULL AUTO_INCREMENT,
                nombre VARCHAR(150) NOT NULL,
                categoria VARCHAR(100) NOT NULL,
                imagen VARCHAR(255) DEFAULT NULL,
                descripcion TEXT DEFAULT NULL,
                precio DECIMAL(12,2) NOT NULL DEFAULT 0.00,
                cantidad INT(11) NOT NULL DEFAULT 0,
                dateDelete DATETIME DEFAULT NULL,
                PRIMARY KEY (id)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci'
        );

        $pdo->exec(
            'CREATE TABLE IF NOT EXISTS factura (
                id INT(11) NOT NULL AUTO_INCREMENT,
                fecha_creacion DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
                nit_emisor VARCHAR(30) NOT NULL,
                numero_resolucion VARCHAR(50) NOT NULL,
                prefijo VARCHAR(20) NOT NULL,
                consecutivo BIGINT UNSIGNED NOT NULL,
                fecha_vencimiento DATE DEFAULT NULL,
                forma_pago VARCHAR(10) NOT NULL,
                medio_pago VARCHAR(10) NOT NULL,
                cliente_id INT(11) DEFAULT NULL,
                servicio_id INT(11) DEFAULT NULL,
                cliente_nombre VARCHAR(150) NOT NULL,
                cliente_tipo_doc VARCHAR(20) NOT NULL,
                cliente_num_doc VARCHAR(50) NOT NULL,
                cliente_naturaleza VARCHAR(20) NOT NULL,
                cliente_resp_fiscales VARCHAR(5) NOT NULL,
                cliente_resp_tributarias VARCHAR(5) NOT NULL,
                item_codigo VARCHAR(50) NOT NULL,
                item_descripcion VARCHAR(255) NOT NULL,
                precio_unitario DECIMAL(12,2) NOT NULL,
                cantidad DECIMAL(12,3) NOT NULL,
                tarifa_iva DECIMAL(5,2) NOT NULL,
                subtotal DECIMAL(12,2) NOT NULL,
                valor_iva DECIMAL(12,2) NOT NULL,
                total DECIMAL(12,2) NOT NULL,
                estado_clarisa VARCHAR(30) NOT NULL,
                respuesta_clarisa LONGTEXT DEFAULT NULL,
                PRIMARY KEY (id),
                UNIQUE KEY uk_factura_prefijo_consecutivo (prefijo, consecutivo)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci'
        );

    }

    private static function tableExists(PDO $pdo, $table)
    {
        $statement = $pdo->prepare(
            'SELECT COUNT(*) FROM information_schema.TABLES
             WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?'
        );
        $statement->execute(array($table));
        return (int) $statement->fetchColumn() > 0;
    }

    private static function columnExists(PDO $pdo, $table, $column)
    {
        $statement = $pdo->prepare(
            'SELECT COUNT(*) FROM information_schema.COLUMNS
             WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?'
        );
        $statement->execute(array($table, $column));
        return (int) $statement->fetchColumn() > 0;
    }

    private static function addColumn(PDO $pdo, $table, $column, $definition)
    {
        if (!self::columnExists($pdo, $table, $column)) {
            $pdo->exec('ALTER TABLE `' . $table . '` ADD COLUMN `' . $column . '` ' . $definition);
        }
    }

    private static function indexExists(PDO $pdo, $table, $index)
    {
        $statement = $pdo->prepare(
            'SELECT COUNT(*) FROM information_schema.STATISTICS
             WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND INDEX_NAME = ?'
        );
        $statement->execute(array($table, $index));
        return (int) $statement->fetchColumn() > 0;
    }

    private static function foreignKeyExists(PDO $pdo, $table, $column, $referencedTable, $referencedColumn)
    {
        $statement = $pdo->prepare(
            'SELECT COUNT(*) FROM information_schema.KEY_COLUMN_USAGE
             WHERE TABLE_SCHEMA = DATABASE()
               AND TABLE_NAME = ?
               AND COLUMN_NAME = ?
               AND REFERENCED_TABLE_NAME = ?
               AND REFERENCED_COLUMN_NAME = ?'
        );
        $statement->execute(array($table, $column, $referencedTable, $referencedColumn));
        return (int) $statement->fetchColumn() > 0;
    }
}
