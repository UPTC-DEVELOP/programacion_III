// GESTIÓN DEL SERVICIO - Requerimientos 21 al 25 y 27 del DAD
// Asignar empleado, registrar repuestos y horas, calcular valor e IVA y finalizar.

document.addEventListener("DOMContentLoaded", () => {

    // CONFIGURACIÓN

    const API_GESTION = "./panther/rest/serviceactions";
    const API_REPUESTOS = "./panther/rest/spareparts";
    const TOKEN_KEY = "servicesMechanic.pantherToken";

    let servicioActual = null;

    // ELEMENTOS DEL DOM

    const tablaServicios = document.getElementById("lista-servicios");
    const modal = document.getElementById("modal-gestion-servicio");
    const btnCerrar = document.getElementById("cerrar-gestion-servicio");
    const titulo = document.getElementById("titulo-gestion-servicio");
    const resumen = document.getElementById("resumen-gestion-servicio");
    const mensaje = document.getElementById("mensaje-gestion-servicio");

    const empleadoActual = document.getElementById("empleado-actual-servicio");
    const formAsignarEmpleado = document.getElementById("form-asignar-empleado");
    const selectEmpleado = document.getElementById("select-empleado-servicio");
    const btnAsignarEmpleado = document.getElementById("btn-asignar-empleado");

    const listaRepuestos = document.getElementById("lista-repuestos-servicio");
    const selectRepuesto = document.getElementById("select-repuesto-servicio");
    const btnAgregarRepuesto = document.getElementById("btn-agregar-repuesto");

    const inputHoras = document.getElementById("horas-servicio");
    const btnGuardarHoras = document.getElementById("btn-guardar-horas");

    const inputValorHora = document.getElementById("valor-hora-servicio");
    const inputUtilidad = document.getElementById("utilidad-servicio");
    const btnCalcularValor = document.getElementById("btn-calcular-valor");
    const btnCalcularIva = document.getElementById("btn-calcular-iva");
    const resumenValores = document.getElementById("resumen-valores-servicio");

    const btnFinalizar = document.getElementById("btn-finalizar-servicio");

    if (!tablaServicios || !modal || !selectEmpleado || !btnFinalizar) {
        console.error("Faltan elementos de la gestión de servicios.");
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
            const texto =
                typeof resultado.data === "string"
                    ? resultado.data
                    : "No fue posible completar la operación (HTTP " + respuesta.status + ").";

            throw new Error(texto);
        }

        return resultado;
    }

    // ---------- UTILIDADES ----------
    const formatoPesos = new Intl.NumberFormat("es-CO", {
        style: "currency",
        currency: "COP",
        minimumFractionDigits: 0,
        maximumFractionDigits: 2
    });

    function pesos(valor) {
        return valor === null || valor === undefined ? "—" : formatoPesos.format(valor);
    }

    function mostrarMensaje(texto, tipo) {
        mensaje.textContent = texto;
        mensaje.className = "mensaje-gestion " + tipo;
    }

    function llenarSelect(select, textoInicial, opciones) {
        select.innerHTML = "";

        const opcionInicial = document.createElement("option");
        opcionInicial.value = "";
        opcionInicial.textContent = textoInicial;
        select.appendChild(opcionInicial);

        opciones.forEach((item) => {
            const opcion = document.createElement("option");
            opcion.value = item.valor;
            opcion.textContent = item.texto;
            select.appendChild(opcion);
        });
    }

    // Avisa al módulo de servicios para que recargue la tabla
    function avisarCambio() {
        document.dispatchEvent(new CustomEvent("servicios-actualizados"));
    }

    // ---------- ABRIR LA VENTANA ----------
    async function abrirGestion(idServicio) {
        try {
            const respuesta = await solicitarAPI(API_GESTION + "/" + idServicio, { method: "GET" });
            servicioActual = respuesta.data.servicio;

            await cargarListas();

            inputValorHora.value = servicioActual.valorHora ?? "";
            inputUtilidad.value = servicioActual.porcentajeUtilidad ?? "";
            mostrarMensaje("", "");
            mostrarServicio();

            modal.hidden = false;
        } catch (error) {
            alert(error.message);
        }
    }

    // Empleados disponibles y repuestos registrados
    async function cargarListas() {
        const respuestaEmpleados = await solicitarAPI(API_GESTION + "/empleados", { method: "GET" });
        const respuestaRepuestos = await solicitarAPI(API_REPUESTOS, { method: "GET" });

        const empleados = respuestaEmpleados.data.empleados || [];
        const repuestos = respuestaRepuestos.data.repuestos || [];

        llenarSelect(
            selectEmpleado,
            empleados.length === 0 ? "No hay empleados disponibles" : "Seleccione un empleado disponible",
            empleados.map((empleado) => ({
                valor: empleado.idEmpleado,
                texto: `${empleado.nombreEmpleado} - ${empleado.cargo}`
            }))
        );

        llenarSelect(
            selectRepuesto,
            repuestos.length === 0 ? "No hay repuestos registrados" : "Seleccione un repuesto",
            repuestos.map((repuesto) => ({
                valor: repuesto.idRepuesto,
                texto: `${repuesto.referencia} - ${repuesto.descripcion} (${pesos(Number(repuesto.precio))})`
            }))
        );
    }

    // ---------- PINTAR LA INFORMACIÓN DEL SERVICIO ----------
    function mostrarServicio() {
        const s = servicioActual;
        const activo = s.estadoServicio === "Activo";
        const tieneEmpleado = s.idEmpleado !== null;

        titulo.textContent = `Gestionar servicio ${s.idServicio}`;
        resumen.textContent = `${s.nombreCliente} · ${s.placaAuto} (${s.descripcionAuto}) · Estado: ${s.estadoServicio}`;

        // 1. Empleado
        empleadoActual.textContent = tieneEmpleado
            ? `${s.nombreEmpleado} (ID ${s.idEmpleado})`
            : "Sin empleado asignado.";
        formAsignarEmpleado.hidden = tieneEmpleado || !activo;
        btnAsignarEmpleado.disabled = tieneEmpleado || !activo;

        // 2. Repuestos
        listaRepuestos.innerHTML = "";

        if (s.repuestos.length === 0) {
            const fila = document.createElement("tr");
            const celda = document.createElement("td");
            celda.colSpan = 4;
            celda.textContent = "No se han registrado repuestos.";
            fila.appendChild(celda);
            listaRepuestos.appendChild(fila);
        }

        s.repuestos.forEach((repuesto) => {
            const fila = document.createElement("tr");

            [repuesto.referencia, repuesto.descripcion, repuesto.marca, pesos(repuesto.precio)].forEach((dato) => {
                const celda = document.createElement("td");
                celda.textContent = dato;
                fila.appendChild(celda);
            });

            listaRepuestos.appendChild(fila);
        });

        selectRepuesto.disabled = !activo || !tieneEmpleado;
        btnAgregarRepuesto.disabled = !activo || !tieneEmpleado;

        // 3. Horas
        inputHoras.value = s.horasEmpleadas ?? "";
        inputHoras.disabled = !activo || !tieneEmpleado;
        btnGuardarHoras.disabled = !activo || !tieneEmpleado;

        // 4 y 5. Valor e IVA
        btnCalcularValor.disabled = s.horasEmpleadas === null;
        btnCalcularIva.disabled = s.valorServicio === null;

        const filas = [
            ["Mano de obra (horas × valor hora)", pesos(s.costoManoObra)],
            ["Repuestos", pesos(s.costoRepuestos)],
            ["Utilidad", pesos(s.valorUtilidad)],
            ["Valor del servicio (antes de IVA)", pesos(s.valorServicio)],
            [`IVA (${s.porcentajeIVA} %)`, pesos(s.valorIVA)],
            ["Total con IVA", pesos(s.totalConIVA)]
        ];

        resumenValores.innerHTML = "";

        filas.forEach(([etiqueta, valor], indice) => {
            const dt = document.createElement("dt");
            const dd = document.createElement("dd");
            dt.textContent = etiqueta;
            dd.textContent = valor;

            if (indice === filas.length - 1) {
                dd.className = "total-servicio";
            }

            resumenValores.appendChild(dt);
            resumenValores.appendChild(dd);
        });

        // 6. Finalizar
        btnFinalizar.disabled = !activo || !tieneEmpleado || s.horasEmpleadas === null;
        btnFinalizar.textContent = activo ? "Finalizar servicio" : "Servicio finalizado";
    }

    // ---------- EJECUTAR UNA ACCIÓN ----------
    async function ejecutarAccion(url, metodo, datos, boton) {
        boton.disabled = true;

        try {
            const respuesta = await solicitarAPI(url, {
                method: metodo,
                body: JSON.stringify(datos)
            });

            servicioActual = respuesta.data.servicio;
            await cargarListas();
            mostrarServicio();
            mostrarMensaje(respuesta.data.message, "exito");
            avisarCambio();
        } catch (error) {
            mostrarMensaje(error.message, "error");
            mostrarServicio();
        }
    }

    // Req. 21: asignar empleado
    btnAsignarEmpleado.addEventListener("click", () => {
        if (!selectEmpleado.value) {
            mostrarMensaje("Seleccione un empleado disponible.", "error");
            return;
        }

        ejecutarAccion(
            `${API_GESTION}/${servicioActual.idServicio}/empleado`,
            "PUT",
            { idEmpleado: selectEmpleado.value },
            btnAsignarEmpleado
        );
    });

    // Req. 22: registrar repuesto utilizado
    btnAgregarRepuesto.addEventListener("click", () => {
        if (!selectRepuesto.value) {
            mostrarMensaje("Seleccione un repuesto.", "error");
            return;
        }

        ejecutarAccion(
            `${API_GESTION}/${servicioActual.idServicio}/repuestos`,
            "POST",
            { idRepuesto: selectRepuesto.value },
            btnAgregarRepuesto
        );
    });

    // Req. 23: registrar horas (se permiten decimales, ej. 1.5)
    btnGuardarHoras.addEventListener("click", () => {
        const horas = Number(inputHoras.value);

        if (!inputHoras.value || !(horas > 0) || horas > 999.99) {
            mostrarMensaje("Las horas deben ser un número mayor que cero (ej. 2.5).", "error");
            inputHoras.focus();
            return;
        }

        ejecutarAccion(
            `${API_GESTION}/${servicioActual.idServicio}/horas`,
            "PUT",
            { horasEmpleadas: horas },
            btnGuardarHoras
        );
    });

    // Req. 24: calcular valor del servicio
    btnCalcularValor.addEventListener("click", () => {
        const valorHora = Number(inputValorHora.value);
        const utilidad = Number(inputUtilidad.value);

        if (!inputValorHora.value || !(valorHora > 0)) {
            mostrarMensaje("El valor de la hora debe ser mayor que cero.", "error");
            inputValorHora.focus();
            return;
        }

        if (inputUtilidad.value === "" || utilidad < 0) {
            mostrarMensaje("El porcentaje de utilidad debe ser mayor o igual a cero.", "error");
            inputUtilidad.focus();
            return;
        }

        ejecutarAccion(
            `${API_GESTION}/${servicioActual.idServicio}/valor`,
            "PUT",
            { valorHora: valorHora, porcentajeUtilidad: utilidad },
            btnCalcularValor
        );
    });

    // Req. 25: calcular IVA del 19 %
    btnCalcularIva.addEventListener("click", () => {
        ejecutarAccion(
            `${API_GESTION}/${servicioActual.idServicio}/iva`,
            "PUT",
            {},
            btnCalcularIva
        );
    });

    // Req. 27: finalizar servicio
    btnFinalizar.addEventListener("click", () => {
        const confirmar = confirm(
            "¿Finalizar el servicio? El empleado quedará disponible y ya no se podrán agregar repuestos ni horas."
        );

        if (!confirmar) {
            return;
        }

        ejecutarAccion(
            `${API_GESTION}/${servicioActual.idServicio}/finalizar`,
            "PUT",
            {},
            btnFinalizar
        );
    });

    // ---------- ABRIR DESDE LA TABLA Y CERRAR ----------
    tablaServicios.addEventListener("click", (evento) => {
        const botonGestionar = evento.target.closest(".btn-gestionar-servicio");

        if (botonGestionar) {
            abrirGestion(botonGestionar.dataset.id);
        }
    });

    btnCerrar.addEventListener("click", () => {
        modal.hidden = true;
        servicioActual = null;
    });

    // Si se cambia de sección o se cierra sesión, se cierra la ventana
    document.querySelectorAll(".menu-sistema a, #btn-cerrar-sesion").forEach((elemento) => {
        elemento.addEventListener("click", () => {
            modal.hidden = true;
            servicioActual = null;
        });
    });
});