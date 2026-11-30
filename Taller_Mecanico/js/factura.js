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

    g("formFactura").addEventListener("submit", async (e) => {
        e.preventDefault();
        const tokenPanther = sessionStorage.getItem("pantherApiToken");
        const tokenClarisa = sessionStorage.getItem("clarisa_token");
        if (!tokenPanther || !tokenClarisa) return alert("Faltan tokens en sessionStorage.");

        const { base, cant, iva, total } = calcTotal();
        const btn = g("btnCrearFactura");
        const caja = g("cajaRespuesta");
        if (btn) btn.disabled = true;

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
                    estado_clarisa: okC ? "APROBADA" : "ERROR",
                    respuesta_clarisa: dataC
                })
            });
            const dataP = await resP.json().catch(() => ({}));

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