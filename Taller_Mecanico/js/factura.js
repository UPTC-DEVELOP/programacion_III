document.addEventListener("DOMContentLoaded", () => {
    // 1. CONFIGURACIÓN (Estándar del equipo)
    const API_BASE_URL = "http://localhost/programacion%203/Taller_Mecanico/panther/backend_panther/panther/rest/";
    const API_TOKEN_KEY = "pantherApiToken";
    const URL_FACTURA_CLARISA = 'https://pru.clarisacloud.com:8443/api/factura/rest/v1/factura/nacional';

    const formFactura = document.getElementById("formFactura");
    const btnCrearFactura = document.getElementById("btnCrearFactura");
    const cajaRespuesta = document.getElementById("cajaRespuesta");
    const inputServicio = document.getElementById("factura-servicio"); // Select para escoger el servicio pendiente

    // 2. FUNCIÓN DE SEGURIDAD (Idéntica a Cliente.js y Vehiculos.js)
    async function solicitarApi(recurso, opciones = {}) {
        const token = sessionStorage.getItem(API_TOKEN_KEY);
        if (!token) {
            throw new Error("Falta el token de Panther en sessionStorage.");
        }

        const headers = Object.assign({}, opciones.headers || {});
        headers.Authorization = token;
        if (opciones.body) {
            headers["Content-Type"] = "application/json";
        }

        const respuesta = await fetch(API_BASE_URL + recurso, Object.assign({}, opciones, { headers }));
        const texto = await respuesta.text();
        let resultado = {};

        if (texto) {
            try {
                resultado = JSON.parse(texto);
            } catch (error) {
                throw new Error(`La API respondió con un formato inesperado (HTTP ${respuesta.status}).`);
            }
        }

        if (!respuesta.ok) {
            const mensaje = resultado.message || resultado.data || `Error HTTP ${respuesta.status}`;
            throw new Error(String(mensaje));
        }

        return resultado;
    }

    // 3. CARGAR DATOS DESDE PANTHER
    async function cargarServiciosPendientes() {
        try {
            // Suponiendo que el backend tiene la ruta 'servicios/'
            const respuesta = await solicitarApi("servicios/"); 
            
            if (Array.isArray(respuesta.data)) {
                inputServicio.innerHTML = '<option value="">Selecciona un servicio para facturar...</option>';
                respuesta.data.forEach(servicio => {
                    const opcion = document.createElement("option");
                    opcion.value = servicio.id;
                    opcion.textContent = `${servicio.descripcion} - $${servicio.costo}`;
                    // Guardamos datos extra en el option para usarlos al facturar
                    opcion.dataset.costo = servicio.costo;
                    opcion.dataset.cliente = servicio.cliente_nombre || "Cliente Mostrador";
                    opcion.dataset.cedula = servicio.cliente_cedula || "222222222222";
                    inputServicio.appendChild(opcion);
                });
            }
        } catch (error) {
            console.error("No se pudieron cargar los servicios:", error);
            // Manejo de error visual sin alert, como lo hace Cliente.js
        }
    }

    // 4. LÓGICA DE FACTURACIÓN (Doble Fetch)
    formFactura.addEventListener("submit", async function (evento) {
        evento.preventDefault();

        // Validar tokens
        const tokenClariza = sessionStorage.getItem("clarisa_token");
        if (!tokenClariza) {
            alert("No tienes permiso de facturación (Falta token de Clarisa). Inicia sesión nuevamente.");
            return;
        }

        // Obtener datos del servicio seleccionado
        const opcionSeleccionada = inputServicio.options[inputServicio.selectedIndex];
        if (!opcionSeleccionada.value) {
            alert("Debes seleccionar un servicio.");
            return;
        }

        const servicioId = opcionSeleccionada.value;
        const totalCobrar = parseFloat(opcionSeleccionada.dataset.costo);
        const tarifaIvaNum = parseInt(document.getElementById('tarifaIva').value || 19, 10);
        
        // Cálculos matemáticos 
        const subtotal = totalCobrar / (1 + (tarifaIvaNum / 100)); // Extrayendo base
        const valorIva = totalCobrar - subtotal;

        // JSON exigido por Clarisa 
        const datosMinimosFactura = {
            nit: document.getElementById('nit').value.trim(),
            numeroResolucion: document.getElementById('numeroResolucion').value.trim(),
            consecutivoDcto: document.getElementById('consecutivoDcto').value.trim(),
            prefijoDcto: document.getElementById('prefijoDcto').value.trim(),
            fechaVencimiento: new Date().toISOString().split('T')[0],
            formaPago: "1",
            mediosPago: ["10"], // Efectivo por defecto
            total: totalCobrar.toFixed(2),
            cliente: {
                nombreRazonSocial: opcionSeleccionada.dataset.cliente,
                tipoIdentificacion: "13", // CC
                numIdentificacion: opcionSeleccionada.dataset.cedula,
                naturaleza: "2",
                respFiscales: "NOA",
                respTributarias: "NOA"
            },
            items: [{
                codigo: `SRV-${servicioId}`,
                nombreItem: "Servicio de Taller",
                precioBaseUnitario: subtotal.toFixed(2),
                cantidad: 1,
                unidad: "94",
                impuestos: [{
                    tipo: tarifaIvaNum === 0 ? "EXE" : "IVA",
                    claseImpuesto: "PO",
                    tarifaTributo: tarifaIvaNum
                }]
            }]
        };

        btnCrearFactura.disabled = true;
        btnCrearFactura.textContent = 'Procesando doble facturación...';

        try {
            // PASO 1: Guardar la factura en la base de datos local (Panther)
            await solicitarApi("facturas/", {
                method: "POST",
                body: JSON.stringify({
                    servicio_id: servicioId,
                    total: totalCobrar,
                    estado: "Pagado"
                })
            });

            // PASO 2: Enviar a la DIAN (Clarisa)
            const respuestaClariza = await fetch(URL_FACTURA_CLARISA, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    // Importante: El documento de Clarisa indica usar Bearer en el token del Login
                    'Authorization': tokenClariza.startsWith('Bearer') ? tokenClariza : `Bearer ${tokenClariza}`
                },
                body: JSON.stringify(datosMinimosFactura)
            });

            const resultadoClariza = await respuestaClariza.json();

            if (respuestaClariza.ok && resultadoClariza.success === true) {
                alert('¡Factura guardada localmente y enviada a Clarisa con éxito!');
                // Incrementar consecutivo
                let consecutivoActual = parseInt(document.getElementById('consecutivoDcto').value, 10) + 1;
                document.getElementById('consecutivoDcto').value = consecutivoActual;
                // Recargar servicios (para que desaparezca el que ya se cobró)
                await cargarServiciosPendientes();
            } else {
                throw new Error('Panther OK, pero Clarisa falló: ' + (resultadoClariza.textResponse || 'Error DIAN'));
            }

        } catch (error) {
            console.error('Error en el flujo de facturación:', error);
            if (cajaRespuesta) {
                cajaRespuesta.style.display = 'block';
                cajaRespuesta.textContent = error.message;
            }
            alert(error.message);
        } finally {
            btnCrearFactura.disabled = false;
            btnCrearFactura.textContent = 'Emitir Factura';
        }
    });

    // Iniciar carga al abrir la pantalla
    cargarServiciosPendientes();
});