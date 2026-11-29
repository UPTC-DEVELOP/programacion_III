
<?php

class Productos
{
    // Panther ejecuta este método antes de cada operación.
    public function init()
    {
        // No necesitamos inicializar consultas dinámicas.
    }

    // GET: consultar todos los productos o uno por ID.
    public static function get($request)
    {
        UserAction::authenticator();

        $pdo = Connection::getInstance()->getConnection();

        if (!empty($request[0])) {
            $sql = "SELECT id, nombre, categoria, imagen, descripcion,
                           precio, cantidad
                    FROM productos
                    WHERE id = ? AND dateDelete IS NULL";

            $statement = $pdo->prepare($sql);
            $statement->execute([(int) $request[0]]);
        } else {
            $sql = "SELECT id, nombre, categoria, imagen, descripcion,
                           precio, cantidad
                    FROM productos
                    WHERE dateDelete IS NULL
                    ORDER BY id DESC";

            $statement = $pdo->prepare($sql);
            $statement->execute();
        }

        return new ContentBody(
            OK,
            ST200,
            $statement->fetchAll(PDO::FETCH_ASSOC)
        );
    }

    // POST: registrar un producto.
    public static function post($request)
    {
        UserAction::authenticator();

        $producto = JSONUtil::decodeJSON();
        self::validarProducto($producto);

        $pdo = Connection::getInstance()->getConnection();

        $sql = "INSERT INTO productos
                (nombre, categoria, imagen, descripcion, precio, cantidad)
                VALUES (?, ?, ?, ?, ?, ?)";

        $statement = $pdo->prepare($sql);

        $statement->execute([
            trim($producto->nombre),
            trim($producto->categoria),
            $producto->imagen ?? null,
            $producto->descripcion ?? null,
            $producto->precio,
            $producto->cantidad
        ]);

        return new ContentBody(
            CREATE,
            ST201,
            [
                "mensaje" => "Producto registrado correctamente",
                "id" => $pdo->lastInsertId()
            ]
        );
    }

    // PUT: actualizar un producto.
    public static function put($request)
    {
        UserAction::authenticator();

        $id = !empty($request[0]) ? (int) $request[0] : 0;

        if ($id <= 0) {
            throw new ExcepcionAPI(
                BAD_REQUEST,
                ST400,
                "El ID del producto no es válido"
            );
        }

        $producto = JSONUtil::decodeJSON();
        self::validarProducto($producto);

        $pdo = Connection::getInstance()->getConnection();

        $sql = "UPDATE productos
                SET nombre = ?,
                    categoria = ?,
                    imagen = ?,
                    descripcion = ?,
                    precio = ?,
                    cantidad = ?
                WHERE id = ? AND dateDelete IS NULL";

        $statement = $pdo->prepare($sql);

        $statement->execute([
            trim($producto->nombre),
            trim($producto->categoria),
            $producto->imagen ?? null,
            $producto->descripcion ?? null,
            $producto->precio,
            $producto->cantidad,
            $id
        ]);

        if ($statement->rowCount() === 0) {
            $check = $pdo->prepare(
                "SELECT id FROM productos
                 WHERE id = ? AND dateDelete IS NULL"
            );
            $check->execute([$id]);

            if (!$check->fetch()) {
                throw new ExcepcionAPI(
                    NOT_FOUND,
                    ST404,
                    "El producto no existe"
                );
            }
        }

        return new ContentBody(
            OK,
            ST200,
            ["mensaje" => "Producto actualizado correctamente"]
        );
    }

    // DELETE: eliminación lógica.
    public static function delete($request)
    {
        UserAction::authenticator();

        $id = !empty($request[0]) ? (int) $request[0] : 0;

        if ($id <= 0) {
            throw new ExcepcionAPI(
                BAD_REQUEST,
                ST400,
                "El ID del producto no es válido"
            );
        }

        $pdo = Connection::getInstance()->getConnection();

        $sql = "UPDATE productos
                SET dateDelete = NOW()
                WHERE id = ? AND dateDelete IS NULL";

        $statement = $pdo->prepare($sql);
        $statement->execute([$id]);

        if ($statement->rowCount() === 0) {
            throw new ExcepcionAPI(
                NOT_FOUND,
                ST404,
                "El producto no existe o ya fue eliminado"
            );
        }

        return new ContentBody(
            OK,
            ST200,
            ["mensaje" => "Producto eliminado correctamente"]
        );
    }

    // Validar los datos enviados.
    private static function validarProducto($producto)
    {
        if (!is_object($producto)) {
            throw new ExcepcionAPI(
                BAD_REQUEST,
                ST400,
                "Los datos del producto no son válidos"
            );
        }

        if (
            !isset($producto->nombre) ||
            trim($producto->nombre) === "" ||
            !isset($producto->categoria) ||
            trim($producto->categoria) === ""
        ) {
            throw new ExcepcionAPI(
                BAD_REQUEST,
                ST400,
                "El nombre y la categoría son obligatorios"
            );
        }

        if (
            !isset($producto->precio) ||
            !is_numeric($producto->precio) ||
            $producto->precio < 0
        ) {
            throw new ExcepcionAPI(
                BAD_REQUEST,
                ST400,
                "El precio debe ser un número igual o mayor que cero"
            );
        }

        if (
            !isset($producto->cantidad) ||
            filter_var($producto->cantidad, FILTER_VALIDATE_INT) === false ||
            $producto->cantidad < 0
        ) {
            throw new ExcepcionAPI(
                BAD_REQUEST,
                ST400,
                "La cantidad debe ser un entero igual o mayor que cero"
            );
        }

        if (
            isset($producto->imagen) &&
            (!is_string($producto->imagen) || strlen($producto->imagen) > 255)
        ) {
            throw new ExcepcionAPI(
                BAD_REQUEST,
                ST400,
                "La ruta de la imagen no es válida"
            );
        }

        if (
            isset($producto->descripcion) &&
            !is_string($producto->descripcion)
        ) {
            throw new ExcepcionAPI(
                BAD_REQUEST,
                ST400,
                "La descripción no es válida"
            );
        }
    }
}
?>

