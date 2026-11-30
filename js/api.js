// URL base del backend Panther
const API_URL =
    "backend_panther/panther/rest/index.php?PATH_INFO=";

// Guardar token de Panther
function guardarToken(token) {
    sessionStorage.setItem("tokenPanther", token);
}

// Obtener token
function obtenerToken() {
    return sessionStorage.getItem("tokenPanther");
}

// Eliminar token
function eliminarToken() {
    sessionStorage.removeItem("tokenPanther");
}

// Realizar peticiones al backend
async function peticionAPI(
    recurso,
    metodo = "GET",
    datos = null
) {
    const cabeceras = {
        "Content-Type": "application/json",
        "Accept": "application/json"
    };

    const token = obtenerToken();

    if (token) {
        cabeceras["Authorization"] = token;
        cabeceras["X-Api-Key"] = token;
    }

    const opciones = {
        method: metodo,
        headers: cabeceras,
        credentials: "same-origin"
    };

    if (datos !== null) {
        opciones.body = JSON.stringify(datos);
    }

    const respuesta = await fetch(
        API_URL + recurso,
        opciones
    );

    const resultado = await respuesta.json();

    if (
        !respuesta.ok ||
        Number(resultado.code) >= 400
    ) {
        throw new Error(
            typeof resultado.data === "string"
                ? resultado.data
                : "Error en la peticion al servidor."
        );
    }

    return resultado.data;
}