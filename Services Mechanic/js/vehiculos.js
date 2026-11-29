// CRUD VEHÍCULOS - Conectado a Panther (API REST)

document.addEventListener("DOMContentLoaded", () => {

    // CONFIGURACIÓN

    const API_VEHICULOS = "./panther/rest/vehicles";
    const API_CLIENTES = "./panther/rest/clients";
    const TOKEN_KEY = "servicesMechanic.pantherToken";

    let vehiculos = [];
    let clientes = [];
    let modoEdicion = false;
    let idVehiculoEliminar = null;
    let temporizadorBusqueda = null;

    // ELEMENTOS DEL DOM

    const enlaceVehiculos = document.querySelector('.menu-sistema a[href="#vehiculos"]');
    const btnCerrarSesion = document.getElementById("btn-cerrar-sesion");

    const btnNuevoVehiculo = document.getElementById("btn-nuevo-vehiculo");
    const modalVehiculo = document.getElementById("modal-vehiculo");
    const btnCerrarVehiculo = document.getElementById("cerrar-modal-vehiculo");
    const btnCancelarVehiculo = document.getElementById("btn-cancelar-vehiculo");

    const formularioVehiculo = document.getElementById("formulario-vehiculo");
    const tablaVehiculos = document.getElementById("lista-vehiculos");
    const cantidadVehiculos = document.getElementById("cantidad-vehiculos");
    const buscarVehiculo = document.getElementById("buscar-vehiculo");

    const tituloModalVehiculo = document.getElementById("titulo-modal-vehiculo");
    const descripcionModalVehiculo = document.getElementById("descripcion-modal-vehiculo");
    const guardarVehiculo = document.getElementById("guardar-vehiculo");

    // Campos del formulario
    const idVehiculo = document.getElementById("id-vehiculo");
    const placaVehiculo = document.getElementById("placa-vehiculo");
    const marcaVehiculo = document.getElementById("marca-vehiculo");
    const lineaVehiculo = document.getElementById("linea-vehiculo");
    const modeloVehiculo = document.getElementById("modelo-vehiculo");
    const colorVehiculo = document.getElementById("color-vehiculo");
    const propietarioVehiculo = document.getElementById("propietario-vehiculo");

    // Modal eliminar
    const modalEliminarVehiculo = document.getElementById("modal-eliminar-vehiculo");
    const cancelarEliminarVehiculo = document.getElementById("cancelar-eliminar-vehiculo");
    const confirmarEliminarVehiculo = document.getElementById("confirmar-eliminar-vehiculo");
    const eliminarIdVehiculo = document.getElementById("eliminar-id-vehiculo");
    const eliminarPlacaVehiculo = document.getElementById("eliminar-placa-vehiculo");
    const eliminarDescripcionVehiculo = document.getElementById("eliminar-descripcion-vehiculo");

    if (!btnNuevoVehiculo || !modalVehiculo || !formularioVehiculo || !tablaVehiculos) {
        console.error("Faltan elementos del módulo de vehículos.");
        return;
    }

    // El modelo no puede ser mayor al año siguiente al actual
    const anioMaximo = new Date().getFullYear() + 1;
    modeloVehiculo.max = anioMaximo;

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

    // READ - CONSULTAR CLIENTES (para el selector de propietario)

    async function cargarClientes() {
        const resultado = await solicitarAPI(API_CLIENTES, { method: "GET" });

        clientes = resultado.data && Array.isArray(resultado.data.clientes)
            ? resultado.data.clientes
            : [];
    }

    function llenarPropietarios() {
        propietarioVehiculo.innerHTML = "";

        const opcionInicial = document.createElement("option");
        opcionInicial.value = "";
        opcionInicial.textContent = "Seleccione un cliente";
        propietarioVehiculo.appendChild(opcionInicial);

        clientes.forEach((cliente) => {
            const opcion = document.createElement("option");
            opcion.value = cliente.idCliente;
            opcion.textContent = `${cliente.cedula} - ${cliente.nombres} ${cliente.apellidos}`;
            propietarioVehiculo.appendChild(opcion);
        });
    }

    // READ - CONSULTAR VEHÍCULOS

    async function cargarVehiculos(texto = "") {
        try {
            const url = texto
                ? API_VEHICULOS + "?q=" + encodeURIComponent(texto)
                : API_VEHICULOS;

            const resultado = await solicitarAPI(url, { method: "GET" });

            vehiculos = resultado.data && Array.isArray(resultado.data.vehiculos)
                ? resultado.data.vehiculos
                : [];

            mostrarVehiculos(texto);
        } catch (error) {
            vehiculos = [];
            mostrarMensajeTabla(error.message);
        }
    }

    // ---------- FORMATO DE FECHA (03/10/2026, 06:40 p. m.) ----------
    function formatearFecha(fechaTexto) {
        if (!fechaTexto) {
            return "";
        }

        // Panther envía "2026-11-29 12:02:27"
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
        tablaVehiculos.innerHTML = "";

        const fila = document.createElement("tr");
        const celda = document.createElement("td");
        celda.colSpan = 9;
        celda.textContent = mensaje;

        fila.appendChild(celda);
        tablaVehiculos.appendChild(fila);
        cantidadVehiculos.textContent = "0 vehículos";
    }

    function mostrarVehiculos(texto = "") {
        tablaVehiculos.innerHTML = "";

        if (vehiculos.length === 0) {
            mostrarMensajeTabla(
                texto
                    ? "No se encontraron vehículos."
                    : "Todavía no existen vehículos registrados."
            );
            return;
        }

        vehiculos.forEach((vehiculo) => {
            const fila = document.createElement("tr");

            // ID
            const celdaId = document.createElement("td");
            celdaId.textContent = vehiculo.idVehiculo;
            fila.appendChild(celdaId);

            // Placa (con estilo de placa amarilla)
            const celdaPlaca = document.createElement("td");
            const placa = document.createElement("span");
            placa.className = "placa-tabla";
            placa.textContent = vehiculo.placa;
            celdaPlaca.appendChild(placa);
            fila.appendChild(celdaPlaca);

            // Resto de datos
            const datosVehiculo = [
                vehiculo.marca,
                vehiculo.linea,
                vehiculo.modelo,
                vehiculo.color,
                vehiculo.propietario,
                formatearFecha(vehiculo.fechaIngreso)
            ];

            datosVehiculo.forEach((dato) => {
                const celda = document.createElement("td");
                celda.textContent = dato;
                fila.appendChild(celda);
            });

            // Botones
            const celdaAcciones = document.createElement("td");

            const botonEditar = document.createElement("button");
            botonEditar.type = "button";
            botonEditar.className = "btn-editar-vehiculo";
            botonEditar.dataset.id = vehiculo.idVehiculo;
            botonEditar.textContent = "Editar";

            const botonEliminar = document.createElement("button");
            botonEliminar.type = "button";
            botonEliminar.className = "btn-eliminar-vehiculo";
            botonEliminar.dataset.id = vehiculo.idVehiculo;
            botonEliminar.textContent = "Eliminar";

            celdaAcciones.appendChild(botonEditar);
            celdaAcciones.appendChild(botonEliminar);
            fila.appendChild(celdaAcciones);

            tablaVehiculos.appendChild(fila);
        });

        cantidadVehiculos.textContent =
            `${vehiculos.length} ${vehiculos.length === 1 ? "vehículo" : "vehículos"}`;
    }

    // ---------- BUSCAR (en la base de datos) ----------
    buscarVehiculo.addEventListener("input", () => {
        clearTimeout(temporizadorBusqueda);

        // Espera a que el usuario deje de escribir para no consultar en cada tecla
        temporizadorBusqueda = setTimeout(() => {
            cargarVehiculos(buscarVehiculo.value.trim());
        }, 400);
    });

    // Al entrar a la sección Vehículos se consulta la base de datos
    if (enlaceVehiculos) {
        enlaceVehiculos.addEventListener("click", () => {
            buscarVehiculo.value = "";
            cargarVehiculos();
        });
    }

    // ---------- ABRIR Y CERRAR EL MODAL ----------
    function cerrarModalVehiculo() {
        formularioVehiculo.reset();
        modalVehiculo.hidden = true;
    }

    btnNuevoVehiculo.addEventListener("click", async () => {
        try {
            await cargarClientes();
        } catch (error) {
            alert(error.message);
            return;
        }

        // Un vehículo siempre debe tener dueño
        if (clientes.length === 0) {
            alert("Primero debes registrar al menos un cliente para asignarle el vehículo.");
            return;
        }

        formularioVehiculo.reset();
        modoEdicion = false;
        llenarPropietarios();

        // El ID lo genera la base de datos al guardar
        idVehiculo.value = "Automático";

        tituloModalVehiculo.textContent = "Registrar vehículo";
        descripcionModalVehiculo.textContent = "Ingresa la información del nuevo vehículo.";
        guardarVehiculo.textContent = "Guardar vehículo";

        modalVehiculo.hidden = false;
        placaVehiculo.focus();
    });

    async function abrirModalEditarVehiculo(id) {
        const vehiculo = vehiculos.find((item) => item.idVehiculo === id);

        if (!vehiculo) {
            return;
        }

        try {
            await cargarClientes();
        } catch (error) {
            alert(error.message);
            return;
        }

        modoEdicion = true;
        llenarPropietarios();

        idVehiculo.value = vehiculo.idVehiculo;
        placaVehiculo.value = vehiculo.placa;
        marcaVehiculo.value = vehiculo.marca;
        lineaVehiculo.value = vehiculo.linea;
        modeloVehiculo.value = vehiculo.modelo;
        colorVehiculo.value = vehiculo.color;
        propietarioVehiculo.value = vehiculo.idCliente;

        tituloModalVehiculo.textContent = "Editar vehículo";
        descripcionModalVehiculo.textContent = "Modifica la información del vehículo.";
        guardarVehiculo.textContent = "Actualizar vehículo";

        modalVehiculo.hidden = false;
        placaVehiculo.focus();
    }

    btnCerrarVehiculo.addEventListener("click", cerrarModalVehiculo);
    btnCancelarVehiculo.addEventListener("click", cerrarModalVehiculo);

    // La placa se escribe siempre en mayúsculas
    placaVehiculo.addEventListener("input", () => {
        placaVehiculo.value = placaVehiculo.value.toUpperCase();
    });

    // ---------- VALIDAR (antes de enviar a Panther) ----------
    function validarDatosVehiculo() {
        const placa = placaVehiculo.value.trim().toUpperCase();
        const marca = marcaVehiculo.value.trim();
        const linea = lineaVehiculo.value.trim();
        const modelo = modeloVehiculo.value.trim();
        const color = colorVehiculo.value.trim();
        const propietario = propietarioVehiculo.value;
        const patronTexto = /^[A-Za-zÁÉÍÓÚáéíóúÑñÜü\s-]+$/;

        if (!placa || !marca || !linea || !modelo || !color || !propietario) {
            alert("Todos los campos son obligatorios.");
            return false;
        }

        // Placa de carro en Colombia: 3 letras y 3 números (ABC123)
        if (!/^[A-Z]{3}\d{3}$/.test(placa)) {
            alert("La placa debe tener 3 letras y 3 números. Ejemplo: ABC123");
            placaVehiculo.focus();
            return false;
        }

        if (!patronTexto.test(marca)) {
            alert("La marca solo debe contener letras.");
            marcaVehiculo.focus();
            return false;
        }

        if (!/^[A-Za-zÁÉÍÓÚáéíóúÑñÜü0-9\s.-]+$/.test(linea)) {
            alert("La línea solo permite letras, números, espacios, puntos y guiones.");
            lineaVehiculo.focus();
            return false;
        }

        const anio = Number(modelo);

        if (!Number.isInteger(anio) || anio < 1950 || anio > anioMaximo) {
            alert(`El modelo debe ser un año entre 1950 y ${anioMaximo}.`);
            modeloVehiculo.focus();
            return false;
        }

        if (!patronTexto.test(color)) {
            alert("El color solo debe contener letras.");
            colorVehiculo.focus();
            return false;
        }

        return true;
    }

    // ---------- GUARDAR: CREATE (POST) o UPDATE (PUT) ----------
    formularioVehiculo.addEventListener("submit", async (evento) => {
        evento.preventDefault();

        if (!validarDatosVehiculo()) {
            return;
        }

        const datos = {
            placa: placaVehiculo.value.trim().toUpperCase(),
            marca: marcaVehiculo.value.trim(),
            linea: lineaVehiculo.value.trim(),
            modelo: Number(modeloVehiculo.value),
            color: colorVehiculo.value.trim(),
            idCliente: propietarioVehiculo.value
        };

        guardarVehiculo.disabled = true;

        try {
            let resultado;

            if (modoEdicion) {
                resultado = await solicitarAPI(API_VEHICULOS + "/" + idVehiculo.value, {
                    method: "PUT",
                    body: JSON.stringify(datos)
                });
            } else {
                resultado = await solicitarAPI(API_VEHICULOS, {
                    method: "POST",
                    body: JSON.stringify(datos)
                });
            }

            cerrarModalVehiculo();
            buscarVehiculo.value = "";
            await cargarVehiculos();

            alert(modoEdicion
                ? "Vehículo actualizado correctamente."
                : "Vehículo registrado correctamente con ID " + resultado.data.idVehiculo + ".");
        } catch (error) {
            alert(error.message);
        } finally {
            guardarVehiculo.disabled = false;
        }
    });

    // ---------- BOTONES EDITAR Y ELIMINAR DE LA TABLA ----------
    tablaVehiculos.addEventListener("click", (evento) => {
        const botonEditar = evento.target.closest(".btn-editar-vehiculo");
        const botonEliminar = evento.target.closest(".btn-eliminar-vehiculo");

        if (botonEditar) {
            abrirModalEditarVehiculo(botonEditar.dataset.id);
            return;
        }

        if (botonEliminar) {
            const vehiculo = vehiculos.find(
                (item) => item.idVehiculo === botonEliminar.dataset.id
            );

            if (!vehiculo) {
                return;
            }

            idVehiculoEliminar = vehiculo.idVehiculo;

            eliminarIdVehiculo.textContent = vehiculo.idVehiculo;
            eliminarPlacaVehiculo.textContent = vehiculo.placa;
            eliminarDescripcionVehiculo.textContent =
                `${vehiculo.marca} ${vehiculo.linea} ${vehiculo.modelo}`;

            modalEliminarVehiculo.hidden = false;
        }
    });

    // ---------- ELIMINAR (DELETE) ----------
    cancelarEliminarVehiculo.addEventListener("click", () => {
        modalEliminarVehiculo.hidden = true;
        idVehiculoEliminar = null;
    });

    confirmarEliminarVehiculo.addEventListener("click", async () => {
        if (!idVehiculoEliminar) {
            return;
        }

        confirmarEliminarVehiculo.disabled = true;

        try {
            await solicitarAPI(API_VEHICULOS + "/" + idVehiculoEliminar, {
                method: "DELETE",
                body: JSON.stringify({ confirmacion: true })
            });

            modalEliminarVehiculo.hidden = true;
            idVehiculoEliminar = null;
            await cargarVehiculos(buscarVehiculo.value.trim());
            alert("Vehículo eliminado correctamente.");
        } catch (error) {
            alert(error.message);
        } finally {
            confirmarEliminarVehiculo.disabled = false;
        }
    });

    // Al cerrar sesión se limpia la tabla
    if (btnCerrarSesion) {
        btnCerrarSesion.addEventListener("click", () => {
            vehiculos = [];
            clientes = [];
            buscarVehiculo.value = "";
            mostrarMensajeTabla("Consulta los vehículos después de iniciar sesión.");
        });
    }

    mostrarMensajeTabla("Selecciona Vehículos para consultar los registros.");
});
