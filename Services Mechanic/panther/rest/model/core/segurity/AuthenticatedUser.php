<?php

/**
 * Contexto minimo del usuario autenticado y de su rol activo.
 * No contiene password, keyAPI ni otros secretos de j4user.
 */
class AuthenticatedUser
{
    public $idUsuario;
    public $usuario;
    public $idRol;
    public $nombreRol;

    public function __construct($idUsuario, $usuario, $idRol, $nombreRol)
    {
        $this->idUsuario = (int) $idUsuario;
        $this->usuario = $usuario;
        $this->idRol = (int) $idRol;
        $this->nombreRol = $nombreRol;
    }

    public static function fromRow($row)
    {
        return new self(
            $row['idUsuario'],
            $row['usuario'],
            $row['idRol'],
            $row['nombreRol']
        );
    }
}

