document.addEventListener("DOMContentLoaded", () => {
  // 1. CARGAR SIDEBAR MENÚ LATERAL
  const sidebarContainer = document.getElementById("sidebar-component");
  if (sidebarContainer) {
    sidebarContainer.innerHTML = `
      <aside class="sidebar" id="main-sidebar" aria-label="Navegación principal">
        <div>
          <!-- Marca y Logo -->
          <div class="sidebar-header">
            <a href="PanelControlFramework.html" class="sidebar-brand">
              <img src="assets/iconos/LOGO.png" alt="LJA Logo">
              <div>
                <span class="sidebar-brand-title d-block">LJA MOTORS</span>
                <span class="sidebar-brand-subtitle">Gestión de Taller</span>
              </div>
            </a>
          </div>

          <!-- Menu de Navegación Principal -->
          <nav class="sidebar-nav">
            <div class="sidebar-section-title">MENÚ PRINCIPAL</div>
            <a href="PanelControlFramework.html" class="nav-item-link" id="nav-inicio">
              <i class="bi bi-house-door-fill text-primary"></i>
              <span>Inicio</span>
            </a>
            <a href="Cliente.html" class="nav-item-link" id="nav-clientes">
              <i class="bi bi-people-fill text-purple"></i>
              <span>Clientes</span>
            </a>
            <a href="Vehiculos.html" class="nav-item-link" id="nav-vehiculos">
              <i class="bi bi-car-front-fill text-danger"></i>
              <span>Vehículos</span>
            </a>
            <a href="GestionServicios.html" class="nav-item-link" id="nav-gestion-servicios">
              <i class="bi bi-wrench-adjustable text-secondary"></i>
              <span>Gestión de servicios</span>
            </a>
            <a href="Productos.html" class="nav-item-link" id="nav-productos">
              <i class="bi bi-tags-fill text-info"></i>
              <span>Productos</span>
            </a>
            <a href="tecnicos.html" class="nav-item-link" id="nav-tecnicos">
              <i class="bi bi-person-badge-fill text-primary"></i>
              <span>Técnicos</span>
            </a>
            <a href="factura.html" class="nav-item-link" id="nav-facturacion">
              <i class="bi bi-receipt-cutoff text-success"></i>
              <span>Facturación</span>
            </a>
          </nav>
        </div>

        <!-- Pie del Menú -->
        <div class="sidebar-footer">
          <a href="login.html" class="nav-item-link text-danger" id="nav-logout">
            <i class="bi bi-box-arrow-left"></i>
            <span>Cerrar sesión</span>
          </a>
        </div>
      </aside>
      <button class="sidebar-backdrop" id="sidebar-backdrop" type="button" aria-label="Cerrar menú"></button>
    `;

    // Script para resaltar la página activa automáticamente
    highlightActiveLink();

    document.getElementById("nav-logout").addEventListener("click", () => {
      sessionStorage.removeItem("pantherApiToken");
      sessionStorage.removeItem("pantherUser");
    });
  }

  // 2. CARGAR HEADER / TOPBAR SUPERIOR
  const headerContainer = document.getElementById("header-component");
  if (headerContainer) {
    headerContainer.innerHTML = `
      <header class="top-navbar">
        <button class="sidebar-toggle" id="sidebar-toggle" type="button"
          aria-controls="main-sidebar" aria-expanded="false" aria-label="Abrir menú">
          <i class="bi bi-list"></i>
        </button>
        <div class="page-title-group">
          <span class="page-subtitle">Buenas noches 👋</span>
          <h1 id="dynamic-page-title">Panel de control</h1>
        </div>

        <div class="top-navbar-actions">
          <div class="dropdown">
            <button class="btn btn-lja-primary dropdown-toggle" type="button" data-bs-toggle="dropdown" aria-expanded="false" id="navbarActionDropdown">
              <i class="bi bi-plus-lg"></i>
              <span>Accesos rápidos</span>
            </button>
            <ul class="dropdown-menu dropdown-menu-quick dropdown-menu-end shadow-sm py-2" aria-labelledby="navbarActionDropdown">
              <li class="dropdown-header">MÓDULOS</li>
              <li><a class="dropdown-item" href="Cliente.html"><i class="bi bi-people text-purple"></i> Clientes</a></li>
              <li><a class="dropdown-item" href="Vehiculos.html"><i class="bi bi-car-front text-danger"></i> Vehículos</a></li>
              <li><a class="dropdown-item" href="Productos.html"><i class="bi bi-box-seam text-warning"></i> Productos</a></li>
              <li><a class="dropdown-item" href="tecnicos.html"><i class="bi bi-person-badge text-primary"></i> Técnicos</a></li>
            </ul>
          </div>

          <!-- Notificaciones -->
          <button class="btn btn-light rounded-circle p-2" type="button" title="Notificaciones">
            <i class="bi bi-bell text-secondary fs-5"></i>
          </button>

          <!-- Perfil Usuario -->
          <div class="d-flex align-items-center gap-2 ps-2 border-start">
            <div class="rounded-circle bg-dark text-white d-flex align-items-center justify-content-center fw-bold" style="width: 36px; height: 36px;">
              A
            </div>
            <div class="d-none d-md-block text-start">
              <div class="fw-bold small text-dark" style="line-height: 1.1;">Administrador</div>
              <div class="text-muted" style="font-size: 0.72rem;">LJA Taller</div>
            </div>
          </div>
        </div>
      </header>
    `;

    // Ajustar el título del Header según el documento actual
    updateHeaderTitle();
  }

  configurarNavegacionMovil();
});

function configurarNavegacionMovil() {
  const botonMenu = document.getElementById("sidebar-toggle");
  const fondoMenu = document.getElementById("sidebar-backdrop");

  if (!botonMenu || !fondoMenu) {
    return;
  }

  function cerrarMenu() {
    document.body.classList.remove("sidebar-open");
    botonMenu.setAttribute("aria-expanded", "false");
    botonMenu.setAttribute("aria-label", "Abrir menú");
  }

  botonMenu.addEventListener("click", () => {
    const abierto = document.body.classList.toggle("sidebar-open");
    botonMenu.setAttribute("aria-expanded", String(abierto));
    botonMenu.setAttribute("aria-label", abierto ? "Cerrar menú" : "Abrir menú");
  });

  fondoMenu.addEventListener("click", cerrarMenu);
  document.querySelectorAll(".sidebar-nav .nav-item-link").forEach(enlace => {
    enlace.addEventListener("click", cerrarMenu);
  });

  document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      cerrarMenu();
    }
  });

  window.addEventListener("resize", () => {
    if (window.innerWidth > 991) {
      cerrarMenu();
    }
  });
}

// Función auxiliar para activar la pestaña visual del menú según la URL
function highlightActiveLink() {
  const currentPath = window.location.pathname.split("/").pop() || "index.html";
  const links = document.querySelectorAll(".sidebar-nav .nav-item-link");

  links.forEach(link => {
    if (link.getAttribute("href") === currentPath) {
      link.classList.add("active");
    } else {
      link.classList.remove("active");
    }
  });
}

// Función para sincronizar el título H1 del Header con la etiqueta <title> del HTML
function updateHeaderTitle() {
  const pageTitle = document.title.split("-").pop().trim();
  const h1Title = document.getElementById("dynamic-page-title");
  if (h1Title && pageTitle) {
    h1Title.textContent = pageTitle;
  }
}
