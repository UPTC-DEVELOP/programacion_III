// La URL de Clarisa y el modo (proxy o directo) se configuran en js/config.js
const TARIFA_IVA_PORCENTAJE = 19;

// Datos que se traen de la base de datos (Panther) al abrir la pantalla
let listaClientes = [];
let listaAutos = [];
let listaEmpleados = [];

// Cómo se escribe el tipo de documento de la base de datos en el formulario de la factura
const TIPO_IDENTIFICACION_DE_LA_FACTURA = { CC: 'CC', NIT: 'NI', CE: 'CE', TI: 'TI', PP: 'PA' };

// Cómo se muestra el estado guardado en la tabla de facturas
const TEXTO_DEL_ESTADO = { PENDIENTE: 'SIN ENVIAR', EMITIDA: 'ENVIADA', ERROR: 'ERROR' };

const formateadorDePesos = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2
});

document.addEventListener('DOMContentLoaded', iniciarPantallaFactura);


async function iniciarPantallaFactura() {
  if (!obtenerSesion()) { protegerPagina(); return; }

  obtenerElemento('campoFechaVencimiento').value = obtenerFechaDeHoy();
  mostrarEstadoConexionClarisa();
  actualizarResumenFactura();

  obtenerElemento('formularioFactura').addEventListener('submit', enviarFormularioFactura);
  obtenerElemento('botonGuardarFactura').addEventListener('click', guardarBorradorDeFactura);
  obtenerElemento('botonAgregarItem').addEventListener('click', () => agregarFilaItem());
  obtenerElemento('botonLimpiarFactura').addEventListener('click', limpiarFormularioFactura);
  obtenerElemento('campoClienteRegistrado').addEventListener('change', alElegirCliente);

  // Horas, tarifa y utilidad cambian el total
  ['campoHorasTrabajadas', 'campoTarifaHora', 'campoUtilidad'].forEach(id => {
    obtenerElemento(id).addEventListener('input', actualizarResumenFactura);
  });

  // La tabla de repuestos se maneja por delegación: sirve para las filas que se agregan después
  const cuerpoTablaItems = obtenerElemento('cuerpoTablaItems');
  cuerpoTablaItems.addEventListener('input', evento => {
    evento.target.classList.remove('invalid');
    obtenerElemento('errorItems').textContent = '';
    actualizarResumenFactura();
  });
  cuerpoTablaItems.addEventListener('click', evento => {
    const botonQuitar = evento.target.closest('.boton-quitar-item');
    if (botonQuitar) quitarFilaItem(botonQuitar.closest('tr'));
  });

  activarLimpiezaDeErroresAlEscribir();

  // Las dos cargas son independientes: si una falla, la otra sigue
  await Promise.all([cargarDatosDelTaller(), dibujarTablaFacturasEmitidas()]);
}


// Utilidades de la pantalla

function obtenerElemento(id) {
  return document.getElementById(id);
}

function formatearPesos(valor) {
  return formateadorDePesos.format(valor);
}

function redondearADosDecimales(numero) {
  return Math.round((numero + Number.EPSILON) * 100) / 100;
}

// Fecha de hoy en el formato que usan el campo de fecha y Clarisa: AAAA-MM-DD
function obtenerFechaDeHoy() {
  const hoy = new Date();
  const mes = String(hoy.getMonth() + 1).padStart(2, '0');
  const dia = String(hoy.getDate()).padStart(2, '0');
  return hoy.getFullYear() + '-' + mes + '-' + dia;
}

// Pone o quita el error de un campo. Devuelve true si el campo quedó sin error.
function marcarCampo(campo, mensajeError) {
  const hayError = mensajeError !== '';
  const lugarDelError = document.querySelector('[data-error-for="' + campo.id + '"]');

  campo.classList.toggle('invalid', hayError);
  campo.setAttribute('aria-invalid', String(hayError));
  if (lugarDelError) lugarDelError.textContent = mensajeError;

  return !hayError;
}

// tipo: 'exito' | 'error' | 'info'
function mostrarMensajeEstado(elementoEstado, texto, tipo) {
  elementoEstado.className = 'estado-formulario ' + tipo;
  elementoEstado.textContent = texto;
}

function ponerBotonEnEspera(boton, enEspera, textoMientrasEspera) {
  if (enEspera) {
    boton.dataset.textoOriginal = boton.textContent;
    boton.textContent = textoMientrasEspera;
  } else if (boton.dataset.textoOriginal) {
    boton.textContent = boton.dataset.textoOriginal;
  }
  boton.disabled = enEspera;
}

// Quita el error de un campo apenas la persona empieza a corregirlo
function activarLimpiezaDeErroresAlEscribir() {
  document.querySelectorAll('#formularioFactura .campo-formulario input, #formularioFactura .campo-formulario select')
    .forEach(campo => {
      campo.addEventListener('input', () => marcarCampo(campo, ''));
    });

  obtenerElemento('grupoMediosPago').addEventListener('change', () => {
    obtenerElemento('errorMediosPago').textContent = '';
  });
}

function limpiarTodosLosErrores() {
  document.querySelectorAll('.error-campo').forEach(lugar => { lugar.textContent = ''; });
  document.querySelectorAll('.invalid').forEach(campo => campo.classList.remove('invalid'));
}

// Convierte lo que devuelve la API en una lista, aunque venga vacío
function comoLista(datos) {
  return Array.isArray(datos) ? datos : [];
}


// Conexión con Clarisa

// El login ya conectó con Clarisa: aquí solo se muestra hasta cuándo dura el token
function mostrarEstadoConexionClarisa() {
  const sesion = obtenerSesion();
  if (!sesion) return;
  const fechaDeVencimiento = new Date(sesion.expira).toLocaleString('es-CO', { dateStyle: 'short', timeStyle: 'short' });
  obtenerElemento('textoEstadoConexion').textContent = 'Conectado con Clarisa. El token vence el ' + fechaDeVencimiento;
}


// Clientes, autos y empleados (base de datos Panther)

async function cargarDatosDelTaller() {
  try {
    const [clientes, autos, empleados] = await Promise.all([
      api.listar('customers'),
      api.listar('vehicles'),
      api.listar('employees')
    ]);
    listaClientes = comoLista(clientes);
    listaAutos = comoLista(autos);
    listaEmpleados = comoLista(empleados);
  } catch (error) {
    mostrarMensajeEstado(obtenerElemento('estadoFactura'), 'No se pudieron cargar los clientes, autos y empleados: ' + error.message, 'error');
  }

  llenarListaDeClientes();
  llenarListaDeEmpleados();
  llenarListaDeAutos(null);
}

function crearOpcion(valor, texto) {
  const opcion = document.createElement('option');
  opcion.value = valor;
  opcion.textContent = texto; // textContent: lo guardado en la base de datos nunca se interpreta como HTML
  return opcion;
}

function llenarListaDeClientes() {
  const lista = obtenerElemento('campoClienteRegistrado');
  lista.replaceChildren(crearOpcion('', listaClientes.length > 0 ? 'Elige un cliente' : 'No hay clientes registrados'));
  listaClientes.forEach(cliente => {
    lista.appendChild(crearOpcion(String(cliente.id), cliente.name + ' · ' + cliente.document));
  });
}

function llenarListaDeEmpleados() {
  const lista = obtenerElemento('campoEmpleado');
  lista.replaceChildren(crearOpcion('', listaEmpleados.length > 0 ? 'Elige un empleado' : 'No hay empleados registrados'));
  listaEmpleados.forEach(empleado => {
    lista.appendChild(crearOpcion(String(empleado.id), empleado.firstName + ' ' + empleado.lastName + ' · ' + empleado.position));
  });
}

// Muestra solo los autos del cliente elegido
function llenarListaDeAutos(cliente) {
  const lista = obtenerElemento('campoAutoCliente');

  if (!cliente) {
    lista.replaceChildren(crearOpcion('', 'Primero elige el cliente'));
    lista.disabled = true;
    return;
  }

  const autosDelCliente = listaAutos.filter(auto => String(auto.customerId) === String(cliente.id));
  lista.disabled = false;

  if (autosDelCliente.length === 0) {
    lista.replaceChildren(crearOpcion('', 'Este cliente no tiene autos registrados'));
    return;
  }

  lista.replaceChildren(crearOpcion('', 'Elige el auto'));
  autosDelCliente.forEach(auto => {
    lista.appendChild(crearOpcion(String(auto.id), auto.plate + ' · ' + auto.model + ' · ' + auto.color));
  });

  // Si el cliente solo tiene un auto, queda elegido
  if (autosDelCliente.length === 1) lista.value = String(autosDelCliente[0].id);
}

function buscarClienteElegido() {
  const idElegido = obtenerElemento('campoClienteRegistrado').value;
  return listaClientes.find(cliente => String(cliente.id) === idElegido) || null;
}

// Llena el bloque «Cliente» con los datos guardados
function alElegirCliente() {
  const cliente = buscarClienteElegido();
  const camposDelCliente = ['campoNombreCliente', 'campoTipoIdentificacion', 'campoNumeroIdentificacion', 'campoNaturaleza'];

  if (!cliente) {
    obtenerElemento('campoNombreCliente').value = '';
    obtenerElemento('campoNumeroIdentificacion').value = '';
    obtenerElemento('campoTipoIdentificacion').value = 'CC';
    obtenerElemento('campoNaturaleza').value = 'NATURAL';
  } else {
    const tipoDelCliente = TIPO_IDENTIFICACION_DE_LA_FACTURA[cliente.documentType] || 'CC';
    obtenerElemento('campoNombreCliente').value = cliente.name;
    obtenerElemento('campoNumeroIdentificacion').value = cliente.document;
    obtenerElemento('campoTipoIdentificacion').value = tipoDelCliente;
    // Un NIT es una empresa; lo demás se toma como persona natural (se puede cambiar a mano)
    obtenerElemento('campoNaturaleza').value = tipoDelCliente === 'NI' ? 'JURIDICA' : 'NATURAL';
  }

  obtenerElemento('campoResponsabilidadFiscal').value = 'NOA';
  obtenerElemento('campoResponsabilidadTributaria').value = 'NOA';
  camposDelCliente.forEach(id => marcarCampo(obtenerElemento(id), ''));
  marcarCampo(obtenerElemento('campoAutoCliente'), '');
  llenarListaDeAutos(cliente);
}

function buscarAutoElegido() {
  const idElegido = obtenerElemento('campoAutoCliente').value;
  return listaAutos.find(auto => String(auto.id) === idElegido) || null;
}

function buscarEmpleadoElegido() {
  const idElegido = obtenerElemento('campoEmpleado').value;
  return listaEmpleados.find(empleado => String(empleado.id) === idElegido) || null;
}

// Datos del trabajo que se guardan junto a la factura (no se envían a Clarisa)
function obtenerDatosDelServicio() {
  const auto = buscarAutoElegido();
  const empleado = buscarEmpleadoElegido();
  return {
    placa: auto ? auto.plate : '',
    empleado: empleado ? empleado.firstName + ' ' + empleado.lastName : '',
    horasTrabajadas: Number(obtenerElemento('campoHorasTrabajadas').value) || 0,
    tarifaPorHora: Number(obtenerElemento('campoTarifaHora').value) || 0,
    utilidadPorcentaje: Number(obtenerElemento('campoUtilidad').value) || 0
  };
}


// Repuestos de la factura

function crearFilaItem(valores = {}) {
  const fila = document.createElement('tr');
  fila.className = 'fila-item-factura';
  fila.innerHTML =
    '<td><input type="text" class="campo-codigo-item" maxlength="20" placeholder="REP-001" aria-label="Referencia del repuesto"></td>' +
    '<td><input type="text" class="campo-nombre-item" maxlength="120" placeholder="Ej. Filtro de aceite" aria-label="Descripción del repuesto"></td>' +
    '<td><select class="campo-unidad-item" aria-label="Unidad de medida">' +
    '<option value="94">Unidad (94)</option></select></td>' +
    '<td><input type="number" class="campo-cantidad-item" min="0" step="any" inputmode="decimal" aria-label="Cantidad"></td>' +
    '<td><input type="number" class="campo-precio-item" min="0" step="any" inputmode="decimal" placeholder="0" aria-label="Precio unitario sin IVA"></td>' +
    '<td class="texto-total-item"></td>' +
    '<td><button type="button" class="boton-quitar-item" aria-label="Quitar este repuesto">Quitar</button></td>';

  fila.querySelector('.campo-codigo-item').value = valores.codigo || '';
  fila.querySelector('.campo-nombre-item').value = valores.nombre || '';
  fila.querySelector('.campo-unidad-item').value = valores.unidad || '94';
  fila.querySelector('.campo-cantidad-item').value = valores.cantidad !== undefined ? valores.cantidad : 1;
  fila.querySelector('.campo-precio-item').value = valores.precio !== undefined ? valores.precio : '';
  fila.querySelector('.texto-total-item').textContent = formatearPesos(0);
  return fila;
}

function agregarFilaItem(valores) {
  obtenerElemento('cuerpoTablaItems').appendChild(crearFilaItem(valores));
  actualizarResumenFactura();
}

// La tabla puede quedar vacía: un servicio sin repuestos también se factura
function quitarFilaItem(fila) {
  fila.remove();
  obtenerElemento('errorItems').textContent = '';
  actualizarResumenFactura();
}

function vaciarTablaDeRepuestos() {
  obtenerElemento('cuerpoTablaItems').replaceChildren();
  obtenerElemento('errorItems').textContent = '';
  actualizarResumenFactura();
}

// Lee lo escrito en cada fila de la tabla de repuestos
function leerItemsDeLaTabla() {
  const filas = obtenerElemento('cuerpoTablaItems').querySelectorAll('.fila-item-factura');

  return Array.from(filas).map(fila => {
    const campoCodigo = fila.querySelector('.campo-codigo-item');
    const campoNombre = fila.querySelector('.campo-nombre-item');
    const campoUnidad = fila.querySelector('.campo-unidad-item');
    const campoCantidad = fila.querySelector('.campo-cantidad-item');
    const campoPrecio = fila.querySelector('.campo-precio-item');

    return {
      fila,
      campoCodigo,
      campoNombre,
      campoCantidad,
      campoPrecio,
      codigo: campoCodigo.value.trim(),
      nombre: campoNombre.value.trim(),
      unidad: campoUnidad.value,
      cantidad: Number(campoCantidad.value),
      precio: Number(campoPrecio.value)
    };
  });
}

// Junta los repuestos con la mano de obra y la utilidad del taller.
// Mano de obra = horas x tarifa. Utilidad = porcentaje sobre (repuestos + mano de obra).
function calcularDetalleDeLaFactura() {
  const repuestos = leerItemsDeLaTabla();
  const servicio = obtenerDatosDelServicio();

  const valorRepuestos = redondearADosDecimales(
    repuestos.reduce((suma, item) => suma + redondearADosDecimales(item.precio * item.cantidad), 0)
  );
  const valorManoDeObra = redondearADosDecimales(servicio.horasTrabajadas * servicio.tarifaPorHora);
  const valorUtilidad = redondearADosDecimales((valorRepuestos + valorManoDeObra) * servicio.utilidadPorcentaje / 100);

  const items = [...repuestos];
  if (valorManoDeObra > 0) {
    items.push({ codigo: 'MO-001', nombre: 'Mano de obra', unidad: 'HUR', cantidad: servicio.horasTrabajadas, precio: servicio.tarifaPorHora });
  }
  if (valorUtilidad > 0) {
    items.push({ codigo: 'UT-001', nombre: 'Utilidad del taller', unidad: '94', cantidad: 1, precio: valorUtilidad });
  }

  return { repuestos, items, valorRepuestos, valorManoDeObra, valorUtilidad };
}

// Cada ítem: base = precio x cantidad; IVA = 19 % de la base; total = base + IVA
function calcularTotalesFactura(items) {
  let subtotal = 0;
  let iva = 0;

  const totalesPorItem = items.map(item => {
    const valorBase = redondearADosDecimales(item.precio * item.cantidad);
    const valorIva = redondearADosDecimales(valorBase * TARIFA_IVA_PORCENTAJE / 100);
    subtotal += valorBase;
    iva += valorIva;
    return redondearADosDecimales(valorBase + valorIva);
  });

  subtotal = redondearADosDecimales(subtotal);
  iva = redondearADosDecimales(iva);
  return { subtotal, iva, total: redondearADosDecimales(subtotal + iva), totalesPorItem };
}

function actualizarResumenFactura() {
  const detalle = calcularDetalleDeLaFactura();
  const totales = calcularTotalesFactura(detalle.items);

  // Los repuestos van primero en la lista, así que sus totales coinciden con las filas de la tabla
  detalle.repuestos.forEach((item, posicion) => {
    item.fila.querySelector('.texto-total-item').textContent = formatearPesos(totales.totalesPorItem[posicion]);
  });

  obtenerElemento('textoRepuestos').textContent = formatearPesos(detalle.valorRepuestos);
  obtenerElemento('textoManoDeObra').textContent = formatearPesos(detalle.valorManoDeObra);
  obtenerElemento('textoUtilidad').textContent = formatearPesos(detalle.valorUtilidad);
  obtenerElemento('textoSubtotal').textContent = formatearPesos(totales.subtotal);
  obtenerElemento('textoIva').textContent = formatearPesos(totales.iva);
  obtenerElemento('textoTotal').textContent = formatearPesos(totales.total);
}


// Limpieza

// Deja el servicio, el cliente y los repuestos vacíos (después de emitir una factura)
function limpiarClienteEItems() {
  obtenerElemento('campoClienteRegistrado').value = '';
  obtenerElemento('campoEmpleado').value = '';
  obtenerElemento('campoHorasTrabajadas').value = '';
  obtenerElemento('campoTarifaHora').value = '';
  obtenerElemento('campoUtilidad').value = '';
  obtenerElemento('campoObservacion').value = '';
  alElegirCliente();
  vaciarTablaDeRepuestos();
}

// «Guardar factura»: guarda la factura en la base de datos (Panther) como PENDIENTE, sin enviarla a Clarisa
async function guardarBorradorDeFactura() {
  const estadoFactura = obtenerElemento('estadoFactura');
  if (!validarFormularioFactura()) {
    mostrarMensajeEstado(estadoFactura, 'Revisa los campos marcados en rojo.', 'error');
    return;
  }
  const cuerpoFactura = construirCuerpoFactura();
  const numero = cuerpoFactura.prefijoDcto + cuerpoFactura.consecutivoDcto;
  try {
    await registrarFacturaEnPanther(cuerpoFactura, 'PENDIENTE', null);
    mostrarMensajeEstado(estadoFactura, 'Factura ' + numero + ' guardada en la base de datos como PENDIENTE. Aún no se envió a Clarisa.', 'exito');
    await dibujarTablaFacturasEmitidas();
  } catch (error) {
    mostrarMensajeEstado(estadoFactura, 'No se pudo guardar la factura: ' + error.message, 'error');
  }
}

function limpiarFormularioFactura() {
  obtenerElemento('formularioFactura').reset();
  obtenerElemento('campoFechaVencimiento').value = obtenerFechaDeHoy();
  limpiarTodosLosErrores();
  alElegirCliente();
  vaciarTablaDeRepuestos();
  mostrarMensajeEstado(obtenerElemento('estadoFactura'), '', 'info');
  obtenerElemento('detalleRespuestaClarisa').hidden = true;
}

// Después de emitir, el siguiente consecutivo es el número siguiente
function incrementarConsecutivo() {
  const campoConsecutivo = obtenerElemento('campoConsecutivo');
  if (/^\d+$/.test(campoConsecutivo.value)) {
    campoConsecutivo.value = String(BigInt(campoConsecutivo.value) + 1n);
  }
}


// Validación

// Valida un campo con una función que devuelve el texto del error ('' si está bien)
function validarCampo(idCampo, obtenerMensajeDeError) {
  const campo = obtenerElemento(idCampo);
  return marcarCampo(campo, obtenerMensajeDeError(campo.value.trim()));
}

function validarFormularioFactura() {
  const resultados = [
    validarCampo('campoNit', valor => /^\d{5,15}$/.test(valor) ? '' : 'Escribe el NIT solo con números (5 a 15 dígitos).'),
    validarCampo('campoNumeroResolucion', valor => /^\d{5,20}$/.test(valor) ? '' : 'Escribe el número de resolución solo con números.'),
    validarCampo('campoPrefijo', valor => /^[A-Za-z0-9]{1,10}$/.test(valor) ? '' : 'Usa de 1 a 10 letras o números, sin espacios.'),
    validarCampo('campoConsecutivo', valor => /^\d{1,15}$/.test(valor) ? '' : 'Escribe el consecutivo solo con números.'),
    validarCampo('campoFechaVencimiento', valor => valor !== '' ? '' : 'Elige la fecha de vencimiento.'),
    validarCampo('campoFormaPago', valor => valor !== '' ? '' : 'Elige la forma de pago.'),
    validarCampo('campoClienteRegistrado', valor => valor !== '' ? '' : 'Elige el cliente.'),
    validarAutoDelCliente(),
    validarCampo('campoEmpleado', valor => valor !== '' ? '' : 'Elige el empleado que atendió.'),
    validarCampo('campoHorasTrabajadas', valor => Number(valor) > 0 ? '' : 'Escribe las horas trabajadas (mayor a 0).'),
    validarCampo('campoTarifaHora', valor => Number(valor) > 0 ? '' : 'Escribe la tarifa por hora (mayor a 0).'),
    validarCampo('campoUtilidad', valor => valor !== '' && Number(valor) >= 0 ? '' : 'Escribe el porcentaje de utilidad (0 si no hay).'),
    validarCampo('campoNombreCliente', valor => valor.length >= 3 ? '' : 'El cliente necesita nombre o razón social.'),
    validarCampo('campoTipoIdentificacion', valor => valor !== '' ? '' : 'Elige el tipo de identificación.'),
    validarCampo('campoNumeroIdentificacion', valor => /^\d{5,15}$/.test(valor) ? '' : 'El documento del cliente debe tener solo dígitos (5 a 15). Corrígelo en «Registrar cliente».'),
    validarCampo('campoNaturaleza', valor => valor !== '' ? '' : 'Elige la naturaleza del cliente.'),
    validarMediosDePago(),
    validarRepuestosDeLaFactura()
  ];

  return resultados.every(resultado => resultado === true);
}

// El auto es obligatorio solo si el cliente tiene autos registrados
function validarAutoDelCliente() {
  const lista = obtenerElemento('campoAutoCliente');
  const clienteTieneAutos = lista.options.length > 1;
  const mensaje = clienteTieneAutos && lista.value === '' ? 'Elige el auto del cliente.' : '';
  return marcarCampo(lista, mensaje);
}

function validarMediosDePago() {
  const hayMedioElegido = obtenerMediosDePagoElegidos().length > 0;
  obtenerElemento('errorMediosPago').textContent = hayMedioElegido ? '' : 'Elige al menos un medio de pago.';
  return hayMedioElegido;
}

// Si la tabla está vacía no hay nada que validar: los repuestos son opcionales
function validarRepuestosDeLaFactura() {
  let todosValidos = true;

  leerItemsDeLaTabla().forEach(item => {
    const codigoValido = marcarCampo(item.campoCodigo, /^[A-Za-z0-9._-]{1,20}$/.test(item.codigo) ? '' : 'x');
    const nombreValido = marcarCampo(item.campoNombre, item.nombre.length >= 2 ? '' : 'x');
    const cantidadValida = marcarCampo(item.campoCantidad, item.cantidad > 0 ? '' : 'x');
    const precioValido = marcarCampo(item.campoPrecio, item.precio > 0 ? '' : 'x');
    if (!codigoValido || !nombreValido || !cantidadValida || !precioValido) todosValidos = false;
  });

  obtenerElemento('errorItems').textContent = todosValidos
    ? ''
    : 'Cada repuesto necesita referencia (letras, números, punto, guion), descripción, cantidad mayor a 0 y precio mayor a 0.';
  return todosValidos;
}

function obtenerMediosDePagoElegidos() {
  return Array.from(document.querySelectorAll('input[name="medioPago"]:checked')).map(casilla => casilla.value);
}


// Armado y envío de la factura

// Arma el cuerpo (JSON) con los nombres de campo que pide la guía de Clarisa
function construirCuerpoFactura() {
  const detalle = calcularDetalleDeLaFactura();
  const totales = calcularTotalesFactura(detalle.items);
  const observacion = obtenerElemento('campoObservacion').value.trim();

  const cuerpoFactura = {
    nit: obtenerElemento('campoNit').value.trim(),
    numeroResolucion: obtenerElemento('campoNumeroResolucion').value.trim(),
    consecutivoDcto: obtenerElemento('campoConsecutivo').value.trim(),
    prefijoDcto: obtenerElemento('campoPrefijo').value.trim(),
    fechaVencimiento: obtenerElemento('campoFechaVencimiento').value,
    formaPago: obtenerElemento('campoFormaPago').value,
    mediosPago: obtenerMediosDePagoElegidos(),
    total: totales.total.toFixed(2),
    cliente: {
      nombreRazonSocial: obtenerElemento('campoNombreCliente').value.trim(),
      tipoIdentificacion: obtenerElemento('campoTipoIdentificacion').value,
      numIdentificacion: obtenerElemento('campoNumeroIdentificacion').value.trim(),
      naturaleza: obtenerElemento('campoNaturaleza').value,
      respFiscales: obtenerElemento('campoResponsabilidadFiscal').value,
      respTributarias: obtenerElemento('campoResponsabilidadTributaria').value
    },
    items: detalle.items.map(item => ({
      codigo: item.codigo,
      nombreItem: item.nombre,
      precioBaseUnitario: item.precio,
      cantidad: item.cantidad,
      unidad: item.unidad,
      impuestos: [{ tipo: 'IVA', claseImpuesto: 'PO', tarifaTributo: TARIFA_IVA_PORCENTAJE }]
    }))
  };

  // Datos de contacto del cliente, tal como están guardados en la base de datos
  const clienteGuardado = buscarClienteElegido();
  if (clienteGuardado) {
    if (clienteGuardado.email) cuerpoFactura.cliente.email = clienteGuardado.email;
    if (clienteGuardado.address) cuerpoFactura.cliente.direccion = clienteGuardado.address;
    if (clienteGuardado.phone) cuerpoFactura.cliente.telefono = clienteGuardado.phone;
  }

  if (observacion !== '') cuerpoFactura.observacion = observacion;
  return cuerpoFactura;
}

// Toma el título y el texto que Clarisa devuelve (la guía los escribe de dos maneras)
function obtenerTituloYTextoDeClarisa(cuerpoRespuesta, codigoHttp) {
  const titulo = (cuerpoRespuesta && (cuerpoRespuesta.titleResponse || cuerpoRespuesta.title_response)) || ('Error ' + codigoHttp);
  const texto = (cuerpoRespuesta && (cuerpoRespuesta.textResponse || cuerpoRespuesta.text_response)) || 'Clarisa no pudo procesar la factura.';
  return { titulo, texto };
}

// Estado en que Clarisa dejó la factura (VERIFICANDO, RECHAZADA, etc.)
function obtenerEstadoDeClarisa(cuerpoRespuesta) {
  if (cuerpoRespuesta && cuerpoRespuesta.data && cuerpoRespuesta.data.estadoClarisa) {
    return cuerpoRespuesta.data.estadoClarisa;
  }
  return '';
}

// Clarisa explica el motivo real dentro de data.errores; el texto general casi nunca lo dice
function obtenerMensajeDelPrimerError(cuerpoRespuesta) {
  const listaErrores = cuerpoRespuesta && cuerpoRespuesta.data && cuerpoRespuesta.data.errores;
  if (Array.isArray(listaErrores) && listaErrores.length > 0 && listaErrores[0].errorMessage) {
    return listaErrores[0].errorMessage;
  }
  return '';
}

function mostrarRespuestaDeClarisa(cuerpoRespuesta, abrirDetalle) {
  const detalle = obtenerElemento('detalleRespuestaClarisa');
  if (!cuerpoRespuesta) {
    detalle.hidden = true;
    return;
  }
  obtenerElemento('textoRespuestaClarisa').textContent = JSON.stringify(cuerpoRespuesta, null, 2);
  detalle.hidden = false;
  detalle.open = abrirDetalle;
}

async function enviarFormularioFactura(evento) {
  evento.preventDefault();

  const estadoFactura = obtenerElemento('estadoFactura');
  const botonEnviarAClarisa = obtenerElemento('botonEnviarAClarisa');

  // Si la sesión venció mientras la página estaba abierta, esto lleva al login
  const sesion = obtenerSesion();
  if (!sesion) { protegerPagina(); return; }
  const tokenClarisa = sesion.token;

  if (!validarFormularioFactura()) {
    mostrarMensajeEstado(estadoFactura, 'Revisa los campos marcados en rojo.', 'error');
    return;
  }

  const cuerpoFactura = construirCuerpoFactura();
  const numeroFactura = cuerpoFactura.prefijoDcto + cuerpoFactura.consecutivoDcto;

  ponerBotonEnEspera(botonEnviarAClarisa, true, 'Enviando a Clarisa…');
  mostrarMensajeEstado(estadoFactura, '', 'info');
  mostrarRespuestaDeClarisa(null, false);

  try {
    let respuesta;
    let cuerpoRespuesta = null;
    try {
      ({ respuesta, cuerpoRespuesta } = await enviarFacturaAClarisa(cuerpoFactura, tokenClarisa));
    } catch (error) {
      mostrarMensajeEstado(
        estadoFactura,
        error.message || 'No se pudo comunicar con Clarisa. Revisa tu internet; si sigue igual, el navegador pudo bloquear la petición (CORS).',
        'error'
      );
      return;
    }

    // 401 o 403: Clarisa ya no acepta el token. Se cierra la sesión y se lleva al login.
    if (respuesta.status === 401 || respuesta.status === 403) {
      cerrarSesion();
      protegerPagina();
      return;
    }

    const facturaEmitida = respuesta.ok && cuerpoRespuesta && cuerpoRespuesta.success === true;
    const { titulo, texto } = obtenerTituloYTextoDeClarisa(cuerpoRespuesta, respuesta.status);

    if (facturaEmitida) {
      const aviso = await guardarResultadoEnPanther(cuerpoFactura, 'EMITIDA', cuerpoRespuesta);
      await dibujarTablaFacturasEmitidas();
      mostrarRespuestaDeClarisa(cuerpoRespuesta, false);
      mostrarMensajeEstado(estadoFactura, 'Factura ' + numeroFactura + ' enviada a Clarisa correctamente. ' + titulo + ': ' + texto + aviso, 'exito');

      incrementarConsecutivo();
      limpiarClienteEItems();
    } else {
      const estadoClarisa = obtenerEstadoDeClarisa(cuerpoRespuesta);
      const motivoDelError = obtenerMensajeDelPrimerError(cuerpoRespuesta) || texto;

      mostrarRespuestaDeClarisa(cuerpoRespuesta, true);

      // Se guarda en Panther también el intento fallido, para tener trazabilidad
      const estadoLocal = estadoClarisa === 'VERIFICANDO' ? 'PENDIENTE' : 'ERROR';
      const avisoGuardado = await guardarResultadoEnPanther(cuerpoFactura, estadoLocal, cuerpoRespuesta);
      await dibujarTablaFacturasEmitidas();

      if (estadoClarisa === 'VERIFICANDO') {
        // Clarisa sí recibió la factura: solo falta que termine de validarla
        mostrarMensajeEstado(
          estadoFactura,
          'Clarisa recibió la factura ' + numeroFactura + ' y la está validando. Todavía no hay respuesta final de la DIAN.' + avisoGuardado,
          'info'
        );
        incrementarConsecutivo();
      } else if (estadoClarisa === 'RECHAZADA') {
        // Fue recibida y rechazada: ese consecutivo ya se gastó
        mostrarMensajeEstado(
          estadoFactura,
          'Clarisa recibió la factura ' + numeroFactura + ' pero la rechazó. ' + motivoDelError + avisoGuardado,
          'error'
        );
        incrementarConsecutivo();
      } else {
        mostrarMensajeEstado(estadoFactura, 'La factura no se envió a Clarisa. ' + motivoDelError + avisoGuardado, 'error');
      }
    }
  } finally {
    ponerBotonEnEspera(botonEnviarAClarisa, false, '');
  }
}


// Conexión con Clarisa (proxy de Panther o directo) y con la base de datos Panther

// Envía la factura a Clarisa. Devuelve { respuesta: { status, ok }, cuerpoRespuesta }.
async function enviarFacturaAClarisa(cuerpoFactura, tokenClarisa) {
  if (CONFIG.CLARISA_MODO === 'directo') {
    let r;
    try {
      r = await fetch(CONFIG.CLARISA_FACTURA_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', [CONFIG.CLARISA_TOKEN_HEADER]: CONFIG.CLARISA_TOKEN_PREFIX + tokenClarisa },
        body: JSON.stringify(cuerpoFactura)
      });
    } catch (error) {
      throw new Error('No se pudo comunicar con Clarisa. Revisa tu internet; si sigue igual, el navegador pudo bloquear la petición (CORS).');
    }
    let cuerpo = null;
    try { cuerpo = await r.json(); } catch (e) { /* sin JSON */ }
    return { respuesta: r, cuerpoRespuesta: cuerpo };
  }

  // Modo proxy: Panther reenvía la factura a Clarisa y devuelve su respuesta
  const d = await pedirApi('clarisa/factura', 'POST', { token: tokenClarisa, factura: cuerpoFactura });
  const status = Number(d.clarisaStatus);
  const cuerpo = d.clarisaBody && typeof d.clarisaBody === 'object' ? d.clarisaBody : null;
  return { respuesta: { status, ok: status >= 200 && status < 300 }, cuerpoRespuesta: cuerpo };
}

// Guarda la factura en la tabla invoice de Panther, enlazada con el cliente elegido
async function registrarFacturaEnPanther(cuerpoFactura, estado, cuerpoRespuesta) {
  const sesion = obtenerSesion() || {};
  const cliente = buscarClienteElegido();
  return api.crear('invoices', {
    customerId: cliente ? cliente.id : null,
    customerName: cuerpoFactura.cliente.nombreRazonSocial,
    customerDocument: cuerpoFactura.cliente.numIdentificacion,
    issueDate: obtenerFechaDeHoy(),
    total: Number(cuerpoFactura.total),
    status: estado,
    clarisaNumber: cuerpoFactura.prefijoDcto + cuerpoFactura.consecutivoDcto,
    items: cuerpoFactura.items,
    // Lo enviado a Clarisa más los datos del trabajo (placa, empleado, horas), que solo se guardan aquí
    requestJson: { ...cuerpoFactura, datosTaller: obtenerDatosDelServicio() },
    responseJson: cuerpoRespuesta,
    createdBy: sesion.usuario || ''
  });
}

// Igual que la anterior, pero si Panther falla devuelve un aviso en vez de interrumpir el flujo
async function guardarResultadoEnPanther(cuerpoFactura, estado, cuerpoRespuesta) {
  try {
    await registrarFacturaEnPanther(cuerpoFactura, estado, cuerpoRespuesta);
    return '';
  } catch (error) {
    return ' (Aviso: no se pudo guardar en la base de datos: ' + error.message + ')';
  }
}


// Facturas guardadas (base de datos Panther)

async function dibujarTablaFacturasEmitidas() {
  const cuerpoTabla = obtenerElemento('cuerpoTablaFacturasEmitidas');
  let facturas = [];
  try {
    facturas = comoLista(await api.listar('invoices'));
  } catch (error) {
    mostrarMensajeEstado(obtenerElemento('estadoFactura'), 'No se pudo cargar el historial: ' + error.message, 'error');
  }

  // Las más nuevas arriba
  facturas.sort((a, b) => Number(b.id) - Number(a.id));

  cuerpoTabla.replaceChildren();
  obtenerElemento('mensajeSinFacturasEmitidas').hidden = facturas.length > 0;

  facturas.forEach(factura => {
    const fila = document.createElement('tr');
    const textosDeLaFila = [
      factura.clarisaNumber || '—',
      factura.customerName,
      formatearPesos(Number(factura.total)),
      String(factura.issueDate || factura.createdAt || '').slice(0, 10),
      TEXTO_DEL_ESTADO[factura.status] || factura.status
    ];

    textosDeLaFila.forEach(texto => {
      const celda = document.createElement('td');
      celda.textContent = texto; // textContent: lo guardado nunca se interpreta como HTML
      fila.appendChild(celda);
    });
    cuerpoTabla.appendChild(fila);
  });
}