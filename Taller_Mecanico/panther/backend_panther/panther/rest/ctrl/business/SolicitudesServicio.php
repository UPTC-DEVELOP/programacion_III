<?php

class solicitudes_servicio
{
    public function init()
    {}

    public static function get($request)
    {
        UserAction::authenticator();
        $pdo = Connection::getInstance()->getConnection();

        if (!empty($request[0])) {
            $stmt = $pdo->prepare("SELECT * FROM solicitudes_servicio WHERE id_solicitud = ?");
            $stmt->execute(array((int) $request[0]));
            $data = $stmt->fetch(PDO::FETCH_ASSOC);
        } else {
            $stmt = $pdo->query("SELECT * FROM solicitudes_servicio ORDER BY id_solicitud DESC");
            $data = $stmt->fetchAll(PDO::FETCH_ASSOC);
        }

        return new ContentBody(OK, ST200, $data);
    }

    public static function put($request)
    {
        UserAction::authenticator();
        $id = !empty($request[0]) ? (int) $request[0] : 0;
        if ($id <= 0) {
            throw new ExcepcionAPI(BAD_REQUEST, ST400, "ID inválido");
        }

        $body = JSONUtil::decodeJSON();
        $estado = isset($body->estado) ? $body->estado : "Terminado";

        $pdo = Connection::getInstance()->getConnection();
        $stmt = $pdo->prepare("UPDATE solicitudes_servicio SET estado = ? WHERE id_solicitud = ?");
        $stmt->execute(array($estado, $id));

        return new ContentBody(OK, ST200, array("id_solicitud" => $id, "estado" => $estado));
    }
}