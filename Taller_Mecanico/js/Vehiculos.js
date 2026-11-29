document.addEventListener("DOMContentLoaded", () => {
    const API_BASE_URL = "http://localhost/programacion%203/Taller_Mecanico/panther/backend_panther/panther/rest/";
    const API_TOKEN_KEY = "pantherApiToken";

    const tablaContainer = document.getElementById("tabla-container");
    const listaVehiculos = document.getElementById("lista-vehiculos");
    const emptyState = document.getElementById("empty-state");
    const inputBusqueda = document.getElementById("input-busqueda");
    const modalVehiculo = document.getElementById("modal-vehiculo");
    const formVehiculo = document.getElementById("form-vehiculo");
    const btnAbrirModal = document.getElementById("btn-abrir-modal");
    const btnCerrarModal = document.getElementById("btn-cerrar-modal");
    const btnCancelar = document.getElementById("btn-cancelar");
    const modalTitulo = document.getElementById("modal-titulo");
    const btnGuardar = document.getElementById("btn-guardar");
    const inputId = document.getElementById("vehiculo-id");
    const inputPlaca = document.getElementById("vehiculo-placa");
    const inputMarca = document.getElementById("vehiculo-marca");
    const inputModelo = document.getElementById("vehiculo-modelo");
    const inputAnio = document.getElementById("vehiculo-anio");
    const selectPropietario = document.getElementById("vehiculo-propietario");

    let vehiculos = [];

    async function solicitarApi(recurso, opciones) {
        const token = sessionStorage.getItem(API_TOKEN_KEY);
        if (!token) {
            throw new Error("Falta el token de Panther. Inicia sesión nuevamente.");
        }

        const configuracion = opciones || {};
        const headers = Object.assign({}, configuracion.headers || {}, {
            Authorization: token
        });
        if (configuracion.body) {
            headers["Content-Type"] = "application/json";
        }

        const respuesta = await fetch(
            API_BASE_URL + recurso,
            Object.assign({}, configuracion, { headers: headers })
        );
        const texto = await respuesta.text();
        let resultado = {};

        if (texto) {
            try {
                resultado = JSON.parse(texto);
            } catch (error) {
                throw new Error(`Panther respondió con un formato inesperado (HTTP ${respuesta.status}).`);
            }
        }

        if (!respuesta.ok) {
            const mensaje = typeof resultado.data === "string"
                ? resultado.data
                : resultado.message || `Error HTTP ${respuesta.status}`;
            throw new Error(mensaje);
        }

        return resultado;
    }

    async function cargarClientes() {
        const respuesta = await solicitarApi("persons/");
        if (!Array.isArray(respuesta.data)) {
            throw new Error("La respuesta de clientes no contiene una lista.");
        }

        selectPropietario.innerHTML = '<option value="">Seleccione un cliente registrado...</option>';
        respuesta.data.forEach(cliente => {
            const opcion = document.createElement("option");
            opcion.value = cliente.id;
            opcion.textContent = `${cliente.name || ""} ${cliente.lastName || ""}`.trim();
            selectPropietario.appendChild(opcion);
        });
    }

    async function cargarVehiculos() {
        const respuesta = await solicitarApi("vehiculos/");
        if (!Array.isArray(respuesta.data)) {
            throw new Error("La respuesta de vehículos no contiene una lista.");
        }

        vehiculos = respuesta.data;
        renderizarVehiculos(inputBusqueda.value);
    }

    function crearCelda(valor) {
        const celda = document.createElement("td");
        celda.textContent = valor == null ? "" : String(valor);
        return celda;
    }

    function renderizarVehiculos(filtro) {
        const textoBusqueda = (filtro || "").toLowerCase().trim();
        const filtrados = vehiculos.filter(vehiculo =>
            [
                vehiculo.placa,
                vehiculo.marca,
                vehiculo.modelo,
                vehiculo.anio,
                vehiculo.propietario
            ].some(valor => String(valor || "").toLowerCase().includes(textoBusqueda))
        );

        listaVehiculos.innerHTML = "";

        if (filtrados.length === 0) {
            tablaContainer.classList.add("d-none");
            emptyState.classList.remove("d-none");
            emptyState.innerHTML = textoBusqueda
                ? "<p>No se encontraron vehículos.</p><p>Intenta realizar otra búsqueda.</p>"
                : "<p>Aún no hay vehículos registrados.</p><p>Haz clic en <strong>+ Nuevo vehículo</strong></p>";
            return;
        }

        tablaContainer.classList.remove("d-none");
        emptyState.classList.add("d-none");

        filtrados.forEach(vehiculo => {
            const fila = document.createElement("tr");
            fila.appendChild(crearCelda(vehiculo.placa));
            fila.appendChild(crearCelda(vehiculo.marca));
            fila.appendChild(crearCelda(vehiculo.modelo));
            fila.appendChild(crearCelda(vehiculo.anio));
            fila.appendChild(crearCelda(vehiculo.propietario));

            const acciones = document.createElement("td");
            acciones.className = "acciones";

            const botonEditar = document.createElement("button");
            botonEditar.type = "button";
            botonEditar.className = "btn-editar btn btn-sm btn-outline-light me-2";
            botonEditar.dataset.id = vehiculo.id;
            botonEditar.textContent = "Editar";

            const botonEliminar = document.createElement("button");
            botonEliminar.type = "button";
            botonEliminar.className = "btn-eliminar btn btn-sm btn-outline-danger";
            botonEliminar.dataset.id = vehiculo.id;
            botonEliminar.textContent = "Eliminar";

            acciones.appendChild(botonEditar);
            acciones.appendChild(botonEliminar);
            fila.appendChild(acciones);
            listaVehiculos.appendChild(fila);
        });
    }

    function abrirModal() {
        modalVehiculo.classList.remove("d-none");
    }

    function cerrarModal() {
        modalVehiculo.classList.add("d-none");
        formVehiculo.reset();
        inputId.value = "";
        modalTitulo.textContent = "Registrar nuevo vehículo";
        btnGuardar.textContent = "Registrar vehículo";
    }

    function prepararNuevoVehiculo() {
        formVehiculo.reset();
        inputId.value = "";
        modalTitulo.textContent = "Registrar nuevo vehículo";
        btnGuardar.textContent = "Registrar vehículo";
        abrirModal();
    }

    btnAbrirModal.addEventListener("click", prepararNuevoVehiculo);
    btnCerrarModal.addEventListener("click", cerrarModal);
    btnCancelar.addEventListener("click", cerrarModal);
    inputBusqueda.addEventListener("input", () => renderizarVehiculos(inputBusqueda.value));

    formVehiculo.addEventListener("submit", async event => {
        event.preventDefault();
        if (!formVehiculo.reportValidity()) {
            return;
        }

        const datos = {
            placa: inputPlaca.value.trim().toUpperCase(),
            marca: inputMarca.value.trim(),
            modelo: inputModelo.value.trim(),
            anio: Number(inputAnio.value),
            person_id: Number(selectPropietario.value)
        };

        if (
            !datos.placa || datos.placa.length > 20 ||
            !datos.marca || datos.marca.length > 60 ||
            !datos.modelo || datos.modelo.length > 60 ||
            !Number.isInteger(datos.anio) || datos.anio < 1886 ||
            datos.anio > new Date().getFullYear() + 1 ||
            !Number.isInteger(datos.person_id) || datos.person_id < 1
        ) {
            alert("Verifica los datos del vehículo.");
            return;
        }

        const esEdicion = Boolean(inputId.value);
        const recurso = esEdicion
            ? `vehiculos/${encodeURIComponent(inputId.value)}`
            : "vehiculos/";
        btnGuardar.disabled = true;

        try {
            await solicitarApi(recurso, {
                method: esEdicion ? "PUT" : "POST",
                body: JSON.stringify(datos)
            });
            cerrarModal();
            await cargarVehiculos();
            alert(esEdicion ? "Vehículo actualizado correctamente." : "Vehículo registrado correctamente.");
        } catch (error) {
            alert(`No se pudo guardar el vehículo: ${error.message}`);
        } finally {
            btnGuardar.disabled = false;
        }
    });

    listaVehiculos.addEventListener("click", async event => {
        const boton = event.target.closest("button");
        if (!boton) {
            return;
        }

        const vehiculo = vehiculos.find(item => String(item.id) === String(boton.dataset.id));
        if (!vehiculo) {
            alert("No se encontró el vehículo seleccionado.");
            return;
        }

        if (boton.classList.contains("btn-editar")) {
            inputId.value = vehiculo.id;
            inputPlaca.value = vehiculo.placa || "";
            inputMarca.value = vehiculo.marca || "";
            inputModelo.value = vehiculo.modelo || "";
            inputAnio.value = vehiculo.anio || "";
            selectPropietario.value = String(vehiculo.person_id || "");
            modalTitulo.textContent = "Editar vehículo";
            btnGuardar.textContent = "Guardar cambios";
            abrirModal();
            return;
        }

        if (boton.classList.contains("btn-eliminar")) {
            if (!confirm(`¿Deseas eliminar el vehículo con placa ${vehiculo.placa}?`)) {
                return;
            }

            try {
                await solicitarApi(`vehiculos/${encodeURIComponent(vehiculo.id)}`, { method: "DELETE" });
                await cargarVehiculos();
            } catch (error) {
                alert(`No se pudo eliminar el vehículo: ${error.message}`);
            }
        }
    });

    Promise.all([cargarClientes(), cargarVehiculos()])
        .catch(error => {
            emptyState.classList.remove("d-none");
            emptyState.textContent = `No se pudieron cargar los datos: ${error.message}`;
            tablaContainer.classList.add("d-none");
            btnAbrirModal.disabled = true;
        });
});
