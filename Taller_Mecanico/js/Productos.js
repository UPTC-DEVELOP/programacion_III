
/* =========================================================
   LJA TALLER - CRUD PRODUCTOS
   Conexión con Panther API y MySQL
   ========================================================= */

const API_URL = "http://localhost/programacion%203/Taller_Mecanico/panther/backend_panther/panther/rest/productos";

let productos = [];
let editandoId = null;

// Elementos del formulario
const formulario = document.getElementById("producto-form");
const productoId = document.getElementById("producto-id");
const nombre = document.getElementById("nombre");
const categoria = document.getElementById("categoria");
const imagen = document.getElementById("imagen");
const descripcion = document.getElementById("descripcion");
const precio = document.getElementById("precio");
const cantidad = document.getElementById("cantidad");

// Elementos de la tabla y resumen
const tablaProductos = document.getElementById("productos-body");
const contador = document.getElementById("contador-productos");
const contadorCategorias = document.getElementById("contador-categorias");
const resumenTotal = document.getElementById("resumen-total");
const buscar = document.getElementById("buscar-producto");
const filtroCategoria = document.getElementById("filtro-categoria");
const estadoVacio = document.getElementById("estado-vacio");
const btnSubmit = document.getElementById("btn-submit");
const btnCancelar = document.getElementById("btn-cancelar");
const formTitle = document.getElementById("form-title");

// Inicializar cuando el HTML esté cargado
if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciarProductos);
} else {
    iniciarProductos();
}  

function obtenerToken() {
    return sessionStorage.getItem("pantherApiToken") ||
           sessionStorage.getItem("keyAPI") ||
           localStorage.getItem("pantherApiToken") ||
           localStorage.getItem("keyAPI") ||
           "750e8b43e5ed564462c90ef0d382db26";
}  

// Realizar peticiones a Panther
async function solicitarAPI(metodo = "GET", datos = null, id = "") {

    const token = obtenerToken();

    if (!token) {
        throw new Error("No hay token de autenticación. Inicia sesión nuevamente.");
    }

    const opciones = {
        method: metodo,
        headers: {
            "Authorization": "Bearer " + token,
            "Content-Type": "application/json"
        }
    };

    if (datos !== null) {
        opciones.body = JSON.stringify(datos);
    }

    const respuesta = await fetch(
        API_URL + (id ? "/" + id : ""),
        opciones
    );

    const texto = await respuesta.text();

    let resultado;

    try {
        resultado = texto ? JSON.parse(texto) : {};
    } catch (error) {
        throw new Error("Panther devolvió una respuesta que no es JSON.");
    }

    const estadosValidos = ["OK", "CREATE", "UPDATE", "DELETE"];

    if (!respuesta.ok || !estadosValidos.includes(resultado.state)) {
        const mensaje = typeof resultado.data === "string"
            ? resultado.data
            : resultado.data?.mensaje ||
              resultado.message ||
              "Error al comunicarse con Panther.";

        throw new Error(mensaje);
    }

    return resultado.data;
}

// Inicializar módulo
async function iniciarProductos() {

    if (!formulario || !tablaProductos) {
        console.error("No se encontraron los elementos del CRUD.");
        return;
    }

    if (btnCancelar) {
        btnCancelar.addEventListener("click", limpiarFormulario);
    }

    if (buscar) {
        buscar.addEventListener("input", renderizarProductos);
    }

    if (filtroCategoria) {
        filtroCategoria.addEventListener("change", renderizarProductos);
    }

    formulario.addEventListener("submit", guardarDesdeFormulario);

    await cargarProductos();
    activarIconos();
}

// GET: consultar productos desde MySQL
async function cargarProductos() {

    try {
        const datos = await solicitarAPI("GET");

        productos = Array.isArray(datos) ? datos : [];

        renderizarProductos();

        console.log("Productos cargados desde Panther:", productos);

    } catch (error) {
        console.error("Error al cargar productos:", error);
        alert("No fue posible cargar los productos: " + error.message);
    }
}

// Mostrar productos
function renderizarProductos() {

    const texto = buscar ? buscar.value.toLowerCase().trim() : "";
    const categoriaSeleccionada = filtroCategoria
        ? filtroCategoria.value
        : "Todas";

    const filtrados = productos.filter(producto => {

        const coincideTexto =
            (producto.nombre || "").toLowerCase().includes(texto) ||
            (producto.descripcion || "").toLowerCase().includes(texto);

        const coincideCategoria =
            categoriaSeleccionada === "Todas" ||
            producto.categoria === categoriaSeleccionada;

        return coincideTexto && coincideCategoria;
    });

    tablaProductos.innerHTML = "";

    if (contador) contador.textContent = productos.length;
    if (resumenTotal) resumenTotal.textContent = productos.length;

    if (contadorCategorias) {
        contadorCategorias.textContent =
            new Set(productos.map(p => p.categoria)).size;
    }

    if (estadoVacio) {
        estadoVacio.hidden = filtrados.length > 0;
    }

    const tablaContenedor = document.getElementById("tabla-contenedor");

    if (tablaContenedor) {
        tablaContenedor.hidden = filtrados.length === 0;
    }

    filtrados.forEach(producto => {

        const fila = document.createElement("tr");

        const rutaImagen = obtenerRutaMostrar(producto.imagen);

        fila.innerHTML = `
            <td>
                <div class="producto-info">
                    <img class="producto-imagen"
                         src="${escapeHTML(rutaImagen)}"
                         alt="${escapeHTML(producto.nombre)}"
                         onerror="this.onerror=null;this.src='assets/iconos/LOGO.png'">
                    <div>
                        <div class="producto-nombre">
                            ${escapeHTML(producto.nombre)}
                        </div>
                        <span class="producto-id">
                            ID: ${Number(producto.id)}
                        </span>
                    </div>
                </div>
            </td>

            <td>
                <span class="producto-categoria">
                    ${escapeHTML(producto.categoria)}
                </span>
            </td>

            <td>${escapeHTML(producto.descripcion || "")}</td>

            <td>$${Number(producto.precio).toLocaleString("es-CO")}</td>

            <td>${Number(producto.cantidad)}</td>

            <td>
                <div class="acciones">
                    <button type="button" class="btn-editar"
                            data-action="edit" data-id="${Number(producto.id)}">
                        <i data-lucide="pencil"></i> Editar
                    </button>

                    <button type="button" class="btn-eliminar"
                            data-action="delete" data-id="${Number(producto.id)}">
                        <i data-lucide="trash-2"></i> Eliminar
                    </button>
                </div>
            </td>
        `;

        tablaProductos.appendChild(fila);
    });

    tablaProductos.querySelectorAll("button[data-action]").forEach(boton => {

        boton.addEventListener("click", () => {

            const id = Number(boton.dataset.id);

            if (boton.dataset.action === "edit") {
                editarProducto(id);
            }

            if (boton.dataset.action === "delete") {
                eliminarProducto(id);
            }
        });
    });

    activarIconos();
}

// Proteger texto mostrado en HTML
function escapeHTML(valor) {

    return String(valor ?? "").replace(/[&<>"']/g, caracter => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[caracter]);
}

// Preparar ruta de imagen para mostrar
function obtenerRutaMostrar(valor) {

    if (!valor) return "assets/iconos/LOGO.png";

    return valor.startsWith("assets/")
        ? valor
        : "assets/imagenes/" + valor;
}

// Normalizar ruta de imagen para guardar
function obtenerRutaImagen(valor) {

    const ruta = valor.trim();

    if (!ruta) return null;

    if (ruta.startsWith("assets/")) {
        return ruta;
    }

    return "assets/imagenes/" + ruta;
}

// POST y PUT: guardar desde formulario
async function guardarDesdeFormulario(event) {

    event.preventDefault();

    const datosProducto = {
        nombre: nombre.value.trim(),
        categoria: categoria.value,
        imagen: obtenerRutaImagen(imagen.value),
        descripcion: descripcion.value.trim(),
        precio: Number(precio.value),
        cantidad: Number(cantidad.value)
    };

    if (
        !datosProducto.nombre ||
        !datosProducto.categoria ||
        !datosProducto.descripcion ||
        !Number.isFinite(datosProducto.precio) ||
        datosProducto.precio < 0 ||
        !Number.isInteger(datosProducto.cantidad) ||
        datosProducto.cantidad < 0
    ) {
        alert("Verifica los datos del producto.");
        return;
    }

    try {

        btnSubmit.disabled = true;

        if (editandoId !== null) {

            await solicitarAPI("PUT", datosProducto, editandoId);

            alert("Producto actualizado correctamente.");

        } else {

            await solicitarAPI("POST", datosProducto);

            alert("Producto registrado correctamente.");
        }

        await cargarProductos();
        limpiarFormulario();

    } catch (error) {

        console.error("Error al guardar:", error);
        alert("No se pudo guardar el producto: " + error.message);

    } finally {

        btnSubmit.disabled = false;
    }
}

// Cargar datos del producto para editar
function editarProducto(id) {

    const producto = productos.find(
        item => Number(item.id) === Number(id)
    );

    if (!producto) return;

    editandoId = Number(id);

    productoId.value = producto.id;
    nombre.value = producto.nombre;
    categoria.value = producto.categoria;
    descripcion.value = producto.descripcion || "";
    precio.value = producto.precio;
    cantidad.value = producto.cantidad;

    const prefijo = "assets/imagenes/";

    imagen.value = (producto.imagen || "").startsWith(prefijo)
        ? producto.imagen.substring(prefijo.length)
        : producto.imagen || "";

    if (formTitle) {
        formTitle.textContent = "Editar producto";
    }

    btnSubmit.innerHTML =
        '<i data-lucide="save"></i> Actualizar producto';

    if (btnCancelar) btnCancelar.hidden = false;

    activarIconos();

    const panel = document.querySelector(".form-panel");

    if (panel) {
        panel.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });
    }
}

// DELETE: eliminar producto de MySQL
async function eliminarProducto(id) {

    const producto = productos.find(
        item => Number(item.id) === Number(id)
    );

    if (!producto) return;

    const confirmar = confirm(
        `¿Deseas eliminar el producto "${producto.nombre}"?`
    );

    if (!confirmar) return;

    try {

        await solicitarAPI("DELETE", null, id);

        alert("Producto eliminado correctamente.");

        if (editandoId === Number(id)) {
            limpiarFormulario();
        }

        await cargarProductos();

    } catch (error) {

        console.error("Error al eliminar:", error);
        alert("No se pudo eliminar el producto: " + error.message);
    }
}

// Limpiar formulario
function limpiarFormulario() {

    formulario.reset();

    productoId.value = "";
    editandoId = null;

    if (formTitle) {
        formTitle.textContent = "Registrar producto";
    }

    btnSubmit.innerHTML =
        '<i data-lucide="plus"></i> Registrar producto';

    if (btnCancelar) btnCancelar.hidden = true;

    activarIconos();
}

// Activar iconos
function activarIconos() {

    if (typeof lucide !== "undefined") {
        lucide.createIcons();
    }
}

