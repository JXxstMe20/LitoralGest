document.addEventListener("DOMContentLoaded", async () => {
  const mensajeEl = document.getElementById("perfil-mensaje");
  const subtituloEl = document.getElementById("perfil-subtitulo");
  const avatarImg = document.getElementById("perfil-avatar-img");
  const avatarInicial = document.getElementById("perfil-inicial");
  const nombreCab = document.getElementById("perfil-nombre-cabecera");
  const correoCab = document.getElementById("perfil-correo-cabecera");
  const badgeRol = document.getElementById("perfil-badge-rol");

  const formPerfil = document.getElementById("form-editar-perfil");
  const inputNombre = document.getElementById("perfil-nombre");
  const inputArchivo = document.getElementById("perfil-foto-archivo");
  const nombreArchivoEl = document.getElementById("perfil-nombre-archivo");
  const inputDescripcion = document.getElementById("perfil-descripcion");

  const seccionArriendo = document.getElementById("seccion-solicitar-arriendo");
  const textoArriendo = document.getElementById("texto-solicitar-arriendo");
  const btnSolicitarArriendo = document.getElementById("btn-solicitar-arriendo");
  const btnLogout = document.getElementById("btn-logout-perfil");

  let fotoActual = "";
  let usuario = JSON.parse(localStorage.getItem("litoralgest-usuario") || "null");

  if (!usuario) {
    window.location.href = "login.html";
    return;
  }

  if (btnLogout) {
    btnLogout.addEventListener("click", () => {
      localStorage.removeItem("litoralgest-usuario");
      window.location.href = "login.html";
    });
  }

  function mostrarMensaje(texto, tipo = "info") {
    if (!mensajeEl) return;
    mensajeEl.textContent = texto;
    mensajeEl.className = `login-mensaje show ${tipo}`;
  }

  function actualizarAvatar(foto, nombre) {
    const limpia = (foto || "").trim();
    const inicial = (nombre || "U").trim().charAt(0).toUpperCase() || "U";

    if (avatarInicial) avatarInicial.textContent = inicial;

    if (avatarImg) {
      if (limpia) {
        avatarImg.src = limpia;
        avatarImg.style.display = "block";
        if (avatarInicial) avatarInicial.style.display = "none";
      } else {
        avatarImg.removeAttribute("src");
        avatarImg.style.display = "none";
        if (avatarInicial) avatarInicial.style.display = "block";
      }
    }
  }

  function pintarUsuario(u) {
    usuario = { ...usuario, ...u };
    localStorage.setItem("litoralgest-usuario", JSON.stringify(usuario));

    const rol = (usuario.rol || "TURISTA").toUpperCase();
    const estado = (usuario.estado || "APROBADO").toUpperCase();
    fotoActual = usuario.fotoUrl || "";

    if (subtituloEl) {
      subtituloEl.textContent = "Actualiza tu foto, descripción o solicita permiso para arrendar.";
    }
    if (nombreCab) nombreCab.textContent = usuario.nombre || "Usuario";
    if (correoCab) correoCab.textContent = usuario.email || "";
    if (badgeRol) badgeRol.textContent = `${rol} · ${estado}`;

    if (inputNombre) inputNombre.value = usuario.nombre || "";
    if (inputDescripcion) inputDescripcion.value = usuario.descripcion || "";
    actualizarAvatar(fotoActual, usuario.nombre);

    if (seccionArriendo && btnSolicitarArriendo && textoArriendo) {
      if (rol === "ADMIN") {
        btnSolicitarArriendo.style.display = "none";
        textoArriendo.textContent = "Tienes rol de administrador en la plataforma.";
      } else if (rol === "OPERADOR" && estado === "APROBADO") {
        btnSolicitarArriendo.style.display = "none";
        textoArriendo.innerHTML =
          'Ya eres arrendatario/operador aprobado. Puedes ir a tu <a href="operador.html">Panel Operador</a> para publicar servicios.';
      } else if (rol === "OPERADOR" && estado === "PENDIENTE") {
        btnSolicitarArriendo.disabled = true;
        btnSolicitarArriendo.textContent = "Solicitud pendiente";
        textoArriendo.textContent =
          "Tu solicitud de arriendo ya fue enviada y está pendiente de aprobación por el administrador.";
      } else {
        btnSolicitarArriendo.disabled = false;
        btnSolicitarArriendo.textContent = "Solicitar arriendo";
        textoArriendo.textContent =
          "Envía una solicitud para convertirte en arrendatario/operador. Un administrador revisará tu cuenta.";
      }
    }
  }

  try {
    const resp = await fetch(`https://litoralgest.onrender.com/api/perfil?usuarioId=${usuario.id}`);
    if (resp.ok) {
      const fresco = await resp.json();
      pintarUsuario(fresco);
    } else {
      pintarUsuario(usuario);
    }
  } catch (e) {
    pintarUsuario(usuario);
  }

  if (inputArchivo) {
    inputArchivo.addEventListener("change", () => {
      const archivo = inputArchivo.files && inputArchivo.files[0];
      if (!archivo) return;

      if (nombreArchivoEl) nombreArchivoEl.textContent = archivo.name;

      const lector = new FileReader();
      lector.onload = () => {
        fotoActual = String(lector.result || "");
        actualizarAvatar(fotoActual, inputNombre ? inputNombre.value : usuario.nombre);
      };
      lector.readAsDataURL(archivo);
    });
  }

  if (formPerfil) {
    formPerfil.addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        const resp = await fetch("https://litoralgest.onrender.com/api/perfil", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            usuarioId: Number(usuario.id),
            nombre: inputNombre.value.trim(),
            fotoUrl: fotoActual,
            descripcion: inputDescripcion.value.trim()
          })
        });

        const data = await resp.json().catch(() => ({}));
        if (!resp.ok) {
          mostrarMensaje(data.mensaje || "No se pudo guardar el perfil.", "error");
          return;
        }

        if (data.usuario) pintarUsuario(data.usuario);
        mostrarMensaje("¡Perfil guardado con éxito!", "info");
      } catch (err) {
        mostrarMensaje("Error al conectar con el servidor.", "error");
      }
    });
  }

  if (btnSolicitarArriendo) {
    btnSolicitarArriendo.addEventListener("click", async () => {
      if (!usuario || !usuario.id) {
        mostrarMensaje("No se encontró tu ID de usuario. Inicia sesión nuevamente.", "error");
        return;
      }

      try {
        const resp = await fetch("https://litoralgest.onrender.com/api/perfil/solicitar-arriendo", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ usuarioId: Number(usuario.id) })
        });

        const data = await resp.json().catch(() => ({}));
        if (!resp.ok) {
          mostrarMensaje(data.mensaje || `Error ${resp.status} al enviar la solicitud.`, "error");
          return;
        }

        if (data.usuario) pintarUsuario(data.usuario);
        mostrarMensaje(data.mensaje || "¡Solicitud de arriendo enviada!", "info");
      } catch (err) {
        mostrarMensaje("Error al conectar con el servidor en https://litoralgest.onrender.com.", "error");
      }
    });
  }
});