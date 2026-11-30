
document.addEventListener('DOMContentLoaded', () => {

    // CONEXIÓN CON PANTHER
    const API_BASE_URL =
        "http://localhost/programacion%203/Taller_Mecanico/panther/backend_panther/panther/rest/";

    const API_SERVICIOS = API_BASE_URL + "servicios/";

    const API = {
        solicitudes: API_SERVICIOS + "solicitudes/",
        tecnicos: API_SERVICIOS + "tecnicos/",
        asignar: API_SERVICIOS + "asignar/",
        estado: API_SERVICIOS + "estado/",
        clientes: API_BASE_URL + "persons/",
        vehiculos: API_BASE_URL + "vehiculos/",
        catalogo: API_SERVICIOS
    };

    const API_TOKEN_KEY = "pantherApiToken";

    // ELEMENTOS
    const modalElemento = document.getElementById('modalSolicitud');
    const modalNuevaOrdenElemento = document.getElementById('modalNuevaOrden');
    const tabla = document.getElementById('tablaSolicitudes');

    if (!modalElemento || !modalNuevaOrdenElemento || !tabla) {
        console.error("No se encontraron los elementos principales de Gestión de Servicios.");
        return;
    }

    const modal = new bootstrap.Modal(modalElemento);
    const modalNuevaOrden = new bootstrap.Modal(modalNuevaOrdenElemento);

    // VARIABLES
    let solicitudes = [];
    let tecnicos = [];
    let clientesOrden = [];
    let vehiculosOrden = [];
    let serviciosOrden = [];
    let solicitudSeleccionada = null;

   async function peticion(url, opciones = {}) {

    const token = sessionStorage.getItem(API_TOKEN_KEY);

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
            (typeof resultado.data === "string" ? resultado.data : resultado.data?.mensaje) ||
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

            [selector, document.getElementById('ordenTecnico')].forEach(select => {
                if (!select) return;

                select.innerHTML = '<option value="">Seleccionar técnico</option>';
                tecnicos.forEach(tecnico => {
                    const opcion = document.createElement('option');
                    opcion.value = tecnico.id_tecnico;
                    opcion.textContent = `${tecnico.nombres} ${tecnico.apellidos}`;
                    select.appendChild(opcion);
                });
            });

        } catch (error) {
            console.error("Error al cargar técnicos:", error);
            alert(error.message);
        }
    }

    async function cargarDatosOrden() {
        const mensaje = document.getElementById('mensajeNuevaOrden');
        mensaje.classList.add('d-none');
        mensaje.textContent = '';

        try {
            const [clientes, vehiculos, tecnicosActivos, servicios] = await Promise.all([
                peticion(API.clientes),
                peticion(API.vehiculos),
                peticion(API.tecnicos),
                peticion(API.catalogo)
            ]);

            clientesOrden = Array.isArray(clientes) ? clientes : [];
            vehiculosOrden = Array.isArray(vehiculos) ? vehiculos : [];
            tecnicos = Array.isArray(tecnicosActivos) ? tecnicosActivos : [];
            serviciosOrden = Array.isArray(servicios) ? servicios : [];

            const clienteSelect = document.getElementById('ordenCliente');
            clienteSelect.innerHTML = '<option value="">Selecciona un cliente...</option>';
            clientesOrden.forEach(cliente => {
                const opcion = document.createElement('option');
                opcion.value = cliente.id;
                opcion.textContent = `${cliente.name || ''} ${cliente.lastName || ''}`.trim();
                clienteSelect.appendChild(opcion);
            });

            const servicioSelect = document.getElementById('ordenServicio');
            servicioSelect.innerHTML = '<option value="">Selecciona un servicio...</option>';
            serviciosOrden.forEach(servicio => {
                const opcion = document.createElement('option');
                opcion.value = servicio.id_servicio;
                opcion.textContent = servicio.nombre;
                servicioSelect.appendChild(opcion);
            });

            const tecnicoSelect = document.getElementById('ordenTecnico');
            tecnicoSelect.innerHTML = '<option value="">Selecciona un técnico...</option>';
            tecnicos.forEach(tecnico => {
                const opcion = document.createElement('option');
                opcion.value = tecnico.id_tecnico;
                opcion.textContent = `${tecnico.nombres} ${tecnico.apellidos}`;
                tecnicoSelect.appendChild(opcion);
            });

            filtrarVehiculosOrden();
        } catch (error) {
            console.error('Error cargando datos de la nueva orden:', error);
            mensaje.textContent = error.message;
            mensaje.classList.remove('d-none', 'alert-success');
            mensaje.classList.add('alert-danger');
        }
    }

    function filtrarVehiculosOrden() {
        const clienteId = document.getElementById('ordenCliente').value;
        const selector = document.getElementById('ordenVehiculo');
        const disponibles = vehiculosOrden.filter(
            vehiculo => String(vehiculo.person_id) === clienteId
        );

        selector.innerHTML = '<option value="">Sin vehículo</option>';
        disponibles.forEach(vehiculo => {
            const opcion = document.createElement('option');
            opcion.value = vehiculo.id;
            opcion.textContent = `${vehiculo.placa} - ${vehiculo.marca} ${vehiculo.modelo}`;
            selector.appendChild(opcion);
        });
        selector.disabled = !clienteId || disponibles.length === 0;
        if (clienteId && disponibles.length === 0) {
            selector.options[0].textContent = 'Este cliente no tiene vehículos registrados';
        }
    }

    function establecerFechaIngresoInicial() {
        const fecha = new Date();
        fecha.setMinutes(fecha.getMinutes() - fecha.getTimezoneOffset());
        const hoy = fecha.toISOString().slice(0, 10);
        const ingreso = document.getElementById('ordenFechaIngreso');
        const entrega = document.getElementById('ordenFechaEntrega');

        ingreso.value = hoy;
        ingreso.max = hoy;
        entrega.min = hoy;
    }

    async function registrarNuevaOrden(event) {
        event.preventDefault();

        const formulario = event.currentTarget;
        const boton = document.getElementById('btnRegistrarOrden');
        const mensaje = document.getElementById('mensajeNuevaOrden');
        const formData = new FormData(formulario);
        const fechaIngreso = formData.get('fecha_ingreso');
        const fechaEntrega = formData.get('fecha_entrega');

        if (fechaEntrega && fechaEntrega < fechaIngreso) {
            mensaje.textContent = 'La entrega estimada no puede ser anterior a la fecha de ingreso.';
            mensaje.classList.remove('d-none', 'alert-success');
            mensaje.classList.add('alert-danger');
            return;
        }

        boton.disabled = true;
        mensaje.classList.add('d-none');
        mensaje.textContent = '';

        try {
            await peticion(API_SERVICIOS, {
                method: 'POST',
                body: JSON.stringify({
                    id_cliente: Number(formData.get('id_cliente')),
                    id_vehiculo: formData.get('id_vehiculo')
                        ? Number(formData.get('id_vehiculo'))
                        : null,
                    id_tecnico: Number(formData.get('id_tecnico')),
                    id_servicio: Number(formData.get('id_servicio')),
                    descripcion_cliente: formData.get('descripcion_cliente').trim(),
                    fecha_ingreso: fechaIngreso,
                    fecha_entrega: fechaEntrega || null,
                    costo_estimado: Number(formData.get('costo_estimado'))
                })
            });

            formulario.reset();
            establecerFechaIngresoInicial();
            modalNuevaOrden.hide();
            await cargarSolicitudes();
            alert('Orden de servicio registrada correctamente.');
        } catch (error) {
            console.error('Error registrando la orden:', error);
            mensaje.textContent = error.message;
            mensaje.classList.remove('d-none', 'alert-success');
            mensaje.classList.add('alert-danger');
        } finally {
            boton.disabled = false;
        }
    }

    // INDICADORES
    function actualizarIndicadores() {

        document.getElementById('totalPendientes').textContent =
            solicitudes.filter(s => s.estado === 'Pendiente').length;

        document.getElementById('totalAsignados').textContent =
            solicitudes.filter(s => s.id_tecnico).length;

        document.getElementById('totalProceso').textContent =
            solicitudes.filter(s => s.estado === 'En proceso').length;

        document.getElementById('totalTerminados').textContent =
            solicitudes.filter(s => ['Completado', 'Entregado'].includes(s.estado)).length;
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
            ['En proceso', 'Completado', 'Entregado'].includes(estado) &&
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
            if (cambioEstado) {

                await peticion(API.estado, {
                    method: 'PUT',
                    body: JSON.stringify({
                        id_solicitud: idSolicitud,
                        estado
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

    document.getElementById('formNuevaOrden')
        .addEventListener('submit', registrarNuevaOrden);

    document.getElementById('ordenCliente')
        .addEventListener('change', filtrarVehiculosOrden);

    document.getElementById('ordenServicio')
        .addEventListener('change', event => {
            const servicio = serviciosOrden.find(
                item => String(item.id_servicio) === event.target.value
            );
            if (servicio && servicio.precio !== null) {
                document.getElementById('ordenCosto').value = Number(servicio.precio);
            }
        });

    document.getElementById('ordenFechaIngreso')
        .addEventListener('change', event => {
            document.getElementById('ordenFechaEntrega').min = event.target.value;
        });

    modalNuevaOrdenElemento.addEventListener('show.bs.modal', () => {
        establecerFechaIngresoInicial();
        cargarDatosOrden();
    });

    modalNuevaOrdenElemento.addEventListener('hidden.bs.modal', () => {
        document.getElementById('formNuevaOrden').reset();
        establecerFechaIngresoInicial();
        document.getElementById('mensajeNuevaOrden').classList.add('d-none');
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

