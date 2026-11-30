<?php

/**
 * <b>Descripcion:</b> Clase que <br/>Gestiona las personas
 * <b>Caso de Uso:</b> PANTHER- Business <br/>
 *
 * @author Josué Nicolás Pinzón Villamil <a href = "mailto:jpinzon@j4sysol.com">jpinzon@j4sysol.com</a>
 */
class Persons extends Request
{
    /**
     * Datos de la tabla "person"
     *
     * @var string
     */
    const NAME_TABLE = "person";
    
    public function init()
    {
        parent::$nameTable = self::NAME_TABLE;
        parent::$queryInsert = INTSERT_PERSON;
        parent::$queryUpdate = UPDATE_PERSON;
    }

    protected static function validatePost($object)
    {
        $documentTypeId = is_object($object) && isset($object->document_type_id)
            ? $object->document_type_id
            : null;
        $identitydocument = is_object($object) && isset($object->identitydocument)
            ? $object->identitydocument
            : null;
        $documentTypeIdIsValid = (
            is_int($documentTypeId) ||
            (is_string($documentTypeId) && ctype_digit(trim($documentTypeId)))
        ) && (int) $documentTypeId > 0;

        if (
            !$documentTypeIdIsValid ||
            !is_string($identitydocument) ||
            trim($identitydocument) === ''
        ) {
            throw new ExcepcionAPI(
                BAD_REQUEST,
                ST400,
                'El tipo y número de documento son obligatorios y válidos.'
            );
        }

        $object->document_type_id = (int) $documentTypeId;
        $object->identitydocument = trim($identitydocument);
    }

    public static function get($request)
    {
        UserAction::authenticator();
        $pdo = Connection::getInstance()->getConnection();

        if (is_array($request) && !empty($request[0])) {
            $statement = $pdo->prepare(
                "SELECT person.*, tbl_cities.name AS city_name,
                        tbl_states.id AS state_id, tbl_states.name AS state_name,
                        tbl_countries.id AS country_id, tbl_countries.name AS country_name
                 FROM person
                 LEFT JOIN tbl_cities ON tbl_cities.id = person.city_id
                 LEFT JOIN tbl_states ON tbl_states.id = tbl_cities.stateId
                 LEFT JOIN tbl_countries ON tbl_countries.id = tbl_states.countryId
                 WHERE person.id=? AND person.dateDelete IS NULL"
            );
            $statement->bindValue(1, (int) $request[0], PDO::PARAM_INT);
        } else {
            $statement = $pdo->prepare(
                "SELECT person.*, tbl_cities.name AS city_name,
                        tbl_states.id AS state_id, tbl_states.name AS state_name,
                        tbl_countries.id AS country_id, tbl_countries.name AS country_name
                 FROM person
                 LEFT JOIN tbl_cities ON tbl_cities.id = person.city_id
                 LEFT JOIN tbl_states ON tbl_states.id = tbl_cities.stateId
                 LEFT JOIN tbl_countries ON tbl_countries.id = tbl_states.countryId
                 WHERE person.dateDelete IS NULL ORDER BY person.id"
            );
        }

        $statement->execute();
        return new ContentBody(OK, ST200, $statement->fetchAll(PDO::FETCH_ASSOC));
    }

    public static function updateParameter($object, $statement, $id)
    {
        $statement->bindParam(1, $object->name);
        $statement->bindParam(2, $object->lastName);
        $statement->bindParam(3, $object->phone);
        $statement->bindParam(4, $object->document_type_id);
        $statement->bindParam(5, $object->identitydocument);
        $statement->bindParam(6, $object->email);
        $statement->bindParam(7, $object->address);
        $cityId = isset($object->city_id) && $object -> city_id !== ''
            ? (int) $object->city_id
            : null;
              $statement->bindValue(8, $cityId, $cityId === null ? PDO::PARAM_NULL : PDO::PARAM_INT);
                $statement->bindParam(9, $id);


    }

    public static function insertParameter($object, $statement)
    {
        $statement->bindParam(1, $object->name);
        $statement->bindParam(2, $object->lastName);
        $statement->bindParam(3, $object->phone);
        $statement->bindParam(4, $object->document_type_id);
        $statement->bindParam(5, $object->identitydocument);
        $statement->bindParam(6, $object->email);
        $statement->bindParam(7, $object->address);
          $cityId = isset($object->city_id) && $object -> city_id !== ''
            ? (int) $object->city_id
            : null;
              $statement->bindValue(8, $cityId, $cityId === null ? PDO::PARAM_NULL : PDO::PARAM_INT);
    }

}

