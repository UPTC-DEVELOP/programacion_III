const porId = id => document.getElementById(id);
const formulario = porId("formMovimiento");
const campos = formulario.elements;
const modal = porId("modalForm");
const nombres = { entrada: "Entrada", despacho: "Despacho", devolucion: "Devolución" };
let movimientos = [];
let guardando = false;

function listar() {
    const cuerpo = porId("historial");
    cuerpo.replaceChildren();
    const buscar = porId("buscar").value.toLocaleLowerCase().trim();
    for (const m of movimientos) {
        const datos = [m.id, m.fecha, nombres[m.tipo], m.referencia + " · " + m.repuesto_nombre,
            m.cantidad, m.precio_unitario, m.orden_id ?? "—", m.despacho_id ?? "—"];
        if (![...datos, m.tipo].join(" ").toLocaleLowerCase().includes(buscar)) continue;
        const fila = cuerpo.insertRow();
        for (const valor of datos) fila.insertCell().textContent = valor;
    }
    porId("vacio").hidden = cuerpo.rows.length > 0;
}

function actualizarDespachos() {
    const selector = campos.despacho_id;
    selector.replaceChildren(new Option("Selecciona un despacho", ""));
    for (const m of movimientos) {
        if (m.tipo === "despacho" && String(m.orden_id) === campos.orden_id.value
            && String(m.repuesto_id) === campos.repuesto_id.value) {
            selector.add(new Option("#" + m.id + " · " + m.cantidad + " despachados", m.id));
        }
    }
}

function mostrarCampos() {
    const tipo = campos.tipo.value;
    const activos = { precio_compra: tipo === "entrada", proveedor_id: tipo === "entrada",
        orden_id: tipo !== "entrada", despacho_id: tipo === "devolucion" };
    for (const [nombre, activo] of Object.entries(activos)) {
        campos[nombre].disabled = !activo;
        campos[nombre].closest(".campo").style.display = activo ? "" : "none";
    }
    actualizarDespachos();
}

async function cargar() {
    porId("nuevo").disabled = true;
    const [historial, repuestos, proveedores] = await Promise.all(
        ["movimientos", "repuestos", "proveedores"].map(ruta => catalogoApi(ruta))
    );
    movimientos = historial;
    listar();
    campos.repuesto_id.replaceChildren(new Option("Selecciona un repuesto", ""));
    for (const r of repuestos) {
        campos.repuesto_id.add(new Option(r.referencia + " · " + r.nombre + " · Stock: " + r.existencias, r.id));
    }
    campos.proveedor_id.replaceChildren(new Option("Sin proveedor", ""));
    for (const p of proveedores.filter(p => p.estado === "Activo")) {
        campos.proveedor_id.add(new Option(p.razonSocial, p.id));
    }
    porId("nuevo").disabled = false;
}

porId("buscar").oninput = listar;
campos.tipo.onchange = mostrarCampos;
campos.orden_id.oninput = actualizarDespachos;
campos.repuesto_id.onchange = actualizarDespachos;
porId("nuevo").onclick = () => {
    formulario.reset();
    porId("error").textContent = "";
    mostrarCampos();
    modal.showModal();
};
porId("cancelar").onclick = () => modal.close();
modal.oncancel = evento => { if (guardando) evento.preventDefault(); };
formulario.onsubmit = async evento => {
    evento.preventDefault();
    if (guardando) return;
    guardando = true;
    const guardar = formulario.querySelector('[type="submit"]');
    guardar.disabled = porId("cancelar").disabled = true;
    porId("error").textContent = "";
    try {
        const resultado = await catalogoApi("movimientos", "POST", Object.fromEntries(new FormData(formulario)));
        modal.close();
        porId("estado").textContent = "Movimiento #" + resultado.id + " guardado. Existencias: " + resultado.existencias_actuales + ".";
        try { await cargar(); }
        catch { porId("estado").textContent += " Recarga la página para actualizar el historial."; }
    } catch (e) {
        porId("error").textContent = e.message;
    } finally {
        guardando = false;
        guardar.disabled = porId("cancelar").disabled = false;
    }
};
cargar().catch(e => { porId("estado").textContent = e.message; });
