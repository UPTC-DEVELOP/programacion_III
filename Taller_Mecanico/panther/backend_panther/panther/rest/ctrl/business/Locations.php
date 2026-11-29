<?php

class Locations
{
    public function init()
    {
    }

    public static function get($request)
    {
        UserAction::authenticator();
        $pdo = Connection::getInstance()->getConnection();

        if (!isset($request[0])) {
            throw new ExcepcionAPI(BAD_REQUEST, ST400, 'Indique countries, states o cities.');
        }

        switch ($request[0]) {
            case 'countries':
                $statement = $pdo->query(
                    'SELECT id, name FROM tbl_countries ORDER BY name'
                );
                break;

            case 'states':
                $parentId = self::getParentId($request);
                $statement = $pdo->prepare(
                    'SELECT id, name FROM tbl_states WHERE countryId = ? ORDER BY name'
                );
                $statement->bindValue(1, $parentId, PDO::PARAM_INT);
                $statement->execute();
                break;

            case 'cities':
                $parentId = self::getParentId($request);
                $statement = $pdo->prepare(
                    'SELECT id, name FROM tbl_cities WHERE stateId = ? ORDER BY name'
                );
                $statement->bindValue(1, $parentId, PDO::PARAM_INT);
                $statement->execute();
                break;

            default:
                throw new ExcepcionAPI(BAD_REQUEST, ST400, 'Recurso de ubicación no válido.');
        }

        return new ContentBody(OK, ST200, $statement->fetchAll(PDO::FETCH_ASSOC));
    }

    private static function getParentId($request)
    {
        if (!isset($request[1]) || !ctype_digit($request[1]) || (int) $request[1] < 1) {
            throw new ExcepcionAPI(BAD_REQUEST, ST400, 'Indique un identificador de ubicación válido.');
        }

        return (int) $request[1];
    }
}
