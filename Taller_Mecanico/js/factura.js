document.addEventListener("DOMContentLoaded", () => {
    const API_URL = "http://localhost/programacion%203/Taller_Mecanico/panther/backend_panther/panther/rest/";
    const CLARISA_URL = "https://pru.clarisacloud.com:8443/api/factura/rest/v1/factura/nacional";
    const g = (id) => document.getElementById(id);

    const consecutivo = g("consecutivoDcto");
    if (consecutivo && !consecutivo.value) consecutivo.value = "993000000";
    const fecha = g("fechaVencimiento");
    if (fecha && !fecha.value) fecha.value = new Date().toISOString().split("T")[0];
    const cantInput = g("cantidad");
    if (cantInput && !cantInput.value) cantInput.value = "1";

    function calcTotal() {
        const base = parseFloat(g("precioBaseUnitario")?.value) || 0;
        const cant = parseFloat(g("cantidad")?.value) || 0;
        const iva = parseFloat(g("tarifaIva")?.value) || 0;
        const sub = base * cant;
        const total = sub + (sub * (iva / 100));
        if (g("lblTotalMostrado")) g("lblTotalMostrado").textContent = `$${total.toFixed(2)}`;
        return { base, cant, iva, total };
    }

    ["precioBaseUnitario", "cantidad", "tarifaIva"].forEach((id) => {
        g(id)?.addEventListener("input", calcTotal);
        g(id)?.addEventListener("change", calcTotal);
    });
    calcTotal();

    const selectPendiente = g("factura-servicio");
    const listaFacturas = g("listaFacturas");
    let solicitudesPendientesCache = [];

    function mostrarEstadoFacturacion(mensaje, tipo) {
        const estado = g("estadoFacturacion");
        if (!estado) return;

        estado.textContent = mensaje;
        estado.className = `estado-facturacion ${tipo || ""}`.trim();
        estado.hidden = !mensaje;
    }

    function mostrarValorCelda(fila, valor) {
        const celda = document.createElement("td");
        celda.textContent = valor == null || valor === "" ? "—" : String(valor);
        fila.appendChild(celda);
    }

    function formatearTotal(valor) {
        const total = Number(valor);
        return Number.isFinite(total)
            ? total.toLocaleString("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 })
            : "—";
    }

    function etiquetaEstadoFactura(estado) {
        const estados = {
            APROBADA: "Aprobada",
            ERROR: "Revisar",
            PENDIENTE: "Pendiente",
            PENDIENTE_POR_REPORTAR: "Pendiente",
            VERIFICANDO: "En validación"
        };
        const codigo = String(estado || "").toUpperCase();
        return estados[codigo] || (estado ? String(estado).replace(/_/g, " ") : "Sin estado");
    }

    async function cargarFacturas() {
        if (!listaFacturas) return;

        listaFacturas.replaceChildren();
        const filaCarga = document.createElement("tr");
        mostrarValorCelda(filaCarga, "Cargando facturas...");
        filaCarga.firstElementChild.colSpan = 6;
        listaFacturas.appendChild(filaCarga);

        try {
            const tokenPanther = obtenerTokenPanther();
            if (!tokenPanther) {
                throw new Error("Inicia sesión para consultar las facturas.");
            }

            const respuesta = await fetch(API_URL + "facturas/", {
                headers: { Authorization: tokenPanther }
            });
            const resultado = await respuesta.json().catch(() => ({}));
            if (!respuesta.ok) {
                throw new Error(resultado.data || `No se pudieron cargar las facturas (HTTP ${respuesta.status}).`);
            }

            const facturas = Array.isArray(resultado.data) ? resultado.data : null;
            if (!facturas) {
                throw new Error("Panther devolvió una lista de facturas inválida.");
            }

            listaFacturas.replaceChildren();
            if (facturas.length === 0) {
                const filaVacia = document.createElement("tr");
                mostrarValorCelda(filaVacia, "Todavía no hay facturas creadas.");
                filaVacia.firstElementChild.colSpan = 6;
                listaFacturas.appendChild(filaVacia);
                return;
            }

            facturas.forEach((factura) => {
                const fila = document.createElement("tr");
                const fechaCreacion = factura.fecha_creacion
                    ? String(factura.fecha_creacion).replace("T", " ").slice(0, 16)
                    : "—";
                const folio = `${factura.prefijo || ""}-${factura.consecutivo || ""}`;

                mostrarValorCelda(fila, fechaCreacion);
                mostrarValorCelda(fila, folio);
                mostrarValorCelda(fila, factura.cliente_nombre);
                mostrarValorCelda(fila, factura.cliente_num_doc);
                mostrarValorCelda(fila, formatearTotal(factura.total));

                const celdaEstado = document.createElement("td");
                const etiqueta = document.createElement("span");
                etiqueta.className = `estado-factura estado-${String(factura.estado_clarisa || "pendiente").toLowerCase()}`;
                etiqueta.textContent = etiquetaEstadoFactura(factura.estado_clarisa);
                celdaEstado.appendChild(etiqueta);
                fila.appendChild(celdaEstado);
                listaFacturas.appendChild(fila);
            });
        } catch (error) {
            listaFacturas.replaceChildren();
            const filaError = document.createElement("tr");
            mostrarValorCelda(filaError, error.message);
            filaError.firstElementChild.colSpan = 6;
            listaFacturas.appendChild(filaError);
            throw error;
        }
    }

    function obtenerTokenPanther() {
        return (
            sessionStorage.getItem("pantherApiToken") ||
            sessionStorage.getItem("keyAPI") ||
            localStorage.getItem("pantherApiToken") ||
            localStorage.getItem("keyAPI") ||
            ""
        ).trim();
    }

    function obtenerTokenClarisa() {
        return (
            sessionStorage.getItem("clarisa_token") ||
            localStorage.getItem("clarisa_token") ||
            ""
        ).trim();
    }

    async function cargarDatosCliente(idCliente) {
        if (!idCliente) return;
        const tokenPanther = obtenerTokenPanther();

        try {
            const headers = { "Content-Type": "application/json" };
            if (tokenPanther) headers.Authorization = tokenPanther;

            const res = await fetch(`${API_URL}persons/${idCliente}`, { headers });
            const texto = await res.text();
            const json = texto ? JSON.parse(texto) : {};
            const per = Array.isArray(json.data) ? json.data[0] : (json.data || json);
            if (!per || typeof per !== "object") return;

            const nombreCompleto = [per.name, per.lastName]
                .map((v) => (v ? String(v).trim() : ""))
                .filter(Boolean)
                .join(" ");

            if (g("nombreRazonSocial") && nombreCompleto) {
                g("nombreRazonSocial").value = nombreCompleto;
            }

            if (g("numIdentificacion") && per.identitydocument != null && String(per.identitydocument).trim() !== "") {
                g("numIdentificacion").value = String(per.identitydocument).trim();
            }

            if (g("tipoIdentificacion") && per.document_type_id != null) {
                const docTypeMap = { 1: "CC", 2: "NI", 3: "CE" };
                const tipoVal = docTypeMap[Number(per.document_type_id)] || String(per.document_type_id);
                const existeTipo = Array.from(g("tipoIdentificacion").options).some((o) => o.value === tipoVal);
                if (existeTipo) g("tipoIdentificacion").value = tipoVal;
            }
        } catch (err) {
            console.warn("No se pudieron cargar los datos del cliente:", err);
        }
    }

    async function cargarServiciosPendientes() {
        if (!selectPendiente) return;

        selectPendiente.innerHTML = `<option value="">Cargando servicios pendientes...</option>`;

        try {
            const tokenPanther = obtenerTokenPanther();
            const headers = {};
            if (tokenPanther) headers.Authorization = tokenPanther;

            const res = await fetch(API_URL + "solicitudes_servicio/", { headers });
            const texto = await res.text();
            const json = texto ? JSON.parse(texto) : {};
            const lista = Array.isArray(json) ? json : (Array.isArray(json.data) ? json.data : []);

            solicitudesPendientesCache = lista.filter(
                (s) => String(s.estado || "").trim().toLowerCase() === "pendiente"
            );

            if (solicitudesPendientesCache.length === 0) {
                selectPendiente.innerHTML = `<option value="">No hay servicios en estado Pendiente</option>`;
                return;
            }

            selectPendiente.innerHTML = `<option value="">-- Selecciona un servicio pendiente --</option>`;
            solicitudesPendientesCache.forEach((sol) => {
                const idSol = sol.id_solicitud;
                const desc = sol.descripcion_cliente || `Servicio #${sol.id_servicio ?? ""}`;
                const costo = sol.costo_estimado ? ` - $${Number(sol.costo_estimado).toLocaleString("es-CO")}` : "";
                const opt = document.createElement("option");
                opt.value = idSol;
                opt.textContent = `Solicitud #${idSol} - ${desc}${costo}`;
                selectPendiente.appendChild(opt);
            });
        } catch (err) {
            console.error("Error cargando solicitudes pendientes:", err);
            selectPendiente.innerHTML = `<option value="">Error al cargar solicitudes pendientes</option>`;
        }
    }

    selectPendiente?.addEventListener("change", () => {
        const sol = solicitudesPendientesCache.find(
            (s) => String(s.id_solicitud) === String(selectPendiente.value)
        );
        if (!sol) return;

        if (g("codigoItem")) g("codigoItem").value = `SOL-${sol.id_solicitud}`;
        if (g("nombreItem")) g("nombreItem").value = sol.descripcion_cliente || `Servicio #${sol.id_servicio ?? sol.id_solicitud}`;
        if (g("precioBaseUnitario") && sol.costo_estimado != null) {
            g("precioBaseUnitario").value = Number(sol.costo_estimado);
        }
        calcTotal();

        if (sol.id_cliente) cargarDatosCliente(sol.id_cliente);
    });

    cargarServiciosPendientes();
    g("btnRecargarFacturas")?.addEventListener("click", () => {
        cargarFacturas().catch((error) => console.error("Error cargando facturas:", error));
    });
    cargarFacturas().catch((error) => console.error("Error cargando facturas:", error));

    g("formFactura").addEventListener("submit", async (e) => {
        e.preventDefault();
        const tokenPanther = obtenerTokenPanther();
        const tokenClarisa = obtenerTokenClarisa();
        if (!tokenPanther || !tokenClarisa) {
            mostrarEstadoFacturacion("Falta iniciar sesión en Panther o Clarisa.", "error");
            return;
        }

        const { base, cant, iva, total } = calcTotal();
        const btn = g("btnCrearFactura");
        if (btn) btn.disabled = true;
        let validacionPendiente = false;
        mostrarEstadoFacturacion("Enviando factura...", "info");

        const idSolicitudSeleccionada = selectPendiente?.value || "";
        const respFiscal = g("responsabilidadesFiscales").value;
        const respTributaria = g("respTributarias").value;

        const bodyClarisa = {
            nit: g("nit").value.trim(),
            numeroResolucion: g("numeroResolucion").value.trim(),
            consecutivoDcto: g("consecutivoDcto").value.trim(),
            prefijoDcto: g("prefijoDcto").value.trim(),
            fechaVencimiento: g("fechaVencimiento").value,
            formaPago: "1",
            mediosPago: [g("medioPago").value || "10"],
            total: total.toFixed(1),
            cliente: {
                nombreRazonSocial: g("nombreRazonSocial").value.trim(),
                tipoIdentificacion: g("tipoIdentificacion").value,
                numIdentificacion: g("numIdentificacion").value.trim(),
                naturaleza: g("naturaleza").value,
                respFiscales: respFiscal,
                respTributarias: respTributaria
            },
            items: [{
                codigo: g("codigoItem").value.trim(),
                nombreItem: g("nombreItem").value.trim(),
                precioBaseUnitario: base,
                cantidad: cant,
                unidad: "94",
                impuestos: [{ tipo: iva === 0 ? "EXE" : "IVA", claseImpuesto: "PO", tarifaTributo: iva }]
            }]
        };

        try {
            const resC = await fetch(CLARISA_URL, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: tokenClarisa.startsWith("Bearer ") ? tokenClarisa : `Bearer ${tokenClarisa}`
                },
                body: JSON.stringify(bodyClarisa)
            });
            const dataC = await resC.json().catch(() => ({}));
            const estadoClarisa = String(dataC?.data?.estadoClarisa || "").toUpperCase();
            const respuestaEnValidacion = Array.isArray(dataC?.data?.errores) &&
                dataC.data.errores.some((error) =>
                    error?.codError === "statusDescription" &&
                    /batch en proceso de validaci[oó]n/i.test(String(error.errorMessage || ""))
                );
            validacionPendiente = estadoClarisa === "VERIFICANDO" || respuestaEnValidacion;
            if (validacionPendiente && btn) {
                btn.textContent = "Factura en validación";
            }
            const okC = resC.ok && dataC.success !== false && !validacionPendiente;

            const resP = await fetch(API_URL + "facturas/", {
                method: "POST",
                headers: { "Content-Type": "application/json", Authorization: tokenPanther },
                body: JSON.stringify({
                    nit_emisor: bodyClarisa.nit,
                    numero_resolucion: bodyClarisa.numeroResolucion,
                    prefijo: bodyClarisa.prefijoDcto,
                    fecha_vencimiento: bodyClarisa.fechaVencimiento,
                    forma_pago: "1",
                    medio_pago: bodyClarisa.mediosPago[0],
                    cliente_nombre: bodyClarisa.cliente.nombreRazonSocial,
                    cliente_tipo_doc: bodyClarisa.cliente.tipoIdentificacion,
                    cliente_num_doc: bodyClarisa.cliente.numIdentificacion,
                    cliente_naturaleza: bodyClarisa.cliente.naturaleza,
                    cliente_resp_fiscales: bodyClarisa.cliente.respFiscales,
                    cliente_resp_tributarias: bodyClarisa.cliente.respTributarias,
                    item_codigo: bodyClarisa.items[0].codigo,
                    item_descripcion: bodyClarisa.items[0].nombreItem,
                    precio_unitario: base,
                    cantidad: cant,
                    tarifa_iva: iva,
                    estado_pago: okC ? "PAGADA" : "PENDIENTE",
                    estado_clarisa: estadoClarisa || (okC ? "APROBADA" : "ERROR"),
                    respuesta_clarisa: dataC
                })
            });
            const dataP = await resP.json().catch(() => ({}));
            if (!resP.ok) {
                throw new Error(
                    "Clarisa respondió, pero Panther no pudo guardar el resultado. No vuelvas a emitir esta factura; revisa la respuesta antes de reintentar."
                );
            }

            try {
                await cargarFacturas();
            } catch (error) {
                console.error("La factura se guardó, pero no se pudo actualizar la lista:", error);
            }

            if (okC && idSolicitudSeleccionada) {
                await fetch(`${API_URL}solicitudes_servicio/${idSolicitudSeleccionada}`, {
                    method: "PUT",
                    headers: { "Content-Type": "application/json", Authorization: tokenPanther },
                    body: JSON.stringify({ estado: "Terminado" })
                }).catch((err) => console.warn("No se pudo actualizar el estado de la solicitud:", err));

                await cargarServiciosPendientes();
            }

            if (consecutivo) consecutivo.value = String(Number(consecutivo.value) + 1);
            mostrarEstadoFacturacion(
                validacionPendiente
                    ? "Factura guardada. Clarisa recibió el lote y la DIAN lo está validando. No la vuelvas a emitir hasta consultar el resultado."
                    : okC
                        ? "Factura emitida y guardada."
                        : (dataC.textResponse || "No se pudo emitir la factura. Revisa los datos e inténtalo nuevamente."),
                validacionPendiente ? "pendiente" : (okC ? "success" : "error")
            );
        } catch (err) {
            mostrarEstadoFacturacion(err.message, "error");
        } finally {
            if (btn && !validacionPendiente) btn.disabled = false;
        }
    });
});