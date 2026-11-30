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
    let solicitudesPendientesCache = [];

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

    g("formFactura").addEventListener("submit", async (e) => {
        e.preventDefault();
        const tokenPanther = obtenerTokenPanther();
        const tokenClarisa = obtenerTokenClarisa();
        if (!tokenPanther || !tokenClarisa) return alert("Faltan tokens en sessionStorage.");

        const { base, cant, iva, total } = calcTotal();
        const btn = g("btnCrearFactura");
        const caja = g("cajaRespuesta");
        if (btn) btn.disabled = true;

        const idSolicitudSeleccionada = selectPendiente?.value || "";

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
                naturaleza: g("naturaleza").value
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
            const okC = resC.ok && dataC.success !== false;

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
                    item_codigo: bodyClarisa.items[0].codigo,
                    item_descripcion: bodyClarisa.items[0].nombreItem,
                    precio_unitario: base,
                    cantidad: cant,
                    tarifa_iva: iva,
                    estado_pago: okC ? "PAGADA" : "PENDIENTE",
                    estado_clarisa: okC ? "APROBADA" : "ERROR",
                    respuesta_clarisa: dataC
                })
            });
            const dataP = await resP.json().catch(() => ({}));

            if (okC && idSolicitudSeleccionada) {
                await fetch(`${API_URL}solicitudes_servicio/${idSolicitudSeleccionada}`, {
                    method: "PUT",
                    headers: { "Content-Type": "application/json", Authorization: tokenPanther },
                    body: JSON.stringify({ estado: "Terminado" })
                }).catch((err) => console.warn("No se pudo actualizar el estado de la solicitud:", err));

                await cargarServiciosPendientes();
            }

            if (consecutivo) consecutivo.value = String(Number(consecutivo.value) + 1);
            if (caja) {
                caja.style.display = "block";
                caja.textContent = JSON.stringify({ panther: dataP.data, clarisa: dataC }, null, 2);
            }
            alert(okC ? "Factura emitida y guardada." : (dataC.textResponse || "Revisar respuesta de Clarisa."));
        } catch (err) {
            if (caja) { caja.style.display = "block"; caja.textContent = err.message; }
            alert(err.message);
        } finally {
            if (btn) btn.disabled = false;
        }
    });
});