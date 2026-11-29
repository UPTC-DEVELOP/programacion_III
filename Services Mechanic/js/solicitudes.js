(() => {
  "use strict";

  const SOLICITUDES_ENDPOINT = "./panther/rest/solicitudes";
  const PANTHER_TOKEN_KEY = "servicesMechanic.pantherToken";
  const ESTADOS = ["NUEVA", "EN_GESTION", "ATENDIDA", "DESCARTADA"];
  const TRANSICIONES = {
    NUEVA: ["EN_GESTION", "DESCARTADA"],
    EN_GESTION: ["ATENDIDA", "DESCARTADA"],
    ATENDIDA: [],
    DESCARTADA: []
  };
  const ETIQUETAS_ESTADO = {
    NUEVA: "Nueva",
    EN_GESTION: "En gestión",
    ATENDIDA: "Atendida",
    DESCARTADA: "Descartada"
  };
  const ETIQUETAS_PLAN = {
    basico: "Plan Básico",
    profesional: "Plan Profesional",
    info: "Solo información"
  };

  document.addEventListener("DOMContentLoaded", () => {
    const enlace = document.querySelector(
      '.menu-sistema a[href="#solicitudes"]'
    );
    const enlacesMenu = document.querySelectorAll(".menu-sistema a");
    const seccion = document.getElementById("solicitudes");
    const tituloTopbar = document.querySelector(".topbar-sistema h2");
    const subtituloTopbar = document.querySelector(".topbar-sistema p");
    const buscar = document.getElementById("buscar-solicitud");
    const cantidad = document.getElementById("cantidad-solicitudes");
    const mensaje = document.getElementById("mensaje-solicitudes");
    const tabla = document.getElementById("lista-solicitudes");
    const modal = document.getElementById("modal-solicitud");
    const cerrarModal = document.getElementById("cerrar-modal-solicitud");
    const cancelarEstado = document.getElementById("cancelar-estado-solicitud");
    const formularioEstado = document.getElementById(
      "formulario-estado-solicitud"
    );
    const nuevoEstado = document.getElementById("nuevo-estado-solicitud");
    const ayudaEstado = document.getElementById("ayuda-estado-solicitud");
    const guardarEstado = document.getElementById("guardar-estado-solicitud");
    const botonCerrarSesion = document.getElementById("btn-cerrar-sesion");
    const detalles = {
      idSolicitud: document.getElementById("detalle-solicitud-id"),
      nombreContacto: document.getElementById("detalle-solicitud-contacto"),
      nombreTaller: document.getElementById("detalle-solicitud-taller"),
      correo: document.getElementById("detalle-solicitud-correo"),
      telefono: document.getElementById("detalle-solicitud-telefono"),
      numeroEmpleados: document.getElementById("detalle-solicitud-empleados"),
      planInteres: document.getElementById("detalle-solicitud-plan"),
      estado: document.getElementById("detalle-solicitud-estado"),
      fechaCreacion: document.getElementById("detalle-solicitud-fecha"),
      fechaActualizacion: document.getElementById(
        "detalle-solicitud-actualizacion"
      ),
      fechaCambioEstado: document.getElementById("detalle-solicitud-cambio"),
      actualizadaPor: document.getElementById("detalle-solicitud-usuario"),
      mensaje: document.getElementById("detalle-solicitud-mensaje")
    };

    if (
      !enlace ||
      !seccion ||
      !buscar ||
      !cantidad ||
      !mensaje ||
      !tabla ||
      !modal ||
      !cerrarModal ||
      !cancelarEstado ||
      !formularioEstado ||
      !nuevoEstado ||
      !ayudaEstado ||
      !guardarEstado ||
      Object.values(detalles).some((elemento) => !elemento)
    ) {
      console.error("Faltan elementos del módulo de solicitudes.");
      return;
    }

    let solicitudes = [];
    let solicitudActual = null;
    let temporizadorBusqueda = null;
    let controladorConsulta = null;

    class ErrorSolicitudes extends Error {
      constructor(texto, status = 0, contenido = null) {
        super(texto);
        this.name = "ErrorSolicitudes";
        this.status = status;
        this.contenido = contenido;
      }
    }

    function obtenerToken() {
      let token = "";

      try {
        token = sessionStorage.getItem(PANTHER_TOKEN_KEY) || "";
      } catch (error) {
        throw new ErrorSolicitudes(
          "No fue posible consultar la sesión de Panther."
        );
      }

      token = token.trim();

      if (!token) {
        throw new ErrorSolicitudes(
          "La sesión no está autenticada. Inicia sesión nuevamente."
        );
      }

      return token;
    }

    function mensajeRespuesta(contenido, alternativo) {
      if (contenido && typeof contenido.data === "string") {
        return contenido.data.slice(0, 180);
      }

      if (contenido && typeof contenido.data?.mensaje === "string") {
        return contenido.data.mensaje.slice(0, 180);
      }

      return alternativo;
    }

    async function solicitarPanther(ruta, opciones = {}) {
      let respuesta;

      try {
        respuesta = await fetch(ruta, {
          ...opciones,
          cache: "no-store",
          headers: {
            Accept: "application/json",
            Authorization: `Bearer ${obtenerToken()}`,
            ...(opciones.body !== undefined
              ? { "Content-Type": "application/json" }
              : {}),
            ...(opciones.headers || {})
          }
        });
      } catch (error) {
        if (error && error.name === "AbortError") {
          throw error;
        }

        throw new ErrorSolicitudes("No fue posible conectar con Panther.");
      }

      let contenido;

      try {
        contenido = await respuesta.json();
      } catch (error) {
        throw new ErrorSolicitudes(
          "Panther devolvió una respuesta que no es JSON válido.",
          respuesta.status
        );
      }

      if (
        !respuesta.ok ||
        Number(contenido && contenido.code) !== respuesta.status
      ) {
        throw new ErrorSolicitudes(
          mensajeRespuesta(
            contenido,
            `Panther rechazó la solicitud HTTP ${respuesta.status}.`
          ),
          respuesta.status,
          contenido
        );
      }

      return contenido;
    }

    function mostrarMensaje(texto, tipo = "") {
      mensaje.textContent = String(texto).slice(0, 180);
      mensaje.className = `mensaje-solicitudes${tipo ? ` ${tipo}` : ""}`;
      mensaje.hidden = false;
    }

    function ocultarMensaje() {
      mensaje.textContent = "";
      mensaje.className = "mensaje-solicitudes";
      mensaje.hidden = true;
    }

    function formatearFecha(valor) {
      if (!valor) {
        return "—";
      }

      const fecha = new Date(valor);

      if (Number.isNaN(fecha.getTime())) {
        return valor;
      }

      return fecha.toLocaleString("es-CO", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit"
      });
    }

    function normalizarResumen(valor) {
      const camposTexto = [
        "nombreContacto",
        "nombreTaller",
        "correo",
        "telefono",
        "planInteres",
        "estado",
        "fechaCreacion",
        "fechaActualizacion"
      ];

      if (
        !valor ||
        !Number.isInteger(valor.idSolicitud) ||
        valor.idSolicitud < 1 ||
        camposTexto.some((campo) => typeof valor[campo] !== "string") ||
        !ESTADOS.includes(valor.estado) ||
        !Object.prototype.hasOwnProperty.call(
          ETIQUETAS_PLAN,
          valor.planInteres
        ) ||
        (valor.numeroEmpleados !== null &&
          (!Number.isInteger(valor.numeroEmpleados) ||
            valor.numeroEmpleados < 1 ||
            valor.numeroEmpleados > 500))
      ) {
        throw new ErrorSolicitudes(
          "Panther devolvió una solicitud con formato no válido."
        );
      }

      return { ...valor };
    }

    function normalizarDetalle(valor) {
      const solicitud = normalizarResumen(valor);

      if (
        typeof valor.mensaje !== "string" ||
        (valor.fechaCambioEstado !== null &&
          typeof valor.fechaCambioEstado !== "string") ||
        (valor.actualizadaPor !== null &&
          (!Number.isInteger(valor.actualizadaPor) || valor.actualizadaPor < 1))
      ) {
        throw new ErrorSolicitudes(
          "Panther devolvió un detalle de solicitud incompleto."
        );
      }

      return solicitud;
    }

    function mostrarFilaInformativa(texto) {
      tabla.innerHTML = "";
      const fila = document.createElement("tr");
      const celda = document.createElement("td");
      celda.colSpan = 9;
      celda.textContent = texto;
      fila.appendChild(celda);
      tabla.appendChild(fila);
      cantidad.textContent = "0 solicitudes";
    }

    function crearCelda(fila, valor) {
      const celda = document.createElement("td");
      celda.textContent = valor;
      fila.appendChild(celda);
      return celda;
    }

    function mostrarSolicitudes(lista, textoVacio) {
      tabla.innerHTML = "";
      solicitudes = lista;

      if (lista.length === 0) {
        mostrarFilaInformativa(
          textoVacio || "No se encontraron solicitudes recibidas."
        );
        return;
      }

      lista.forEach((solicitud) => {
        const fila = document.createElement("tr");
        crearCelda(fila, solicitud.idSolicitud);
        crearCelda(fila, solicitud.nombreContacto);
        crearCelda(fila, solicitud.nombreTaller);
        crearCelda(fila, solicitud.correo);
        crearCelda(fila, solicitud.telefono);
        crearCelda(fila, ETIQUETAS_PLAN[solicitud.planInteres]);
        crearCelda(fila, formatearFecha(solicitud.fechaCreacion));

        const celdaEstado = crearCelda(fila, "");
        const estado = document.createElement("span");
        estado.className = `estado-solicitud estado-${solicitud.estado.toLowerCase()}`;
        estado.textContent = ETIQUETAS_ESTADO[solicitud.estado];
        celdaEstado.appendChild(estado);

        const acciones = crearCelda(fila, "");
        const ver = document.createElement("button");
        ver.type = "button";
        ver.className = "btn-ver-solicitud";
        ver.dataset.id = String(solicitud.idSolicitud);
        ver.textContent = "Ver detalle";
        acciones.appendChild(ver);
        tabla.appendChild(fila);
      });

      cantidad.textContent = `${lista.length} ${
        lista.length === 1 ? "solicitud" : "solicitudes"
      }`;
    }

    function validarColeccion(contenido) {
      const datos = contenido && contenido.data;
      const paginacion = datos && datos.paginacion;

      if (
        contenido.state !== "OK" ||
        Number(contenido.code) !== 200 ||
        !datos ||
        !Array.isArray(datos.solicitudes) ||
        !paginacion ||
        !Number.isInteger(paginacion.totalPaginas) ||
        paginacion.totalPaginas < 0
      ) {
        throw new ErrorSolicitudes(
          "Panther devolvió una consulta de solicitudes incompleta."
        );
      }

      return datos;
    }

    async function consultarPagina(criterio, pagina, signal) {
      const parametros = new URLSearchParams({
        pagina: String(pagina),
        limite: "100"
      });

      if (criterio) {
        parametros.set("q", criterio);
      }

      const contenido = await solicitarPanther(
        `${SOLICITUDES_ENDPOINT}?${parametros.toString()}`,
        { method: "GET", signal }
      );

      return validarColeccion(contenido);
    }

    async function cargarSolicitudes(criterio = "") {
      const criterioLimpio = criterio.trim();

      if (Array.from(criterioLimpio).length > 80) {
        mostrarMensaje(
          "El criterio de búsqueda permite máximo 80 caracteres.",
          "error"
        );
        return;
      }

      if (controladorConsulta) {
        controladorConsulta.abort();
      }

      const controladorActual = new AbortController();
      controladorConsulta = controladorActual;
      mostrarFilaInformativa("Consultando solicitudes...");
      ocultarMensaje();

      try {
        const primeraPagina = await consultarPagina(
          criterioLimpio,
          1,
          controladorActual.signal
        );
        const lista = primeraPagina.solicitudes.map(normalizarResumen);

        for (
          let pagina = 2;
          pagina <= primeraPagina.paginacion.totalPaginas;
          pagina++
        ) {
          const datos = await consultarPagina(
            criterioLimpio,
            pagina,
            controladorActual.signal
          );
          lista.push(...datos.solicitudes.map(normalizarResumen));
        }

        mostrarSolicitudes(lista, primeraPagina.mensaje);
      } catch (error) {
        if (error && error.name === "AbortError") {
          return;
        }

        const texto =
          error instanceof Error
            ? error.message
            : "No fue posible consultar las solicitudes.";
        mostrarFilaInformativa(texto);
        mostrarMensaje(texto, "error");
      } finally {
        if (controladorConsulta === controladorActual) {
          controladorConsulta = null;
        }
      }
    }

    function configurarTransiciones(estadoActual) {
      const disponibles = TRANSICIONES[estadoActual] || [];
      nuevoEstado.innerHTML = "";

      if (disponibles.length === 0) {
        const opcion = document.createElement("option");
        opcion.value = "";
        opcion.textContent = "Estado terminal";
        nuevoEstado.appendChild(opcion);
        nuevoEstado.disabled = true;
        guardarEstado.disabled = true;
        ayudaEstado.textContent = "Esta solicitud no admite más cambios de estado.";
        return;
      }

      const opcionInicial = document.createElement("option");
      opcionInicial.value = "";
      opcionInicial.textContent = "Selecciona el nuevo estado";
      nuevoEstado.appendChild(opcionInicial);

      disponibles.forEach((valor) => {
        const opcion = document.createElement("option");
        opcion.value = valor;
        opcion.textContent = ETIQUETAS_ESTADO[valor];
        nuevoEstado.appendChild(opcion);
      });

      nuevoEstado.disabled = false;
      guardarEstado.disabled = false;
      ayudaEstado.textContent = "Selecciona una transición permitida.";
    }

    function mostrarDetalle(solicitud) {
      solicitudActual = solicitud;
      detalles.idSolicitud.textContent = solicitud.idSolicitud;
      detalles.nombreContacto.textContent = solicitud.nombreContacto;
      detalles.nombreTaller.textContent = solicitud.nombreTaller;
      detalles.correo.textContent = solicitud.correo;
      detalles.telefono.textContent = solicitud.telefono;
      detalles.numeroEmpleados.textContent =
        solicitud.numeroEmpleados === null ? "No informado" : solicitud.numeroEmpleados;
      detalles.planInteres.textContent = ETIQUETAS_PLAN[solicitud.planInteres];
      detalles.estado.textContent = ETIQUETAS_ESTADO[solicitud.estado];
      detalles.fechaCreacion.textContent = formatearFecha(solicitud.fechaCreacion);
      detalles.fechaActualizacion.textContent = formatearFecha(
        solicitud.fechaActualizacion
      );
      detalles.fechaCambioEstado.textContent = formatearFecha(
        solicitud.fechaCambioEstado
      );
      detalles.actualizadaPor.textContent = solicitud.actualizadaPor ?? "—";
      detalles.mensaje.textContent = solicitud.mensaje;
      configurarTransiciones(solicitud.estado);
      modal.hidden = false;
      cerrarModal.focus();
    }

    async function cargarDetalle(id) {
      const contenido = await solicitarPanther(
        `${SOLICITUDES_ENDPOINT}/${encodeURIComponent(id)}`,
        { method: "GET" }
      );

      if (
        contenido.state !== "OK" ||
        Number(contenido.code) !== 200 ||
        !contenido.data
      ) {
        throw new ErrorSolicitudes(
          "Panther devolvió un detalle de solicitud incompleto."
        );
      }

      mostrarDetalle(normalizarDetalle(contenido.data));
    }

    function cerrarDetalle() {
      modal.hidden = true;
      solicitudActual = null;
      formularioEstado.reset();
    }

    function ocultarSeccionesDelSistema() {
      document
        .querySelectorAll("#sistema .contenido-sistema > section")
        .forEach((elemento) => {
          elemento.hidden = true;
        });
      enlacesMenu.forEach((elemento) => elemento.classList.remove("activo"));
    }

    enlace.addEventListener("click", (evento) => {
      evento.preventDefault();
      ocultarSeccionesDelSistema();
      seccion.hidden = false;
      enlace.classList.add("activo");
      cerrarDetalle();

      if (tituloTopbar) tituloTopbar.textContent = "Solicitudes";
      if (subtituloTopbar) {
        subtituloTopbar.textContent = "Consulta y gestión de solicitudes recibidas";
      }

      cargarSolicitudes(buscar.value);
    });

    enlacesMenu.forEach((elemento) => {
      if (elemento === enlace) return;

      elemento.addEventListener("click", () => {
        seccion.hidden = true;
        enlace.classList.remove("activo");
        cerrarDetalle();

        if (controladorConsulta) {
          controladorConsulta.abort();
          controladorConsulta = null;
        }
      });
    });

    buscar.addEventListener("input", () => {
      window.clearTimeout(temporizadorBusqueda);
      temporizadorBusqueda = window.setTimeout(() => {
        cargarSolicitudes(buscar.value);
      }, 300);
    });

    tabla.addEventListener("click", async (evento) => {
      const boton = evento.target.closest(".btn-ver-solicitud");

      if (!boton) return;

      boton.disabled = true;

      try {
        await cargarDetalle(boton.dataset.id);
      } catch (error) {
        mostrarMensaje(
          error instanceof Error
            ? error.message
            : "No fue posible consultar el detalle.",
          "error"
        );
      } finally {
        boton.disabled = false;
      }
    });

    formularioEstado.addEventListener("submit", async (evento) => {
      evento.preventDefault();

      if (!solicitudActual || !nuevoEstado.value) {
        ayudaEstado.textContent = "Selecciona el nuevo estado.";
        return;
      }

      const id = solicitudActual.idSolicitud;
      const estado = nuevoEstado.value;
      guardarEstado.disabled = true;
      guardarEstado.textContent = "Actualizando...";

      try {
        const contenido = await solicitarPanther(
          `${SOLICITUDES_ENDPOINT}/${encodeURIComponent(id)}`,
          {
            method: "PUT",
            body: JSON.stringify({ estado })
          }
        );

        if (
          contenido.state !== "OK" ||
          Number(contenido.code) !== 200 ||
          Number(contenido.data?.idSolicitud) !== id ||
          contenido.data?.estado !== estado
        ) {
          throw new ErrorSolicitudes(
            "Panther devolvió una actualización de estado incompleta."
          );
        }

        await cargarSolicitudes(buscar.value);
        await cargarDetalle(id);
        mostrarMensaje(
          mensajeRespuesta(
            contenido,
            "Estado de la solicitud actualizado exitosamente."
          ),
          "exito"
        );
      } catch (error) {
        ayudaEstado.textContent =
          error instanceof Error
            ? error.message
            : "No fue posible actualizar el estado.";
      } finally {
        guardarEstado.textContent = "Actualizar estado";

        if (solicitudActual) {
          guardarEstado.disabled =
            (TRANSICIONES[solicitudActual.estado] || []).length === 0;
        }
      }
    });

    cerrarModal.addEventListener("click", cerrarDetalle);
    cancelarEstado.addEventListener("click", cerrarDetalle);

    if (botonCerrarSesion) {
      botonCerrarSesion.addEventListener("click", () => {
        if (controladorConsulta) controladorConsulta.abort();
        window.clearTimeout(temporizadorBusqueda);
        solicitudes = [];
        buscar.value = "";
        seccion.hidden = true;
        cerrarDetalle();
        ocultarMensaje();
        mostrarFilaInformativa(
          "Consulta las solicitudes después de iniciar sesión."
        );
      });
    }

    mostrarFilaInformativa(
      "Selecciona Solicitudes para consultar los registros."
    );
  });
})();
