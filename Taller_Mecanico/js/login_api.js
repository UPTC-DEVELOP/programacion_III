document.addEventListener("DOMContentLoaded", () => {
    const formulario = document.querySelector(".formulario-login");
    if (!formulario) return;

    const botonIngresar = formulario.querySelector('button[type="submit"]');

    formulario.addEventListener("submit", async function (e) {
        e.preventDefault();

        const usuarioValor = document.getElementById("usuario").value.trim();
        const contraseniaValor = document.getElementById("contrasenia").value;
        if (botonIngresar) botonIngresar.disabled = true;

        try {
            // 1. AUTENTICACIÓN PRINCIPAL CON PANTHER
            const respuesta = await fetch(
                "http://localhost/programacion%203/Taller_Mecanico/panther/backend_panther/panther/rest/useraction/login",
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        user: usuarioValor,
                        password: contraseniaValor
                    })
                }
            );

            const textoRespuesta = await respuesta.text();
            let resultado = {};

            if (textoRespuesta) {
                try {
                    resultado = JSON.parse(textoRespuesta);
                } catch (error) {
                    throw new Error(`Panther devolvió una respuesta inválida (HTTP ${respuesta.status}).`);
                }
            }

            if (!respuesta.ok || !resultado.data || !resultado.data.keyAPI) {
                const mensaje = typeof resultado.data === "string"
                    ? resultado.data
                    : `No se pudo iniciar sesión (HTTP ${respuesta.status}).`;
                throw new Error(mensaje);
            }

            sessionStorage.setItem("pantherApiToken", resultado.data.keyAPI);
            sessionStorage.setItem("pantherUser", resultado.data.user);

            // 2. AUTENTICACIÓN CON CLARISA EN SEGUNDO PLANO (no bloquea el ingreso)
            try {
                const respuestaClariza = await fetch(
                    "https://pru.clarisacloud.com:8443/seguridad/rest/api/v1/login/",
                    {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                            usuario: "Demo_api",
                            contrasenia: "12345678"
                        })
                    }
                );

                if (respuestaClariza.ok) {
                    const datosClariza = await respuestaClariza.json();
                    const tokenClarisa = datosClariza?.data?.token || datosClariza?.token;

                    if (tokenClarisa) {
                        sessionStorage.setItem("clarisa_token", tokenClarisa);
                        sessionStorage.setItem("clarisa_estado", "conectado");
                        sessionStorage.removeItem("clarisa_error");
                    } else {
                        sessionStorage.removeItem("clarisa_token");
                        sessionStorage.setItem("clarisa_estado", "sin_token");
                        sessionStorage.setItem("clarisa_error", "Clarisa respondió sin token.");
                    }
                } else {
                    sessionStorage.removeItem("clarisa_token");
                    sessionStorage.setItem("clarisa_estado", "error");
                    sessionStorage.setItem("clarisa_error", `Clarisa devolvió HTTP ${respuestaClariza.status}`);
                    console.warn("Clarisa respondió con estado:", respuestaClariza.status);
                }
            } catch (errorClariza) {
                sessionStorage.removeItem("clarisa_token");
                sessionStorage.setItem("clarisa_estado", "error");
                sessionStorage.setItem("clarisa_error", errorClariza.message || "Error de red con Clarisa");
                console.error("Error conectando con Clarisa:", errorClariza);
            }

            // 3. REDIRECCIÓN AL PANEL DE CONTROL
            window.location.href = formulario.getAttribute("action") || "PanelControlFramework.html";
        } catch (error) {
            console.error("Error al iniciar sesión con Panther:", error);
            alert(`No se pudo iniciar sesión con Panther: ${error.message}`);
        } finally {
            if (botonIngresar) botonIngresar.disabled = false;
        }
    });
});