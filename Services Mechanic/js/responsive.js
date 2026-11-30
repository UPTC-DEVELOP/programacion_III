(() => {
function iniciarNavegacionResponsive() {
  const cabeceraPublica = document.querySelector("body > header");
  const botonPublico = document.getElementById("btn-menu-publico");
  const menuPublico = document.getElementById("menu-publico");
  const sistema = document.getElementById("sistema");
  const botonSistema = document.getElementById("btn-menu-sistema");
  const sidebar = document.getElementById("sidebar-sistema");
  const enlacesSistema = [...document.querySelectorAll(".menu-sistema a")];
  const botonUsuario = document.getElementById("btn-usuario");
  const menuUsuario = document.getElementById("menu-usuario");
  const botonCerrarSesion = document.getElementById("btn-cerrar-sesion");
  const botonCerrarSesionMovil = document.getElementById("btn-cerrar-sesion-movil");

  if (!cabeceraPublica || !botonPublico || !menuPublico || !sistema || !botonSistema || !sidebar) {
    return;
  }

  const anchoPublico = window.matchMedia("(max-width: 768px)");
  const anchoSistema = window.matchMedia("(max-width: 900px)");

  function cerrarPerfil() {
    if (menuUsuario && botonUsuario) {
      menuUsuario.hidden = true;
      botonUsuario.setAttribute("aria-expanded", "false");
    }
  }

  function cambiarMenuPublico(abierto, devolverFoco = false) {
    const mostrar = abierto && anchoPublico.matches;
    if (devolverFoco && cabeceraPublica.classList.contains("menu-publico-abierto")) {
      botonPublico.focus({ preventScroll: true });
    }
    cabeceraPublica.classList.toggle("menu-publico-abierto", mostrar);
    botonPublico.setAttribute("aria-expanded", String(mostrar));
    botonPublico.setAttribute("aria-label", mostrar ? "Cerrar menú principal" : "Abrir menú principal");
    menuPublico.inert = anchoPublico.matches && !mostrar;
  }

  function cambiarMenuSistema(abierto, devolverFoco = false) {
    const mostrar = abierto && anchoSistema.matches && !sistema.hidden;
    if (devolverFoco && sistema.classList.contains("menu-sistema-abierto")) {
      botonSistema.focus({ preventScroll: true });
    }
    sistema.classList.toggle("menu-sistema-abierto", mostrar);
    botonSistema.setAttribute("aria-expanded", String(mostrar));
    botonSistema.setAttribute("aria-label", mostrar ? "Cerrar menú del sistema" : "Abrir menú del sistema");
    sidebar.inert = anchoSistema.matches && !mostrar;
    if (mostrar) cerrarPerfil();
  }

  function marcarModuloActivo(enlaceActivo) {
    enlacesSistema.forEach((enlace) => {
      const activo = enlace === enlaceActivo;
      enlace.classList.toggle("activo", activo);
      if (activo) enlace.setAttribute("aria-current", "page");
      else enlace.removeAttribute("aria-current");
    });
  }

  // Las filas CRUD se reemplazan al buscar o recargar. Conservamos sus celdas y
  // botones originales, y solo añadimos etiquetas para la vista móvil.
  const cuerposTarjetas = [
    "lista-clientes",
    "lista-vehiculos",
    "tabla-empleados-body",
    "lista-repuestos",
    "lista-servicios",
    "lista-solicitudes",
    "lista-repuestos-servicio"
  ];

  cuerposTarjetas.forEach((id) => {
    const cuerpo = document.getElementById(id);
    const tabla = cuerpo?.closest("table");
    if (!cuerpo || !tabla) return;

    const etiquetas = [...tabla.querySelectorAll("thead th")].map((th) => th.textContent.trim());
    const etiquetar = () => {
      cuerpo.querySelectorAll(":scope > tr").forEach((fila) => {
        [...fila.cells].forEach((celda, indice) => {
          if (celda.colSpan === 1 && etiquetas[indice]) {
            celda.dataset.campo = etiquetas[indice];
          }
        });
      });
    };

    etiquetar();
    new MutationObserver(etiquetar).observe(cuerpo, { childList: true });
  });

  // El teclado virtual puede reducir el área visible sin cambiar el viewport CSS.
  const ajustarAltoVisible = () => {
    if (window.visualViewport) {
      sistema.style.setProperty("--alto-viewport-movil", `${window.visualViewport.height}px`);
    }
  };
  ajustarAltoVisible();
  window.visualViewport?.addEventListener("resize", ajustarAltoVisible);

  botonPublico.addEventListener("click", (evento) => {
    const abrir = !cabeceraPublica.classList.contains("menu-publico-abierto");
    cambiarMenuPublico(abrir);
    if (abrir && evento.detail === 0) menuPublico.querySelector("a")?.focus();
  });

  menuPublico.addEventListener("click", (evento) => {
    if (evento.target.closest("a")) cambiarMenuPublico(false);
  });

  cabeceraPublica.querySelectorAll('.acciones-header a').forEach((enlace) => {
    enlace.addEventListener("click", () => cambiarMenuPublico(false));
  });

  botonSistema.addEventListener("click", (evento) => {
    const abrir = !sistema.classList.contains("menu-sistema-abierto");
    cambiarMenuSistema(abrir);
    if (abrir && evento.detail === 0) {
      (sidebar.querySelector(".menu-sistema a.activo") || sidebar.querySelector(".menu-sistema a"))?.focus();
    }
  });

  enlacesSistema.forEach((enlace) => {
    enlace.addEventListener("click", () => {
      marcarModuloActivo(enlace);
      cambiarMenuSistema(false, true);
    });
  });

  if (botonUsuario && menuUsuario) {
    botonUsuario.addEventListener("click", () => {
      botonUsuario.setAttribute("aria-expanded", String(!menuUsuario.hidden));
    });
  }

  botonCerrarSesion?.addEventListener("click", () => {
    cambiarMenuSistema(false);
    cambiarMenuPublico(false);
    cerrarPerfil();
  });

  botonCerrarSesionMovil?.addEventListener("click", () => {
    cambiarMenuSistema(false);
    botonCerrarSesion?.click();
  });

  document.addEventListener("click", (evento) => {
    if (
      cabeceraPublica.classList.contains("menu-publico-abierto") &&
      !cabeceraPublica.contains(evento.target)
    ) {
      cambiarMenuPublico(false);
    }

    if (
      sistema.classList.contains("menu-sistema-abierto") &&
      !sidebar.contains(evento.target) &&
      !botonSistema.contains(evento.target)
    ) {
      cambiarMenuSistema(false);
    }

    if (
      menuUsuario && !menuUsuario.hidden &&
      !botonUsuario?.contains(evento.target) &&
      !menuUsuario.contains(evento.target)
    ) {
      cerrarPerfil();
    }
  });

  document.addEventListener("keydown", (evento) => {
    if (evento.key === "Escape") {
      if (cabeceraPublica.classList.contains("menu-publico-abierto")) cambiarMenuPublico(false, true);
      if (sistema.classList.contains("menu-sistema-abierto")) cambiarMenuSistema(false, true);
      if (menuUsuario && !menuUsuario.hidden) {
        cerrarPerfil();
        botonUsuario?.focus({ preventScroll: true });
      }
    }

    if (evento.key === "Tab" && sistema.classList.contains("menu-sistema-abierto")) {
      const enlaces = [...sidebar.querySelectorAll(".menu-sistema a, #btn-cerrar-sesion-movil")];
      const primero = enlaces[0];
      const ultimo = enlaces[enlaces.length - 1];
      if (evento.shiftKey && document.activeElement === primero) {
        evento.preventDefault();
        ultimo?.focus();
      } else if (!evento.shiftKey && document.activeElement === ultimo) {
        evento.preventDefault();
        primero?.focus();
      }
    }
  });

  window.addEventListener("resize", () => {
    if (!anchoPublico.matches) cambiarMenuPublico(false);
    else menuPublico.inert = !cabeceraPublica.classList.contains("menu-publico-abierto");
    if (!anchoSistema.matches) cambiarMenuSistema(false);
    else sidebar.inert = !sistema.classList.contains("menu-sistema-abierto");
  });

  marcarModuloActivo(enlacesSistema.find((enlace) => enlace.classList.contains("activo")) || enlacesSistema[0]);
  cambiarMenuPublico(false);
  cambiarMenuSistema(false);
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", iniciarNavegacionResponsive, { once: true });
} else {
  iniciarNavegacionResponsive();
}
})();
