<?php
/**
 * <b>Descripcion:</b> Clase que <br/> contiene las consultas de la aplicación
 * <b>Caso de Uso:</b> PANTHER-Business <br/>
 *
 * @author Josué Nicolás Pinzón Villamil <a href = "mailto:jpinzon@j4sysol.com">jpinzon@j4sysol.com</a>
 */

/**
 * Constante de consultas base de datos
 */
define(
    "INTSERT_PERSON",
    "INSERT INTO person (name, lastName, phone, document_type_id, identitydocument, email, address, city_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?);"
);

define(
    "UPDATE_PERSON",
    "UPDATE person
     SET name=?, lastName=?, phone=?, document_type_id=?, identitydocument=?, email=?, address=?, city_id=?
     WHERE id=?;"
);

?>
