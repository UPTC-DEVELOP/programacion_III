
document.addEventListener('DOMContentLoaded', () => {

    // CONEXIÓN CON PANTHER
    const API_BASE_URL =
        "http://localhost/programacion%203/Taller_Mecanico/panther/backend_panther/panther/rest/";

    const API_SERVICIOS = API_BASE_URL + "servicios/";

    const API = {
        solicitudes: API_SERVICIOS + "solicitudes/",
        tecnicos: API_SERVICIOS + "tecnicos/",
        asignar: API_SERVICIOS + "asignar/",
        estado: API_SERVICIOS + "estado/"
    };

    const API_TOKEN_KEY = "pantherApiToken";

    // ELEMENTOS
    const modalElemento = document.getElementById('modalSolicitud');
    const tabla = document.getElementById('tablaSolicitudes');

    if (!modalElemento || !tabla) {
        console.error("No se encontraron los elementos principales de Gestión de Servicios.");
        return;
    }

    const modal = new bootstrap.Modal(modalElemento);

    // VARIABLES
    let solicitudes = [];
    let tecnicos = [];
    let solicitudSeleccionada = null;

   async function peticion(url, opciones = {}) {

    const token = sessionStorage.getItem("pantherApiToken");

    if (!token) {
        alert("Tu sesión no está disponible. Ingresa nuevamente al sistema.");
        window.location.href = "login.html"; 
        return;
    }

    const headers = {
        Accept: "application/json",
        Authorization: token,
        ...(opciones.headers || {})
    };

    if (opciones.body) {
        headers["Content-Type"] = "application/json";
    }

    const respuesta = await fetch(url, {
        ...opciones,
        headers
    });

    const texto = await respuesta.text();

    let resultado = {};

    if (texto) {
        try {
            resultado = JSON.parse(texto);
        } catch {
            throw new Error("Respuesta inválida del servidor.");
        }
    }

    if (!respuesta.ok) {
        throw new Error(
            resultado.data?.mensaje ||
            resultado.message ||
            `Error HTTP ${respuesta.status}`
        );
    }

    return resultado.data ?? resultado;
}  

    // CARGAR SOLICITUDES
    async function cargarSolicitudes() {
        try {
            const resultado = await peticion(API.solicitudes);

            solicitudes = Array.isArray(resultado) ? resultado : [];

            actualizarIndicadores();
            mostrarSolicitudes();

        } catch (error) {
            console.error("Error cargando solicitudes:", error);

            tabla.innerHTML = `
                <tr>
                    <td colspan="7" class="text-center text-danger py-4">
                        ${escaparHTML(error.message)}
                    </td>
                </tr>
            `;
        }
    }

    // CARGAR TÉCNICOS ACTIVOS
    async function cargarTecnicos() {
        try {
            const resultado = await peticion(API.tecnicos);

            tecnicos = Array.isArray(resultado) ? resultado : [];

            const selector = document.getElementById('selectorTecnico');

            if (!selector) return;

            selector.innerHTML = `
                <option value="">Seleccionar técnico</option>
            `;

            tecnicos.forEach(tecnico => {
                const opcion = document.createElement('option');

                opcion.value = tecnico.id_tecnico;
                opcion.textContent =
                    `${tecnico.nombres} ${tecnico.apellidos}`;

                selector.appendChild(opcion);
            });

        } catch (error) {
            console.error("Error al cargar técnicos:", error);
            alert(error.message);
        }
    }

    // INDICADORES
    function actualizarIndicadores() {

        document.getElementById('totalPendientes').textContent =
            solicitudes.filter(s => s.estado === 'Pendiente').length;

        document.getElementById('totalAsignados').textContent =
            solicitudes.filter(s => s.estado === 'Asignado').length;

        document.getElementById('totalProceso').textContent =
            solicitudes.filter(s => s.estado === 'En proceso').length;

        document.getElementById('totalTerminados').textContent =
            solicitudes.filter(s => s.estado === 'Terminado').length;
    }

    // MOSTRAR SOLICITUDES
    function mostrarSolicitudes() {

        const busqueda = document.getElementById('buscarSolicitud')
            .value.toLowerCase().trim();

        const estado = document.getElementById('filtroEstado').value;

        const filtradas = solicitudes.filter(s => {

            const cliente =
                `${s.nombre_cliente || ''} ${s.apellido_cliente || ''}`.toLowerCase();

            const servicio = (s.servicio || '').toLowerCase();

            const documento = (s.documento_cliente || '').toLowerCase();

            const coincideBusqueda =
                cliente.includes(busqueda) ||
                servicio.includes(busqueda) ||
                documento.includes(busqueda) ||
                String(s.id_solicitud).includes(busqueda);

            const coincideEstado = !estado || s.estado === estado;

            return coincideBusqueda && coincideEstado;
        });

        document.getElementById('cantidadSolicitudes').textContent =
            `${filtradas.length} solicitudes`;

        if (filtradas.length === 0) {
            tabla.innerHTML = `
                <tr>
                    <td colspan="7" class="text-center py-4">
                        No se encontraron solicitudes.
                    </td>
                </tr>
            `;
            return;
        }

        tabla.innerHTML = filtradas.map(s => {

            const claseEstado = 'estado-' + s.estado.replace(' ', '-');

            return `
                <tr>
                    <td>#${s.id_solicitud}</td>

                    <td>
                        <strong>
                            ${escaparHTML(s.nombre_cliente)}
                            ${escaparHTML(s.apellido_cliente)}
                        </strong>
                        <br>
                        <small class="text-muted">
                            ${escaparHTML(s.telefono_cliente || '')}
                        </small>
                    </td>

                    <td>${escaparHTML(s.servicio)}</td>

                    <td>${formatearFecha(s.fecha_solicitud)}</td>

                    <td>${escaparHTML(s.tecnico || 'Sin asignar')}</td>

                    <td>
                        <span class="estado-badge ${escaparHTML(claseEstado)}">
                            ${escaparHTML(s.estado)}
                        </span>
                    </td>

                    <td>
                        <button
                            class="btn-accion"
                            data-id="${s.id_solicitud}"
                            title="Gestionar solicitud">
                            <i class="bi bi-pencil-square"></i>
                        </button>
                    </td>
                </tr>
            `;
        }).join('');
    }

    // ABRIR DETALLE
    function abrirSolicitud(id) {

        const solicitud = solicitudes.find(
            s => Number(s.id_solicitud) === Number(id)
        );

        if (!solicitud) return;

        solicitudSeleccionada = solicitud;

        document.getElementById('idSolicitud').value =
            solicitud.id_solicitud;

        document.getElementById('detalleCliente').value =
            `${solicitud.nombre_cliente} ${solicitud.apellido_cliente}`;

        document.getElementById('detalleDocumento').value =
            solicitud.documento_cliente || '';

        document.getElementById('detalleTelefono').value =
            solicitud.telefono_cliente || '';

        document.getElementById('detalleServicio').value =
            solicitud.servicio || '';

        document.getElementById('detalleDescripcion').value =
            solicitud.descripcion_cliente || 'Sin descripción';

        document.getElementById('selectorTecnico').value =
            solicitud.id_tecnico || '';

        document.getElementById('selectorEstado').value =
            solicitud.estado;

        modal.show();
    }

    // GUARDAR CAMBIOS
    async function guardarCambios() {

        if (!solicitudSeleccionada) return;

        const idSolicitud = Number(
            document.getElementById('idSolicitud').value
        );

        const idTecnico =
            document.getElementById('selectorTecnico').value;

        const estado =
            document.getElementById('selectorEstado').value;

        const tecnicoAnterior =
            String(solicitudSeleccionada.id_tecnico || '');

        const estadoAnterior = solicitudSeleccionada.estado;

        const cambioTecnico = idTecnico !== tecnicoAnterior;
        const cambioEstado = estado !== estadoAnterior;

        if (!cambioTecnico && !cambioEstado) {
            alert('No has realizado ningún cambio.');
            return;
        }

        // No permitir estados que requieren técnico sin asignación
        const tecnicoFinal = idTecnico || tecnicoAnterior;

        if (
            ['Asignado', 'En proceso'].includes(estado) &&
            !tecnicoFinal
        ) {
            alert('Debes asignar un técnico antes de utilizar este estado.');
            return;
        }

        if (
            cambioTecnico &&
            !idTecnico &&
            solicitudSeleccionada.id_tecnico
        ) {
            alert('No puedes quitar la asignación desde este formulario.');
            return;
        }

        const boton = document.getElementById('btnGuardarCambios');

        boton.disabled = true;

        try {

            // ASIGNAR TÉCNICO
            if (cambioTecnico && idTecnico) {

                await peticion(API.asignar, {
                    method: 'POST',
                    body: JSON.stringify({
                        id_solicitud: idSolicitud,
                        id_tecnico: Number(idTecnico)
                    })
                });
            }

            // ACTUALIZAR ESTADO
            const estadoFinal =
                cambioTecnico && idTecnico && estado === 'Pendiente'
                    ? 'Asignado'
                    : estado;

            if (
                cambioEstado ||
                (cambioTecnico && estadoFinal !== 'Asignado')
            ) {

                await peticion(API.estado, {
                    method: 'PUT',
                    body: JSON.stringify({
                        id_solicitud: idSolicitud,
                        estado: estadoFinal
                    })
                });
            }

            alert('Solicitud actualizada correctamente.');

            modal.hide();

            await cargarSolicitudes();

        } catch (error) {

            console.error("Error actualizando solicitud:", error);
            alert(`No fue posible actualizar la solicitud: ${error.message}`);

        } finally {
            boton.disabled = false;
        }
    }

    // FECHAS
    function formatearFecha(fecha) {

        if (!fecha) return '-';

        const valor = new Date(fecha.replace(' ', 'T'));

        if (Number.isNaN(valor.getTime())) return fecha;

        return valor.toLocaleDateString('es-CO');
    }

    // PROTEGER TEXTO HTML
    function escaparHTML(valor) {

        return String(valor ?? '').replace(/[&<>"']/g, caracter => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#039;'
        })[caracter]);
    }

    // EVENTOS
    tabla.addEventListener('click', event => {

        const boton = event.target.closest('[data-id]');

        if (boton) {
            abrirSolicitud(boton.dataset.id);
        }
    });

    document.getElementById('btnGuardarCambios')
        .addEventListener('click', guardarCambios);

    document.getElementById('btnActualizar')
        .addEventListener('click', async () => {
            await cargarTecnicos();
            await cargarSolicitudes();
        });

    document.getElementById('buscarSolicitud')
        .addEventListener('input', mostrarSolicitudes);

    document.getElementById('filtroEstado')
        .addEventListener('change', mostrarSolicitudes);

    document.getElementById('btnLimpiar')
        .addEventListener('click', () => {
            document.getElementById('buscarSolicitud').value = '';
            document.getElementById('filtroEstado').value = '';
            mostrarSolicitudes();
        });

    // INICIALIZAR
    cargarTecnicos();
    cargarSolicitudes();

});

