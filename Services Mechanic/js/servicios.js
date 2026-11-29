// CRUD SERVICIOS - Conectado a Panther (Requerimientos 17 al 20 del DAD)

document.addEventListener("DOMContentLoaded", () => {

    // CONFIGURACIÓN

    const API_SERVICIOS = "./panther/rest/services";
    const API_CLIENTES = "./panther/rest/clients";
    const API_VEHICULOS = "./panther/rest/vehicles";
    const TOKEN_KEY = "servicesMechanic.pantherToken";

    let servicios = [];
    let clientes = [];
    let vehiculos = [];
    let modoEdicion = false;
    let idServicioEliminar = null;
    let temporizadorBusqueda = null;

    // ELEMENTOS DEL DOM

    const enlaceServicios = document.querySelector('.menu-sistema a[href="#servicios-sistema"]');
    const enlacesMenu = document.querySelectorAll(".menu-sistema a");
    const seccionServicios = document.getElementById("servicios-sistema");
    const btnCerrarSesion = document.getElementById("btn-cerrar-sesion");
    const tituloTopbar = document.querySelector(".topbar-sistema h2");
    const subtituloTopbar = document.querySelector(".topbar-sistema p");

    const btnNuevoServicio = document.getElementById("btn-nuevo-servicio");
    const tablaServicios = document.getElementById("lista-servicios");
    const cantidadServicios = document.getElementById("cantidad-servicios");
    const buscarServicio = document.getElementById("buscar-servicio");

    // Modal registrar / editar
    const modalServicio = document.getElementById("modal-servicio");
    const formularioServicio = document.getElementById("formulario-servicio");
    const btnCerrarServicio = document.getElementById("cerrar-modal-servicio");
    const btnCancelarServicio = document.getElementById("btn-cancelar-servicio");
    const tituloModalServicio = document.getElementById("titulo-modal-servicio");
    const descripcionModalServicio = document.getElementById("descripcion-modal-servicio");
    const guardarServicio = document.getElementById("guardar-servicio");
    const idServicio = document.getElementById("id-servicio");
    const clienteServicio = document.getElementById("cliente-servicio");
    const autoServicio = document.getElementById("auto-servicio");

    // Modal eliminar
    const modalEliminarServicio = document.getElementById("modal-eliminar-servicio");
    const cancelarEliminarServicio = document.getElementById("cancelar-eliminar-servicio");
    const confirmarEliminarServicio = document.getElementById("confirmar-eliminar-servicio");
    const eliminarIdServicio = document.getElementById("eliminar-id-servicio");
    const eliminarClienteServicio = document.getElementById("eliminar-cliente-servicio");
    const eliminarAutoServicio = document.getElementById("eliminar-auto-servicio");

    if (!enlaceServicios || !seccionServicios || !tablaServicios || !formularioServicio) {
        console.error("Faltan elementos del módulo de servicios.");
        return;
    }

    // CONEXIÓN CON LA API REST DE PANTHER

    async function solicitarAPI(url, opciones = {}) {
        const token = sessionStorage.getItem(TOKEN_KEY);

        if (!token) {
            throw new Error("No hay una sesión activa. Inicia sesión nuevamente.");
        }

        let respuesta;

        try {
            respuesta = await fetch(url, {
                ...opciones,
                cache: "no-store",
                headers: {
                    "Content-Type": "application/json",
                    "Accept": "application/json",
                    "Authorization": "Bearer " + token
                }
            });
        } catch (error) {
            throw new Error("No fue posible conectar con Panther.");
        }

        let resultado;

        try {
            resultado = await respuesta.json();
        } catch (error) {
            throw new Error("Panther no devolvió una respuesta JSON válida. HTTP " + respuesta.status);
        }

        if (!respuesta.ok) {
            // Cuando hay error, Panther envía el mensaje en "data"
            const mensaje =
                typeof resultado.data === "string"
                    ? resultado.data
                    : "No fue posible completar la operación (HTTP " + respuesta.status + ").";

            throw new Error(mensaje);
        }

        return resultado;
    }

    // ---------- NAVEGACIÓN: mostrar la sección Servicios ----------
    function ocultarSeccionesDelSistema() {
        ["dashboard", "clientes", "vehiculos", "empleados", "repuestos", "facturacion"].forEach((id) => {
            const seccion = document.getElementById(id);
            if (seccion) seccion.hidden = true;
        });

        enlacesMenu.forEach((enlace) => enlace.classList.remove("activo"));
    }

    enlaceServicios.addEventListener("click", (evento) => {
        evento.preventDefault();

        ocultarSeccionesDelSistema();
        seccionServicios.hidden = false;
        enlaceServicios.classList.add("activo");

        if (tituloTopbar) tituloTopbar.textContent = "Servicios";
        if (subtituloTopbar) subtituloTopbar.textContent = "Registro y consulta de servicios del taller";

        buscarServicio.value = "";
        cargarServicios();
    });

    // Al ir a otra opción del menú, se oculta Servicios
    enlacesMenu.forEach((enlace) => {
        if (enlace === enlaceServicios) return;

        enlace.addEventListener("click", () => {
            seccionServicios.hidden = true;
            enlaceServicios.classList.remove("activo");
            modalServicio.hidden = true;
            modalEliminarServicio.hidden = true;
        });
    });

    // READ - CONSULTAR CLIENTES Y AUTOS (para los selectores)

    async function cargarClientesYAutos() {
        const respuestaClientes = await solicitarAPI(API_CLIENTES, { method: "GET" });
        const respuestaAutos = await solicitarAPI(API_VEHICULOS, { method: "GET" });

        clientes = respuestaClientes.data && Array.isArray(respuestaClientes.data.clientes)
            ? respuestaClientes.data.clientes
            : [];

        vehiculos = respuestaAutos.data && Array.isArray(respuestaAutos.data.vehiculos)
            ? respuestaAutos.data.vehiculos
            : [];
    }

    function llenarClientes() {
        clienteServicio.innerHTML = "";

        const opcionInicial = document.createElement("option");
        opcionInicial.value = "";
        opcionInicial.textContent = "Seleccione un cliente";
        clienteServicio.appendChild(opcionInicial);

        clientes.forEach((cliente) => {
            const opcion = document.createElement("option");
            opcion.value = cliente.idCliente;
            opcion.textContent = `${cliente.cedula} - ${cliente.nombres} ${cliente.apellidos}`;
            clienteServicio.appendChild(opcion);
        });
    }

    // Solo se muestran los autos del cliente seleccionado
    function llenarAutosDelCliente(idCliente) {
        autoServicio.innerHTML = "";

        const autosCliente = vehiculos.filter((auto) => auto.idCliente === idCliente);
        const opcionInicial = document.createElement("option");
        opcionInicial.value = "";

        if (!idCliente) {
            opcionInicial.textContent = "Primero seleccione un cliente";
        } else if (autosCliente.length === 0) {
            opcionInicial.textContent = "Este cliente no tiene autos registrados";
        } else {
            opcionInicial.textContent = "Seleccione un auto";
        }

        autoServicio.appendChild(opcionInicial);

        autosCliente.forEach((auto) => {
            const opcion = document.createElement("option");
            opcion.value = auto.idVehiculo;
            opcion.textContent = `${auto.placa} - ${auto.marca} ${auto.linea} ${auto.modelo}`;
            autoServicio.appendChild(opcion);
        });

        autoServicio.disabled = autosCliente.length === 0;
    }

    clienteServicio.addEventListener("change", () => {
        llenarAutosDelCliente(clienteServicio.value);
    });

    // READ - CONSULTAR SERVICIOS (Req. 18)

    async function cargarServicios(texto = "") {
        try {
            const url = texto
                ? API_SERVICIOS + "?q=" + encodeURIComponent(texto)
                : API_SERVICIOS;

            const resultado = await solicitarAPI(url, { method: "GET" });

            servicios = resultado.data && Array.isArray(resultado.data.servicios)
                ? resultado.data.servicios
                : [];

            mostrarServicios(texto);
        } catch (error) {
            servicios = [];
            mostrarMensajeTabla(error.message);
        }
    }

    // ---------- FORMATO DE FECHA ----------
    function formatearFecha(fechaTexto) {
        if (!fechaTexto) {
            return "";
        }

        const fecha = new Date(fechaTexto.replace(" ", "T"));

        return fecha.toLocaleString("es-CO", {
            day: "2-digit",
            month: "2-digit",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit"
        });
    }

    // ---------- MOSTRAR LA TABLA ----------
    function mostrarMensajeTabla(mensaje) {
        tablaServicios.innerHTML = "";

        const fila = document.createElement("tr");
        const celda = document.createElement("td");
        celda.colSpan = 8;
        celda.textContent = mensaje;

        fila.appendChild(celda);
        tablaServicios.appendChild(fila);
        cantidadServicios.textContent = "0 servicios";
    }

    function crearCelda(texto) {
        const celda = document.createElement("td");
        celda.textContent = texto;
        return celda;
    }

    function mostrarServicios(texto = "") {
        tablaServicios.innerHTML = "";

        if (servicios.length === 0) {
            mostrarMensajeTabla(
                texto
                    ? "No se encontraron servicios para la búsqueda."
                    : "Todavía no existen servicios registrados."
            );
            return;
        }

        servicios.forEach((servicio) => {
            const fila = document.createElement("tr");

            fila.appendChild(crearCelda(servicio.idServicio));
            fila.appendChild(crearCelda(servicio.nombreCliente));

            // Placa con el estilo amarillo de vehículos
            const celdaPlaca = document.createElement("td");
            const placa = document.createElement("span");
            placa.className = "placa-tabla";
            placa.textContent = servicio.placaAuto;
            celdaPlaca.appendChild(placa);
            fila.appendChild(celdaPlaca);

            fila.appendChild(crearCelda(servicio.descripcionAuto));

            // Estado (Activo / Finalizado)
            const celdaEstado = document.createElement("td");
            const estado = document.createElement("span");
            estado.className = "estado-servicio " + servicio.estadoServicio.toLowerCase();
            estado.textContent = servicio.estadoServicio;
            celdaEstado.appendChild(estado);
            fila.appendChild(celdaEstado);

            // Empleado (se asigna en el Bloque B)
            const celdaEmpleado = crearCelda(servicio.nombreEmpleado || "Sin asignar");
            if (!servicio.nombreEmpleado) celdaEmpleado.className = "sin-asignar";
            fila.appendChild(celdaEmpleado);

            fila.appendChild(crearCelda(formatearFecha(servicio.fechaHoraServicio)));

            // Botones
            const celdaAcciones = document.createElement("td");
            
            // Gestionar: empleado, repuestos, horas, valor, IVA y finalizar
            const botonGestionar = document.createElement("button");
            botonGestionar.type = "button";
            botonGestionar.className = "btn-gestionar-servicio";
            botonGestionar.dataset.id = servicio.idServicio;
            botonGestionar.textContent = "Gestionar";
            celdaAcciones.appendChild(botonGestionar);

            const botonEditar = document.createElement("button");
            botonEditar.type = "button";
            botonEditar.className = "btn-editar-vehiculo btn-editar-servicio";
            botonEditar.dataset.id = servicio.idServicio;
            botonEditar.textContent = "Editar";

            const botonEliminar = document.createElement("button");
            botonEliminar.type = "button";
            botonEliminar.className = "btn-eliminar-vehiculo btn-eliminar-servicio";
            botonEliminar.dataset.id = servicio.idServicio;
            botonEliminar.textContent = "Eliminar";

            // Un servicio finalizado ya no se puede editar
            if (servicio.estadoServicio === "Finalizado") {
                botonEditar.disabled = true;
            }

            celdaAcciones.appendChild(botonEditar);
            celdaAcciones.appendChild(botonEliminar);
            fila.appendChild(celdaAcciones);

            tablaServicios.appendChild(fila);
        });

        cantidadServicios.textContent =
            `${servicios.length} ${servicios.length === 1 ? "servicio" : "servicios"}`;
    }

    // ---------- BUSCAR (por nombre del cliente o placa) ----------
    buscarServicio.addEventListener("input", () => {
        clearTimeout(temporizadorBusqueda);

        temporizadorBusqueda = setTimeout(() => {
            cargarServicios(buscarServicio.value.trim());
        }, 400);
    });

    // ---------- ABRIR Y CERRAR EL MODAL ----------
    function cerrarModalServicio() {
        formularioServicio.reset();
        modalServicio.hidden = true;
    }

    btnCerrarServicio.addEventListener("click", cerrarModalServicio);
    btnCancelarServicio.addEventListener("click", cerrarModalServicio);

    // CREATE - abrir formulario para registrar (Req. 17)
    btnNuevoServicio.addEventListener("click", async () => {
        try {
            await cargarClientesYAutos();
        } catch (error) {
            alert(error.message);
            return;
        }

        if (clientes.length === 0) {
            alert("Primero debes registrar al menos un cliente.");
            return;
        }

        if (vehiculos.length === 0) {
            alert("Primero debes registrar al menos un auto para algún cliente.");
            return;
        }

        formularioServicio.reset();
        modoEdicion = false;
        llenarClientes();
        llenarAutosDelCliente("");

        // El ID, el estado (Activo) y la fecha los genera el sistema
        idServicio.value = "Automático";

        tituloModalServicio.textContent = "Registrar servicio";
        descripcionModalServicio.textContent = "Selecciona el cliente y uno de sus autos.";
        guardarServicio.textContent = "Guardar servicio";

        modalServicio.hidden = false;
        clienteServicio.focus();
    });

    // UPDATE - abrir formulario para editar (Req. 19)
    async function abrirModalEditarServicio(id) {
        const servicio = servicios.find((item) => item.idServicio === id);

        if (!servicio) {
            return;
        }

        try {
            await cargarClientesYAutos();
        } catch (error) {
            alert(error.message);
            return;
        }

        modoEdicion = true;
        llenarClientes();

        idServicio.value = servicio.idServicio;
        clienteServicio.value = servicio.idCliente;
        llenarAutosDelCliente(servicio.idCliente);
        autoServicio.value = servicio.idVehiculo;

        tituloModalServicio.textContent = "Editar servicio";
        descripcionModalServicio.textContent = "Modifica el cliente o el auto del servicio.";
        guardarServicio.textContent = "Actualizar servicio";

        modalServicio.hidden = false;
        clienteServicio.focus();
    }

    // ---------- GUARDAR: CREATE (POST) o UPDATE (PUT) ----------
    formularioServicio.addEventListener("submit", async (evento) => {
        evento.preventDefault();

        if (!clienteServicio.value) {
            alert("Debe seleccionar un cliente.");
            clienteServicio.focus();
            return;
        }

        if (!autoServicio.value) {
            alert("Debe seleccionar un auto del cliente.");
            autoServicio.focus();
            return;
        }

        const datos = {
            idCliente: clienteServicio.value,
            idVehiculo: autoServicio.value
        };

        guardarServicio.disabled = true;

        try {
            let resultado;

            if (modoEdicion) {
                resultado = await solicitarAPI(API_SERVICIOS + "/" + idServicio.value, {
                    method: "PUT",
                    body: JSON.stringify(datos)
                });
            } else {
                resultado = await solicitarAPI(API_SERVICIOS, {
                    method: "POST",
                    body: JSON.stringify(datos)
                });
            }

            cerrarModalServicio();
            buscarServicio.value = "";
            await cargarServicios();

            alert(modoEdicion
                ? "Servicio actualizado correctamente."
                : "Servicio registrado correctamente con ID " + resultado.data.idServicio + " (estado Activo).");
        } catch (error) {
            alert(error.message);
        } finally {
            guardarServicio.disabled = false;
        }
    });

    // ---------- BOTONES EDITAR Y ELIMINAR DE LA TABLA ----------
    tablaServicios.addEventListener("click", (evento) => {
        const botonEditar = evento.target.closest(".btn-editar-servicio");
        const botonEliminar = evento.target.closest(".btn-eliminar-servicio");

        if (botonEditar) {
            abrirModalEditarServicio(botonEditar.dataset.id);
            return;
        }

        if (botonEliminar) {
            const servicio = servicios.find((item) => item.idServicio === botonEliminar.dataset.id);

            if (!servicio) {
                return;
            }

            idServicioEliminar = servicio.idServicio;

            eliminarIdServicio.textContent = servicio.idServicio;
            eliminarClienteServicio.textContent = servicio.nombreCliente;
            eliminarAutoServicio.textContent = `${servicio.placaAuto} - ${servicio.descripcionAuto}`;

            modalEliminarServicio.hidden = false;
        }
    });

    // ---------- ELIMINAR (DELETE) (Req. 20) ----------
    cancelarEliminarServicio.addEventListener("click", () => {
        modalEliminarServicio.hidden = true;
        idServicioEliminar = null;
    });

    confirmarEliminarServicio.addEventListener("click", async () => {
        if (!idServicioEliminar) {
            return;
        }

        confirmarEliminarServicio.disabled = true;

        try {
            await solicitarAPI(API_SERVICIOS + "/" + idServicioEliminar, {
                method: "DELETE",
                body: JSON.stringify({ confirmacion: true })
            });

            modalEliminarServicio.hidden = true;
            idServicioEliminar = null;
            await cargarServicios(buscarServicio.value.trim());
            alert("Servicio eliminado correctamente.");
        } catch (error) {
            alert(error.message);
        } finally {
            confirmarEliminarServicio.disabled = false;
        }
    });

    // Al cerrar sesión se limpia la tabla
    if (btnCerrarSesion) {
        btnCerrarSesion.addEventListener("click", () => {
            servicios = [];
            clientes = [];
            vehiculos = [];
            buscarServicio.value = "";
            seccionServicios.hidden = true;
            mostrarMensajeTabla("Consulta los servicios después de iniciar sesión.");
        });
    }
    // Cuando se gestiona un servicio (empleado, horas, valores...) se recarga la tabla
    document.addEventListener("servicios-actualizados", () => {
        cargarServicios(buscarServicio.value.trim());
    });
    mostrarMensajeTabla("Selecciona Servicios para consultar los registros.");
});
