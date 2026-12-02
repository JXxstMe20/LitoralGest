document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("login-form");
  const titulo = document.getElementById("login-titulo");
  const subtitulo = document.getElementById("login-subtitulo");
  const grupoNombre = document.getElementById("grupo-nombre");
  const grupoRol = document.getElementById("grupo-rol");
  const nombreInput = document.getElementById("login-nombre");
  const emailInput = document.getElementById("login-email");
  const passwordInput = document.getElementById("login-password");
  const rolSelect = document.getElementById("login-rol");
  const btnSubmit = document.getElementById("btn-submit-login");
  const textoCambioModo = document.getElementById("texto-cambio-modo");
  const mensajeBox = document.getElementById("login-mensaje");
  const btnAyuda = document.getElementById("btn-ayuda-login");
  const helpPanel = document.getElementById("help-panel");

  let esRegistro = false;

  function mostrarMensaje(texto, tipo = "info") {
    mensajeBox.textContent = texto;
    mensajeBox.className = `login-mensaje show ${tipo}`;
  }

  function limpiarMensaje() {
    mensajeBox.textContent = "";
    mensajeBox.className = "login-mensaje";
  }

  function redirigirPorRol(rol) {
    const rolNormalizado = (rol || "TURISTA").toUpperCase();
    if (rolNormalizado === "ADMIN") {
      window.location.href = "admin.html";
    } else if (rolNormalizado === "OPERADOR") {
      window.location.href = "operador.html";
    } else {
      window.location.href = "reservas.html";
    }
  }

  function actualizarModoFormulario() {
    limpiarMensaje();
    if (esRegistro) {
      titulo.textContent = "Crea tu cuenta";
      subtitulo.textContent = "Registra tu nombre para reservar o solicitar acceso como operador.";
      grupoNombre.classList.remove("hidden");
      grupoRol.classList.remove("hidden");
      btnSubmit.textContent = "Registrarse e ingresar";
      textoCambioModo.innerHTML =
        '¿Ya tienes una cuenta? <button type="button" id="btn-cambiar-modo" class="link-btn">Inicia sesión</button>';
    } else {
      titulo.textContent = "Inicia sesión";
      subtitulo.textContent = "Ingresa con tu cuenta para continuar en LitoralGest.";
      grupoNombre.classList.add("hidden");
      grupoRol.classList.add("hidden");
      btnSubmit.textContent = "Iniciar sesión";
      textoCambioModo.innerHTML =
        '¿No tienes una cuenta? <button type="button" id="btn-cambiar-modo" class="link-btn">Crea una</button>';
    }

    const nuevoBtnCambio = document.getElementById("btn-cambiar-modo");
    if (nuevoBtnCambio) {
      nuevoBtnCambio.addEventListener("click", () => {
        esRegistro = !esRegistro;
        actualizarModoFormulario();
      });
    }
  }

  // Enlace inicial de "¿No tienes una cuenta? Crea una"
  const btnInicial = document.getElementById("btn-cambiar-modo");
  if (btnInicial) {
    btnInicial.addEventListener("click", () => {
      esRegistro = true;
      actualizarModoFormulario();
    });
  }

  if (btnAyuda && helpPanel) {
    btnAyuda.addEventListener("click", () => {
      const abierto = helpPanel.classList.toggle("open");
      btnAyuda.setAttribute("aria-expanded", String(abierto));
    });
  }

  if (form) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      limpiarMensaje();

      const nombre = nombreInput.value.trim();
      const email = emailInput.value.trim();
      const password = passwordInput.value;
      const rol = rolSelect.value;

      if (esRegistro && !nombre) {
        mostrarMensaje("Por favor ingresa tu nombre completo para registrarte.", "error");
        return;
      }

      if (!email || !password) {
        mostrarMensaje("Por favor completa tu correo/usuario y contraseña.", "error");
        return;
      }

      const endpoint = esRegistro
        ? "http://localhost:8080/api/registro"
        : "http://localhost:8080/api/login";

      const payload = esRegistro
        ? { nombre, email, password, rol }
        : { email, password };

      try {
        const resp = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });

        const data = await resp.json().catch(() => ({}));

        if (!resp.ok) {
          mostrarMensaje(
            data.mensaje || "No se pudo completar la operación. Revisa tus datos.",
            "error"
          );
          return;
        }

        if (data.estado === "PENDIENTE") {
          mostrarMensaje(
            "Tu solicitud de operador fue enviada y está pendiente de aprobación por un Administrador.",
            "info"
          );
          return;
        }

        localStorage.setItem("litoralgest-usuario", JSON.stringify(data));
        if (data.temaPreferido) {
          localStorage.setItem(`litoralgest-tema-${data.email}`, data.temaPreferido);
          localStorage.setItem("litoralgest-tema-general", data.temaPreferido);
        }

        redirigirPorRol(data.rol);
      } catch (err) {
        // Respaldo visual mientras el servidor Java aún no está encendido
        if (esRegistro && rol === "OPERADOR") {
          mostrarMensaje(
            `Solicitud registrada para "${nombre}". Un Administrador debe aprobar tu cuenta antes de ingresar.`,
            "info"
          );
          return;
        }

        const usuarioLocal = {
          nombre: nombre || email.split("@")[0],
          email,
          rol: "TURISTA",
          estado: "APROBADO"
        };
        localStorage.setItem("litoralgest-usuario", JSON.stringify(usuarioLocal));
        mostrarMensaje(
          `¡Bienvenido/a, ${usuarioLocal.nombre}! Redirigiendo a reservas.html...`,
          "info"
        );
        setTimeout(() => {
          window.location.href = "reservas.html";
        }, 700);
      }
    });
  }
});