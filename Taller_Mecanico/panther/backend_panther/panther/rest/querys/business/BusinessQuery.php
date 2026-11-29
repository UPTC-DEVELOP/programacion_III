
<?php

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

