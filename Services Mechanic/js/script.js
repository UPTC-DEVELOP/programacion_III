
const datosTaller = {
  clientes: [],
  vehiculos: []
};
(() => {
  const imagenes = document.querySelectorAll("#inicio .imagen-carrusel");
  const anterior = document.getElementById("foto-anterior");
  const siguiente = document.getElementById("foto-siguiente");
  const pausa = document.getElementById("pausar-carrusel");
  const indicadores = document.querySelectorAll("#inicio .indicador");

  // Verifica que existan los elementos necesarios 
  if (!imagenes.length || !anterior || !siguiente || !pausa) {
    return;
  }

  let posicion = 0;
  let temporizador = null;


  // Cambia la imagen visible
  function mostrarImagen(nuevaPosicion) {
    posicion = (nuevaPosicion + imagenes.length) % imagenes.length;

    imagenes.forEach((imagen, indice) => {
      imagen.hidden = indice !== posicion;
    });

    indicadores.forEach((indicador, indice) => {
      const estaActivo = indice === posicion;

      indicador.classList.toggle("activo", estaActivo);

      if (estaActivo) {
        indicador.setAttribute("aria-current", "true");
      } else {
        indicador.removeAttribute("aria-current");
      }
    });
  }


  // Reproducción automática
  function iniciarCarrusel() {
    clearInterval(temporizador);

    temporizador = setInterval(() => {
      mostrarImagen(posicion + 1);
    }, 5000);

    pausa.textContent = "⏸";
    pausa.setAttribute("aria-label", "Pausar carrusel");
  }


  // Detiene la reproducción automática
  function detenerCarrusel() {
    clearInterval(temporizador);
    temporizador = null;

    pausa.textContent = "▶";
    pausa.setAttribute("aria-label", "Reanudar carrusel");
  }


  // imagen anterior
  anterior.addEventListener("click", () => {
    mostrarImagen(posicion - 1);

    if (temporizador !== null) {
      iniciarCarrusel();
    }
  });


  // imagen siguiente
  siguiente.addEventListener("click", () => {
    mostrarImagen(posicion + 1);

    if (temporizador !== null) {
      iniciarCarrusel();
    }
  });


  // pausar o reanudar el carrusel
  pausa.addEventListener("click", () => {
    if (temporizador !== null) {
      detenerCarrusel();
    } else {
      iniciarCarrusel();
    }
  });


  // indicadores inferiores
  indicadores.forEach((indicador, indice) => {
    indicador.addEventListener("click", () => {
      mostrarImagen(indice);

      if (temporizador !== null) {
        iniciarCarrusel();
      }
    });
  });


  // estado inicial
  mostrarImagen(0);



  const reducirMovimiento = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  );

  if (reducirMovimiento.matches) {
    detenerCarrusel();
  } else {
    iniciarCarrusel();
  }
})();

// VALIDACIÓN DEL FORMULARIO DE SOLICITUD DE INFORMACIÓN

document.addEventListener("DOMContentLoaded", () => {

  const formulario = document.getElementById("form-solicitud");
  const notificacionSolicitud = document.getElementById("notificacion-solicitud");
  const iconoNotificacion = document.getElementById("icono-notificacion-solicitud");
  const tituloNotificacion = document.getElementById("titulo-notificacion-solicitud");
  const textoNotificacion = document.getElementById("texto-notificacion-solicitud");
  const botonEnviar = formulario?.querySelector('button[type="submit"]');
  const SOLICITUDES_ENDPOINT = "./panther/rest/solicitudes";

  if (!formulario) return;

  const mensajesError = {
    nombre: "Ingresa un nombre válido (mínimo 3 caracteres).",
    taller: "Ingresa el nombre del taller (mínimo 3 caracteres).",
    correo: "Ingresa un correo electrónico válido.",
    telefono: "Ingresa un teléfono válido (solo números, +, espacios, guiones).",
    "num-empleados": "El número de empleados no puede ser negativo.",
    "plan-interes": "Selecciona un plan de interés.",
    mensaje: "Escribe tu mensaje con al menos 10 caracteres."
  };

  function validarCampo(campo) {
    const spanError = document.getElementById(`error-${campo.id}`);
    const esValido = campo.checkValidity();

    if (!esValido) {
      campo.classList.add("campo-invalido");

      if (spanError) {
        spanError.textContent =
          mensajesError[campo.id] || "Este campo no es válido.";
      }
    } else {
      campo.classList.remove("campo-invalido");

      if (spanError) {
        spanError.textContent = "";
      }
    }

    return esValido;
  }

  const campos = formulario.querySelectorAll(
    "input, select, textarea"
  );

  campos.forEach((campo) => {

    campo.addEventListener("blur", () => {
      validarCampo(campo);
    });

    campo.addEventListener("input", () => {
      if (campo.classList.contains("campo-invalido")) {
        validarCampo(campo);
      }
    });

  });

  function mostrarMensajeEstado(texto, tipo) {

    if (
      !notificacionSolicitud ||
      !iconoNotificacion ||
      !tituloNotificacion ||
      !textoNotificacion
    ) return;

    const esExito = tipo === "exito";

    iconoNotificacion.textContent = esExito ? "✓" : "!";
    tituloNotificacion.textContent = esExito
      ? "¡Solicitud recibida!"
      : "No fue posible enviar la solicitud";
    textoNotificacion.textContent = texto;
    notificacionSolicitud.classList.remove("exito", "error");
    notificacionSolicitud.classList.add(esExito ? "exito" : "error");
    notificacionSolicitud.hidden = false;
  }

  function ocultarMensajeEstado() {
    if (notificacionSolicitud) {
      notificacionSolicitud.hidden = true;
    }
  }

  formulario.addEventListener("submit", async (evento) => {

    evento.preventDefault();

    let formularioValido = true;
    let primerCampoInvalido = null;

    campos.forEach((campo) => {

      const esValido = validarCampo(campo);

      if (!esValido) {
        formularioValido = false;

        if (!primerCampoInvalido) {
          primerCampoInvalido = campo;
        }
      }
    });

    if (!formularioValido) {

      mostrarMensajeEstado(
        "Revisa los campos marcados en rojo antes de enviar la solicitud.",
        "error"
      );

      if (primerCampoInvalido) {
        primerCampoInvalido.focus();
      }

      return;
    }

    const nombre = formulario.querySelector("#nombre").value.trim();
    const taller = formulario.querySelector("#taller").value.trim();
    const numeroEmpleados = formulario
      .querySelector("#num-empleados")
      .value.trim();
    const textoOriginalBoton = botonEnviar?.textContent || "Solicitar información";
    const payload = {
      nombreContacto: nombre,
      nombreTaller: taller,
      correo: formulario.querySelector("#correo").value.trim(),
      telefono: formulario.querySelector("#telefono").value.trim(),
      numeroEmpleados: numeroEmpleados === "" ? null : Number(numeroEmpleados),
      planInteres: formulario.querySelector("#plan-interes").value,
      mensaje: formulario.querySelector("#mensaje").value.trim()
    };

    ocultarMensajeEstado();

    if (botonEnviar) {
      botonEnviar.disabled = true;
      botonEnviar.textContent = "Enviando...";
    }

    try {
      const respuesta = await fetch(SOLICITUDES_ENDPOINT, {
        method: "POST",
        cache: "no-store",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json"
        },
        body: JSON.stringify(payload)
      });
      let contenido;

      try {
        contenido = await respuesta.json();
      } catch (error) {
        throw new Error("El servidor devolvió una respuesta no válida.");
      }

      const codigo = Number(contenido && contenido.code);
      const respuestaExitosa =
        (respuesta.status === 201 || respuesta.status === 202) &&
        codigo === respuesta.status &&
        respuesta.ok;

      if (!respuestaExitosa) {
        const mensajeServidor =
          typeof contenido?.data === "string"
            ? contenido.data
            : typeof contenido?.data?.mensaje === "string"
              ? contenido.data.mensaje
              : "No fue posible registrar la solicitud. Intenta nuevamente.";
        throw new Error(mensajeServidor);
      }

      mostrarMensajeEstado(
        `¡Gracias, ${nombre}! Registramos la solicitud de "${taller}". Un asesor te contactará pronto.`,
        "exito"
      );
      formulario.reset();
      campos.forEach((campo) => campo.classList.remove("campo-invalido"));
    } catch (error) {
      mostrarMensajeEstado(
        error instanceof TypeError
          ? "No fue posible conectar con el servidor. Conservamos los datos para que intentes nuevamente."
          : error instanceof Error
            ? error.message
            : "No fue posible registrar la solicitud. Conservamos los datos ingresados.",
        "error"
      );
    } finally {
      if (botonEnviar) {
        botonEnviar.disabled = false;
        botonEnviar.textContent = textoOriginalBoton;
      }
    }

  });

});


// LOGIN Y ACCESO AL APLICATIVO
document.addEventListener("DOMContentLoaded", () => {

  const botonLoginHeader = document.querySelector(".btn-login-header");
  const botonLogin = document.getElementById("btn-autenticar");
  const formularioLogin = document.getElementById("form-login");
  const usuarioLogin = document.getElementById("usuario-login");
  const contrasenaLogin = document.getElementById("contrasena-login");
  const errorLogin = document.getElementById("login-error");

  const sistema = document.getElementById("sistema");
  const login = document.getElementById("login");
  const headerPrincipal = document.querySelector("body > header");
  const main = document.querySelector("main");
  const footer = document.getElementById("contacto");
  const btnUsuario = document.getElementById("btn-usuario");
  const menuUsuario = document.getElementById("menu-usuario");
  const btnCerrarSesion = document.getElementById("btn-cerrar-sesion");
  const btnVolverLanding = document.querySelector(".btn-volver-landing");
  const nombreUsuario = document.querySelector(".nombre-usuario");

  const LOGIN_ENDPOINT = "./panther/rest/useraction/login";
  const PANTHER_TOKEN_KEY = "servicesMechanic.pantherToken";
  let autenticacionConfirmada = false;

  const mostrarErrorLogin = (mensaje) => {
    if (!errorLogin) {
      return;
    }

    errorLogin.textContent = mensaje;
    errorLogin.hidden = false;
  };

  const limpiarErrorLogin = () => {
    if (!errorLogin) {
      return;
    }

    errorLogin.textContent = "";
    errorLogin.hidden = true;
  };

  const limpiarAutenticacion = () => {
    try {
      sessionStorage.removeItem(PANTHER_TOKEN_KEY);
    } catch (error) {
      // No hay estado local que conservar si el navegador bloquea sessionStorage.
    }
  };

  const guardarToken = (token) => {
    try {
      sessionStorage.setItem(PANTHER_TOKEN_KEY, token);
    } catch (error) {
      throw new Error(
        "El navegador no permitió guardar temporalmente la sesión."
      );
    }
  };

  const mostrarSistema = () => {
    if (!autenticacionConfirmada) {
      sistema.hidden = true;
      return;
    }

    main.querySelectorAll(":scope > section").forEach((seccion) => {
      seccion.hidden = true;
    });

    login.hidden = true;
    sistema.hidden = false;

    if (headerPrincipal) {
      headerPrincipal.hidden = true;
    }

    if (footer) {
      footer.hidden = true;
    }

    window.scrollTo({
      top: 0,
      behavior: "smooth"
    });
  };

  // No se restaura una sesión solo porque exista un token local sin validar.
  limpiarAutenticacion();

  if (sistema) {
    sistema.hidden = true;
  }

  // Mostrar pantalla de login desde el landing
  if (botonLoginHeader && login && main) {
    botonLoginHeader.addEventListener("click", (evento) => {
      evento.preventDefault();

      main.querySelectorAll(":scope > section").forEach((seccion) => {
      seccion.hidden = true;
      });

      login.hidden = false;

      if (headerPrincipal) {
        headerPrincipal.hidden = true;
      }

      if (footer) {
        footer.hidden = true;
      }

      window.scrollTo({
        top: 0,
        behavior: "smooth"
      });
    });
  }

  // Autenticar con Panther antes de entrar al aplicativo
  if (
    formularioLogin &&
    botonLogin &&
    usuarioLogin &&
    contrasenaLogin &&
    sistema &&
    login &&
    main
  ) {
    formularioLogin.addEventListener("submit", async (evento) => {
      evento.preventDefault();
      limpiarErrorLogin();

      const user = usuarioLogin.value.trim();
      const password = contrasenaLogin.value;

      if (!user || !password) {
        mostrarErrorLogin("Ingresa el usuario y la contraseña.");
        return;
      }

      botonLogin.disabled = true;
      botonLogin.textContent = "Ingresando...";
      autenticacionConfirmada = false;
      sistema.hidden = true;

      try {
        limpiarAutenticacion();

        const respuesta = await fetch(LOGIN_ENDPOINT, {
          method: "POST",
          cache: "no-store",
          headers: {
            "Content-Type": "application/json",
            "Accept": "application/json"
          },
          body: JSON.stringify({ user, password })
        });

        let contenido;

        try {
          contenido = await respuesta.json();
        } catch (error) {
          throw new Error("Panther devolvió una respuesta que no es JSON válido.");
        }

        const codigoPanther = Number(contenido && contenido.code);

        if (!respuesta.ok) {
          if (
            respuesta.status === 401 ||
            respuesta.status === 403 ||
            codigoPanther === 401 ||
            codigoPanther === 403
          ) {
            mostrarErrorLogin("El usuario o la contraseña son incorrectos.");
            return;
          }

          throw new Error("No fue posible iniciar sesión con Panther.");
        }

        const datosUsuario = contenido && contenido.data;
        const token = datosUsuario && datosUsuario.keyAPI;
        const respuestaValida =
          contenido &&
          respuesta.status === 200 &&
          contenido.state === "OK" &&
          codigoPanther === 200 &&
          typeof token === "string" &&
          token.trim() !== "";

        if (!respuestaValida) {
          throw new Error("Panther devolvió una autenticación incompleta.");
        }

        guardarToken(token);
        autenticacionConfirmada = true;

        if (nombreUsuario && typeof datosUsuario.user === "string") {
          nombreUsuario.textContent = datosUsuario.user;
        }

        formularioLogin.reset();
        mostrarSistema();
      } catch (error) {
        autenticacionConfirmada = false;
        sistema.hidden = true;
        limpiarAutenticacion();
        mostrarErrorLogin(
          error instanceof TypeError
            ? "No fue posible conectar con Panther."
            : error instanceof Error
            ? error.message
            : "No fue posible conectar con Panther."
        );
      } finally {
        botonLogin.disabled = false;
        botonLogin.textContent = "Iniciar sesión";
      }
    });
  }

  // Volver del login al landing page
if (btnVolverLanding && login && main) {
  btnVolverLanding.addEventListener("click", () => {
    login.hidden = true;

    main.querySelectorAll(":scope > section").forEach((seccion) => {
      seccion.hidden =
        seccion.id === "login" ||
        seccion.id === "sistema";
    });

    if (headerPrincipal) {
      headerPrincipal.hidden = false;
    }

    if (footer) {
      footer.hidden = false;
    }

    window.scrollTo({
      top: 0,
      behavior: "smooth"
    });
  });
}

  // Abrir y cerrar menú de usuario
if (btnUsuario && menuUsuario) {
  btnUsuario.addEventListener("click", () => {
    menuUsuario.hidden = !menuUsuario.hidden;
  });
}

// Cerrar sesión y volver al landing page
if (btnCerrarSesion && sistema && main) {
  btnCerrarSesion.addEventListener("click", () => {
    // El cierre local no revoca el token que Panther conserva en el servidor.
    autenticacionConfirmada = false;
    limpiarAutenticacion();
    limpiarErrorLogin();
    formularioLogin?.reset();

    if (nombreUsuario) {
      nombreUsuario.textContent = "Usuario";
    }

    sistema.hidden = true;
    login.hidden = true;

    main.querySelectorAll(":scope > section").forEach((seccion) => {
    seccion.hidden =
    seccion.id === "login" ||
    seccion.id === "sistema";
    });

    if (headerPrincipal) {
      headerPrincipal.hidden = false;
    }

    if (footer) {
      footer.hidden = false;
    }

    if (menuUsuario) {
      menuUsuario.hidden = true;
    }

    window.scrollTo({
      top: 0,
      behavior: "smooth"
    });
  });
}

});

// NAVEGACIÓN DEL SISTEMA

document.addEventListener("DOMContentLoaded", () => {
  const enlaceInicio = document.querySelector(
    '.menu-sistema a[href="#dashboard"]'
  );

  const enlaceClientes = document.querySelector(
    '.menu-sistema a[href="#clientes"]'
  );

  const enlaceEmpleados = document.querySelector(
    '.menu-sistema a[href="#empleados"]'
  );
  const enlaceVehiculos = document.querySelector(
    '.menu-sistema a[href="#vehiculos"]'
  );

  const dashboard = document.getElementById("dashboard");
  const clientes = document.getElementById("clientes");
  const empleados = document.getElementById("empleados");
   const vehiculos = document.getElementById("vehiculos");

  const titulo = document.querySelector(".topbar-sistema h2");
  const subtitulo = document.querySelector(".topbar-sistema p");

  if (
    !enlaceInicio ||
    !enlaceClientes ||
    !enlaceEmpleados ||
    !dashboard ||
    !clientes ||
    !empleados ||
    !enlaceVehiculos ||
    !vehiculos
  ) {
    return;
  }

  // Todos los modulos comparten el mismo contenedor administrativo. Esta
  // limpieza en fase de captura evita que dos secciones queden visibles
  // cuando cada modulo procesa su propio enlace de menu.
  const seccionesSistema = [
    "dashboard",
    "clientes",
    "vehiculos",
    "servicios-sistema",
    "empleados",
    "repuestos",
    "facturacion",
    "solicitudes"
  ];

  document.querySelectorAll(".menu-sistema a").forEach((enlace) => {
    enlace.addEventListener(
      "click",
      () => {
        seccionesSistema.forEach((id) => {
          const seccion = document.getElementById(id);
          if (seccion) {
            seccion.hidden = true;
          }
        });
      },
      true
    );
  });

  function ocultarSecciones() {
    dashboard.hidden = true;
    clientes.hidden = true;
    empleados.hidden = true;
     vehiculos.hidden = true;

    enlaceInicio.classList.remove("activo");
    enlaceClientes.classList.remove("activo");
    enlaceEmpleados.classList.remove("activo");
     enlaceVehiculos.classList.remove("activo");
  }

  enlaceVehiculos.addEventListener("click", (evento) => {
    evento.preventDefault();

    ocultarSecciones();

    vehiculos.hidden = false;
    enlaceVehiculos.classList.add("activo");

    if (titulo) titulo.textContent = "Vehículos";
    if (subtitulo) {
      subtitulo.textContent = "Registro y consulta de vehículos";
    }
  });

  enlaceInicio.addEventListener("click", (evento) => {
    evento.preventDefault();

    ocultarSecciones();

    dashboard.hidden = false;
    enlaceInicio.classList.add("activo");

    if (titulo) titulo.textContent = "Inicio";
    if (subtitulo) subtitulo.textContent = "Panel principal";
  });

  enlaceClientes.addEventListener("click", (evento) => {
    evento.preventDefault();

    ocultarSecciones();

    clientes.hidden = false;
    enlaceClientes.classList.add("activo");

    if (titulo) titulo.textContent = "Clientes";
    if (subtitulo) {
      subtitulo.textContent = "Registro y consulta de clientes";
    }
  });

  enlaceEmpleados.addEventListener("click", (evento) => {
    evento.preventDefault();

    ocultarSecciones();

    empleados.hidden = false;
    enlaceEmpleados.classList.add("activo");

    if (titulo) titulo.textContent = "Empleados";
    if (subtitulo) {
      subtitulo.textContent = "Registro y consulta de empleados";
    }
  });
});
