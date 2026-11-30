// Menu movil

const menuToggle = document.getElementById("menuToggle");
const navLinks = document.getElementById("navLinks");

if (menuToggle && navLinks) {

    menuToggle.addEventListener("click", () => {
        navLinks.classList.toggle("active");
    });

    const links = document.querySelectorAll(".nav-links a");

    links.forEach((link) => {
        link.addEventListener("click", () => {
            navLinks.classList.remove("active");
        });
    });
}


// Formulario de contacto

const contactForm = document.getElementById("contactForm");
const formMessage = document.getElementById("formMessage");

if (contactForm && formMessage) {

    contactForm.addEventListener("submit", (event) => {

        event.preventDefault();

        const name = document.getElementById("name").value.trim();
        const email = document.getElementById("email").value.trim();

        if (!name || !email) {

            formMessage.textContent =
                "Por favor completa todos los campos.";

            formMessage.style.color = "#dc2626";

            return;
        }

        formMessage.textContent =
            "Datos ingresados correctamente. Formulario de demostración.";

        formMessage.style.color = "#16a34a";

        contactForm.reset();
    });
}


// Año del footer

const year = document.getElementById("year");

if (year) {
    year.textContent = new Date().getFullYear();
}


// Inicio de sesion con Panther

const loginForm = document.getElementById("loginForm");
const loginMessage = document.getElementById("loginMessage");
const btnLogin = document.getElementById("btnLogin");

if (loginForm && loginMessage) {

    loginForm.addEventListener("submit", async (event) => {

        event.preventDefault();

        const usuario = document
            .getElementById("usuario").value.trim();

        const contrasenia = document
            .getElementById("contrasenia").value;

        if (!usuario || !contrasenia) {

            loginMessage.textContent =
                "Completa todos los campos.";

            loginMessage.style.color = "#dc2626";

            return;
        }

        btnLogin.disabled = true;
        btnLogin.textContent = "Ingresando...";

        try {

            const datos = await peticionAPI(
                "useraction/login",
                "POST",
                {
                    user: usuario,
                    password: contrasenia
                }
            );

            if (!datos || !datos.keyAPI) {

                throw new Error(
                    "No se recibió el token de acceso."
                );
            }

            guardarToken(datos.keyAPI);

            sessionStorage.setItem(
                "usuarioPanther",
                datos.user
            );

            loginMessage.textContent =
                "Inicio de sesión exitoso.";

            loginMessage.style.color = "#16a34a";

            window.location.href = "servicios.html";

        } catch (error) {

            loginMessage.textContent = error.message;

            loginMessage.style.color = "#dc2626";

        } finally {

            btnLogin.disabled = false;
            btnLogin.textContent = "Ingresar";
        }
    });
}