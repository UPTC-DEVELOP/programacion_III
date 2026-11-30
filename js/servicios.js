"use strict";
const $ = (id) => document.getElementById(id);
const campos = {
  clientes: [
    ["cedula", "Cédula"],
    ["nombres", "Nombres"],
    ["apellidos", "Apellidos"],
    ["telefono", "Teléfono"],
    ["direccion", "Dirección"],
  ],
  vehiculos: [
    ["placa", "Placa"],
    ["modelo", "Modelo"],
    ["color", "Color"],
    ["fechaHoraIngreso", "Fecha de ingreso", "datetime-local"],
    ["idCliente", "Cliente", "clientes"],
  ],
  empleados: [
    ["identificacion", "Identificación"],
    ["nombres", "Nombres"],
    ["apellidos", "Apellidos"],
    ["telefono", "Teléfono"],
    ["cargo", "Cargo"],
    ["estadoDisponible", "Disponible", "disponibilidad"],
  ],
  servicios: [
    ["idCliente", "Cliente", "clientes"],
    ["placa", "Vehículo", "vehiculos"],
    ["descripcionServicio", "Descripción"],
    ["idEmpleado", "Empleado", "empleados"],
    ["fechaServicio", "Fecha", "date"],
    ["horaServicio", "Hora", "time"],
    ["estadoServicio", "Estado", "estados"],
    ["observacionesFinales", "Observaciones", "opcional"],
  ],
  repuestos: [
    ["idServicio", "Servicio", "servicios"],
    ["referencia", "Referencia"],
    ["descripcion", "Descripción"],
    ["marca", "Marca"],
    ["cantidad", "Cantidad", "positivo"],
    ["precioUnitario", "Precio unitario", "numero"],
  ],
  horas: [
    ["idServicio", "Servicio", "servicios"],
    ["horasTrabajadas", "Horas trabajadas", "positivo"],
    ["tarifaHora", "Tarifa por hora", "numero"],
  ],
  facturas: [
    ["numeroFactura", "Número de factura"],
    ["idServicio", "Servicio finalizado", "finalizados"],
    ["porcentajeUtilidad", "Utilidad (%)", "numero"],
    ["formaPago", "Forma de pago", "pagos"],
  ],
};
const nombres = {
  clientes: "Clientes",
  vehiculos: "Vehículos",
  empleados: "Empleados",
  servicios: "Servicios",
  repuestos: "Repuestos",
  horas: "Horas trabajadas",
  facturas: "Facturación",
  electronica: "Facturación electrónica",
};
const listas = {
  disponibilidad: [
    ["1", "Sí"],
    ["0", "No"],
  ],
  estados: ["Pendiente", "En proceso", "Finalizado", "Cancelado"].map((x) => [
    x,
    x,
  ]),
  pagos: ["Efectivo", "Transferencia", "Tarjeta"].map((x) => [x, x]),
};
let modulo = "",
  editando = null,
  datos = {},
  version = 0;
function nodo(tag, txt, parent) {
  const e = document.createElement(tag);
  if (txt !== null) e.textContent = txt;
  if (parent) parent.append(e);
  return e;
}
function boton(parent, txt, fn) {
  const b = nodo("button", txt, parent);
  b.type = "button";
  b.onclick = async () => {
    b.disabled = true;
    try {
      await fn();
    } catch (e) {
      mensaje(e.message, true);
    } finally {
      b.disabled = false;
    }
  };
  return b;
}
function mensaje(txt, error = false) {
  $("mensaje").textContent = txt;
  $("mensaje").style.color = error ? "#b91c1c" : "#166534";
}
function nombre(x) {
  return `${x.nombres} ${x.apellidos}`;
}
async function consultar(r) {
  try {
    const d = await peticionAPI(r);
    return Array.isArray(d) ? d : [];
  } catch (e) {
    if (/no (se )?encontr|sin registros/i.test(e.message)) return [];
    throw e;
  }
}
function opciones(select, items, valor = "") {
  select.replaceChildren(new Option("Seleccione", ""));
  items.forEach(([v, t]) => select.add(new Option(t, v)));
  select.value = String(valor ?? "");
}
function items(tipo, registro = {}) {
  if (listas[tipo]) return listas[tipo];
  if (tipo === "clientes") return datos.clientes.map((x) => [x.id, nombre(x)]);
  if (tipo === "vehiculos")
    return datos.vehiculos
      .filter(
        (x) => String(x.idCliente) === String($("campo_idCliente")?.value),
      )
      .map((x) => [x.placa, `${x.placa} - ${x.modelo}`]);
  if (tipo === "empleados")
    return datos.empleados
      .filter(
        (x) =>
          Number(x.estadoDisponible) === 1 ||
          String(x.id) === String(registro.idEmpleado),
      )
      .map((x) => [x.id, nombre(x)]);
  return datos.servicios
    .filter((x) => tipo !== "finalizados" || x.estadoServicio === "Finalizado")
    .map((x) => [x.id, `${x.id} - ${x.placa} - ${x.descripcionServicio}`]);
}
function formulario(parent, registro = {}) {
  const f = nodo("form", null, parent);
  const grid = nodo("div", null, f);
  grid.className = "campos";
  for (const [k, label, t] of campos[modulo]) {
    const l = nodo("label", label, grid);
    const esLista =
      !!listas[t] ||
      [
        "clientes",
        "vehiculos",
        "empleados",
        "servicios",
        "finalizados",
      ].includes(t);
    const e = nodo(esLista ? "select" : "input", null, l);
    e.id = "campo_" + k;
    e.name = k;
    e.required = t !== "opcional";
    if (esLista) {
      opciones(
        e,
        items(t, registro),
        registro[k] ??
          (t === "estados" ? "Pendiente" : t === "disponibilidad" ? "1" : ""),
      );
    } else {
      e.type = ["date", "time", "datetime-local"].includes(t)
        ? t
        : ["numero", "positivo"].includes(t)
          ? "number"
          : "text";
      if (e.type === "number") {
        e.step = "0.01";
        e.min = t === "positivo" ? "0.01" : "0";
      }
      let v = registro[k] ?? "";
      if (t === "datetime-local") v = String(v).replace(" ", "T").slice(0, 16);
      if (t === "time") v = String(v).slice(0, 5);
      e.value = v;
    }
  }
  if (modulo === "servicios")
    $("campo_idCliente").onchange = () =>
      opciones($("campo_placa"), items("vehiculos"));
  const acciones = nodo("div", null, f);
  acciones.className = "acciones";
  const guardar = nodo(
    "button",
    editando ? "Guardar cambios" : "Registrar",
    acciones,
  );
  guardar.type = "submit";
  boton(acciones, "Cancelar / Limpiar", () => abrir(modulo));
  f.onsubmit = async (ev) => {
    ev.preventDefault();
    guardar.disabled = true;
    try {
      const payload = Object.fromEntries(new FormData(f));
      for (const [k, , t] of campos[modulo]) {
        if (
          [
            "clientes",
            "empleados",
            "servicios",
            "finalizados",
            "disponibilidad",
            "numero",
            "positivo",
          ].includes(t)
        )
          payload[k] = Number(payload[k]);
        if (t === "datetime-local")
          payload[k] = payload[k].replace("T", " ") + ":00";
        if (t === "time") payload[k] += ":00";
      }
      if (modulo === "servicios") {
        payload.observacionesFinales = payload.observacionesFinales || null;
        payload.fechaHoraFinalizacion =
          payload.estadoServicio === "Finalizado"
            ? registro.fechaHoraFinalizacion || fechaLocal()
            : null;
      }
      await peticionAPI(
        modulo + (editando ? "/" + editando : ""),
        editando ? "PUT" : "POST",
        payload,
      );
      await abrir(modulo);
      mensaje("Registro guardado correctamente.");
    } catch (e) {
      mensaje(e.message, true);
    } finally {
      guardar.disabled = false;
    }
  };
}
function fechaLocal() {
  const d = new Date();
  return new Date(d - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 19)
    .replace("T", " ");
}
function tabla(parent, rows, cols, acciones) {
  const wrap = nodo("div", null, parent);
  wrap.className = "tabla";
  const table = nodo("table", null, wrap);
  const head = nodo("tr", null, nodo("thead", null, table));
  cols.forEach((c) => nodo("th", c, head));
  if (acciones) nodo("th", "Acciones", head);
  const body = nodo("tbody", null, table);
  if (!rows.length) {
    const td = nodo("td", "No hay registros.", nodo("tr", null, body));
    td.colSpan = cols.length + 1;
  }
  rows.forEach((r) => {
    const tr = nodo("tr", null, body);
    cols.forEach((c) => nodo("td", String(r[c] ?? ""), tr));
    if (acciones) acciones(nodo("td", null, tr), r);
  });
}
async function abrir(r, registro = null) {
  const actual = ++version;
  modulo = r;
  editando = registro?.id ?? null;
  mensaje("Cargando...");
  const p = $("contenido");
  p.replaceChildren();
  nodo("h2", nombres[r], p);
  if (r === "electronica") {
    await electronica(p);
    if (actual === version) mensaje("");
    return;
  }
  const deps =
    {
      vehiculos: ["clientes"],
      servicios: ["clientes", "vehiculos", "empleados"],
      repuestos: ["servicios"],
      horas: ["servicios"],
      facturas: ["servicios"],
    }[r] || [];
  const resultado = await Promise.all([...deps, r].map(consultar));
  if (actual !== version) return;
  [...deps, r].forEach((k, i) => (datos[k] = resultado[i]));
  formulario(p, registro || {});
  const cols = [
    "id",
    ...campos[r].map((x) => x[0]),
    ...({
      repuestos: ["subtotal"],
      horas: ["subtotalManoObra"],
      facturas: ["costoBase", "valorUtilidad", "valorIVA", "totalFactura"],
      servicios: ["fechaHoraFinalizacion"],
    }[r] || []),
  ];
  tabla(p, datos[r], cols, (td, row) => {
    boton(td, "Editar", () => abrir(r, row));
    boton(td, "Eliminar", async () => {
      if (confirm("¿Eliminar registro " + row.id + "?")) {
        await peticionAPI(r + "/" + row.id, "DELETE");
        await abrir(r);
        mensaje("Registro eliminado.");
      }
    });
  });
  mensaje("");
}
async function electronica(p) {
  const recurso = "facturacionelectronica";
  const sesion = await peticionAPI(recurso);
  nodo(
    "p",
    sesion.autenticado
      ? "Clarisa: " + sesion.usuario
      : "Clarisa: sesión no iniciada",
    p,
  );
  const f = nodo("form", null, p);
  f.className = "campos";
  const u = nodo("input", null, f);
  u.placeholder = "Usuario Clarisa";
  u.required = true;
  const c = nodo("input", null, f);
  c.type = "password";
  c.placeholder = "Contraseña Clarisa";
  c.required = true;
  const b = nodo("button", "Iniciar sesión Clarisa", f);
  b.type = "submit";
  f.onsubmit = async (e) => {
    e.preventDefault();
    b.disabled = true;
    try {
      await peticionAPI(recurso + "/login", "POST", {
        usuario: u.value,
        contrasenia: c.value,
      });
      await abrir("electronica");
      mensaje("Sesión Clarisa iniciada.");
    } catch (e) {
      mensaje(e.message, true);
    } finally {
      b.disabled = false;
    }
  };
  boton(p, "Cerrar sesión Clarisa", async () => {
    await peticionAPI(recurso, "DELETE");
    await abrir("electronica");
  });
  nodo("h2", "Facturas internas", p);
  const facturas = await consultar("facturas");
  const salida = nodo("pre", "", p);
  tabla(
    p,
    facturas,
    ["id", "numeroFactura", "totalFactura", "formaPago"],
    (td, r) => {
      boton(td, "Generar JSON", async () => {
        salida.textContent = JSON.stringify(
          await peticionAPI(recurso + "/generar/" + r.id),
          null,
          2,
        );
      });
      boton(td, "Enviar a pruebas", async () => {
        if (confirm("¿Solicitar envío al ambiente de pruebas?")) {
          const res = await peticionAPI(recurso + "/enviar/" + r.id, "POST");
          await abrir("electronica");
          mensaje("Estado: " + res.estado);
        }
      });
    },
  );
  nodo("h2", "Historial electrónico", p);
  tabla(
    p,
    await consultar(recurso + "/historial"),
    ["idFactura", "numeroFactura", "fechaEnvio", "estado", "cufe"],
    (td, r) =>
      boton(td, "Consultar respuesta", () => {
        salida.textContent = String(r.respuesta ?? "Sin respuesta");
      }),
  );
}
if (!obtenerToken()) {
  location.replace("index.html#login");
} else {
  $("usuarioActual").textContent =
    "Usuario: " + (sessionStorage.getItem("usuarioPanther") || "");
  Object.entries(nombres).forEach(([r, n]) =>
    boton($("menu"), n, () => abrir(r)),
  );
  $("salir").onclick = async () => {
    try {
      await peticionAPI("facturacionelectronica", "DELETE");
    } catch (e) {
    } finally {
      eliminarToken();
      sessionStorage.removeItem("usuarioPanther");
      location.replace("index.html#login");
    }
  };
  abrir("servicios").catch((e) => mensaje(e.message, true));
}
