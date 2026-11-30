

// LJA TALLER MECÁNICO - SERVICIOS
// Conexión con API Panther


const API_SERVICIOS =
    "http://localhost/programacion_III/Taller_Mecanico/panther/backend_panther/panther/rest/servicios";

    const API = {
    solicitudes: `${API_SERVICIOS}/solicitudes`,
    tecnicos: `${API_SERVICIOS}/tecnicos`,
    asignar: `${API_SERVICIOS}/asignar`,
    estado: `${API_SERVICIOS}/estado`
};


// Elementos de la página
const listaServicios = document.getElementById("listaServicios");




// 1 CARGAR SERVICIOS DESDE PANTHER


async function cargarServicios() {
    if (!listaServicios) {
        console.error("No se encontró el contenedor listaServicios");
        return;
    }

    listaServicios.innerHTML = "<p>Cargando servicios...</p>";

    try {
        const respuesta = await fetch(API_SERVICIOS, {
            method: "GET",
            headers: {
                "Accept": "application/json"
            }
        });

        if (!respuesta.ok) {
            throw new Error("Error al consultar los servicios");
        }

        const resultado = await respuesta.json();

        // Panther devuelve los registros dentro de data
        const servicios = resultado.data;

        if (!Array.isArray(servicios) || servicios.length === 0) {
            listaServicios.innerHTML =
                "<p>No hay servicios disponibles actualmente.</p>";
            return;
        }

        mostrarServicios(servicios);

    } catch (error) {
        console.error("Error cargando servicios:", error);

        listaServicios.innerHTML =
            "<p>No fue posible cargar los servicios. Verifica la conexión con Panther.</p>";
    }
}

// 2 MOSTRAR LAS TARJETAS DE SERVICIOS


function mostrarServicios(servicios) {
    listaServicios.innerHTML = "";

    servicios.forEach(servicio => {
        const tarjeta = document.createElement("article");

        // Los iconos existentes corresponden a los IDs 1 al 12
        const icono = `assets/iconos/${servicio.id_servicio}.png`;

        tarjeta.innerHTML = `
            <img
                src="${icono}"
                alt="${servicio.nombre}"
                onerror="this.style.display='none'"
            >

            <h3>${escaparHTML(servicio.nombre)}</h3>

            <p>${escaparHTML(servicio.descripcion || "Servicio disponible en LJA Taller Mecánico.")}</p>

            ${
                servicio.precio !== null
                    ? `<span>Precio: $${Number(servicio.precio).toLocaleString("es-CO")}</span>`
                    : ""
            }

            <button
                type="button"
                class="btn-solicitar-servicio"
                data-id="${servicio.id_servicio}"
                data-nombre="${escaparHTML(servicio.nombre)}"
            >
                Solicitar servicio
            </button>
        `;

        listaServicios.appendChild(tarjeta);
    });

    // Eventos de los botones
    document.querySelectorAll(".btn-solicitar-servicio").forEach(boton => {
        boton.addEventListener("click", () => {
            abrirFormulario(
                boton.dataset.id,
                boton.dataset.nombre
            );
        });
    });
}


// 3. PROTEGER TEXTO MOSTRADO EN HTML


function escaparHTML(texto) {
    return String(texto)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}


// 4. ABRIR FORMULARIO DE SOLICITUD


function abrirFormulario(idServicio, nombreServicio) {
    const modal = document.getElementById("modalSolicitud");
    const campoServicio = document.getElementById("id_servicio");
    const nombreSeleccionado = document.getElementById("nombreServicioSeleccionado");

    if (!modal || !campoServicio) {
        alert("No se encontró el formulario de solicitud.");
        return;
    }

    campoServicio.value = idServicio;

    if (nombreSeleccionado) {
        nombreSeleccionado.textContent = nombreServicio;
    }

    modal.style.display = "flex";
}


// 5. CERRAR FORMULARIO


function cerrarFormulario() {
    const modal = document.getElementById("modalSolicitud");

    if (modal) {
        modal.style.display = "none";
    }
}


// 6. REGISTRAR SOLICITUD EN PANTHER


async function registrarSolicitud(evento) {
    evento.preventDefault();

    const formulario = document.getElementById("formSolicitud");
    const botonEnviar = document.getElementById("btnEnviarSolicitud");
    const mensaje = document.getElementById("mensajeSolicitud");

    if (!formulario) return;

    const datosFormulario = new FormData(formulario);

    const datos = {
        id_servicio: Number(datosFormulario.get("id_servicio")),
        name: datosFormulario.get("name").trim(),
        lastName: datosFormulario.get("lastName").trim(),
        phone: datosFormulario.get("phone").trim(),
        document_type_id: Number(datosFormulario.get("document_type_id")),
        identitydocument: datosFormulario.get("identitydocument").trim(),
        email: datosFormulario.get("email").trim(),
        address: datosFormulario.get("address").trim(),
        descripcion_cliente: datosFormulario.get("descripcion_cliente").trim()
    };

    if (!datos.id_servicio || !datos.document_type_id) {
        mostrarMensaje("Selecciona un servicio y tipo de documento.", "error");
        return;
    }

    if (
        !datos.name ||
        !datos.lastName ||
        !datos.phone ||
        !datos.identitydocument
    ) {
        mostrarMensaje("Completa todos los campos obligatorios.", "error");
        return;
    }

    try {
        botonEnviar.disabled = true;
        botonEnviar.textContent = "Enviando...";

        if (mensaje) {
            mensaje.textContent = "";
        }

        const respuesta = await fetch(API_SERVICIOS, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Accept": "application/json"
            },
            body: JSON.stringify(datos)
        });

        const resultado = await respuesta.json();

        if (!respuesta.ok || resultado.code !== 201) {
            throw new Error(
                resultado.data?.mensaje ||
                resultado.message ||
                "No fue posible registrar la solicitud."
            );
        }

        const numeroSolicitud = resultado.data.id_solicitud;

        mostrarMensaje(
            `¡Solicitud registrada correctamente! Número de solicitud: ${numeroSolicitud}`,
            "exito"
        );

        formulario.reset();

        setTimeout(() => {
            cerrarFormulario();

            if (mensaje) {
                mensaje.textContent = "";
            }
        }, 3000);

    } catch (error) {
        console.error("Error registrando solicitud:", error);
        mostrarMensaje(error.message, "error");

    } finally {
        botonEnviar.disabled = false;
        botonEnviar.textContent = "Enviar solicitud";
    }
}


// 7. MOSTRAR MENSAJES


function mostrarMensaje(texto, tipo) {
    const mensaje = document.getElementById("mensajeSolicitud");

    if (!mensaje) {
        alert(texto);
        return;
    }

    mensaje.textContent = texto;
    mensaje.className = tipo === "exito"
        ? "mensaje-exito"
        : "mensaje-error";
}


// 8. INICIALIZAR PÁGINA


document.addEventListener("DOMContentLoaded", () => {
    cargarServicios();

    const formulario = document.getElementById("formSolicitud");

    if (formulario) {
        formulario.addEventListener("submit", registrarSolicitud);
    }

    const botonCerrar = document.getElementById("cerrarModal");

    if (botonCerrar) {
        botonCerrar.addEventListener("click", cerrarFormulario);
    }

    const modal = document.getElementById("modalSolicitud");

    if (modal) {
        modal.addEventListener("click", evento => {
            if (evento.target === modal) {
                cerrarFormulario();
            }
        });
    }
});
 

