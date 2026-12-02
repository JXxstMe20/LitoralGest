document.addEventListener("DOMContentLoaded", () => {
  const mensajeEl = document.getElementById("operador-mensaje");
  const subtituloEl = document.getElementById("operador-subtitulo");
  const bloqueEstado = document.getElementById("bloque-estado-operador");
  const tituloEstado = document.getElementById("titulo-estado-operador");
  const textoEstado = document.getElementById("texto-estado-operador");
  const contenidoAprobado = document.getElementById("contenido-operador-aprobado");
  const formCrear = document.getElementById("form-crear-servicio");
  const tbodyReservas = document.getElementById("tabla-reservas-operador");
  const btnLogout = document.getElementById("btn-logout-operador");

  const inputDescripcion = document.getElementById("servicio-descripcion");
  const selectCategoria = document.getElementById("servicio-categoria");
  const bloqueModalidad = document.getElementById("bloque-modalidad-alojamiento");
  const bloqueHorarios = document.getElementById("bloque-horarios-servicio");
  const inputHoraApertura = document.getElementById("servicio-hora-apertura");
  const inputHoraCierre = document.getElementById("servicio-hora-cierre");
  const labelPrecio = document.querySelector("label[for='servicio-precio']");

  const inputImagenes = document.getElementById("servicio-imagenes");
  const contadorFotosEl = document.getElementById("servicio-contador-fotos");
  const previewImagenesEl = document.getElementById("servicio-preview-imagenes");
  const MAX_IMAGENES = 10;
  let imagenesServicio = [];

  const usuario = JSON.parse(localStorage.getItem("litoralgest-usuario") || "null");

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

  if (!usuario) {
    window.location.href = "login.html";
    return;
  }

  const rol = (usuario.rol || "").toUpperCase();
  const estado = (usuario.estado || "PENDIENTE").toUpperCase();

  if (subtituloEl) {
    subtituloEl.textContent = `Sesión de ${usuario.nombre} · Rol: ${rol} · Estado: ${estado}`;
  }

  if (rol !== "OPERADOR" || estado !== "APROBADO") {
    if (contenidoAprobado) contenidoAprobado.style.display = "none";
    if (bloqueEstado) {
      bloqueEstado.classList.remove("hidden");
      if (rol !== "OPERADOR") {
        tituloEstado.textContent = "Acceso restringido a operadores";
        textoEstado.textContent = "Tu cuenta no tiene el rol de OPERADOR.";
      } else if (estado === "RECHAZADO") {
        tituloEstado.textContent = "Solicitud rechazada";
        textoEstado.textContent = "Tu solicitud de operador fue rechazada por administración.";
      } else {
        tituloEstado.textContent = "Cuenta pendiente de aprobación";
        textoEstado.textContent = "Un administrador debe aprobar tu cuenta antes de publicar o ver reservas.";
      }
    }
    return;
  }

  function esCategoriaAlojamiento(cat) {
    return cat === "Cabaña" || cat === "Hotel";
  }

  function actualizarFormularioPorCategoria() {
    const cat = (selectCategoria?.value || "").trim();
    const esAlojamiento = esCategoriaAlojamiento(cat);

    if (bloqueModalidad) {
      bloqueModalidad.classList.toggle("hidden", !esAlojamiento);
    }
    if (bloqueHorarios) {
      bloqueHorarios.classList.toggle("hidden", esAlojamiento);
    }

    if (esAlojamiento) {
      if (inputHoraApertura) {
        inputHoraApertura.required = false;
        inputHoraApertura.value = "15:00";
      }
      if (inputHoraCierre) {
        inputHoraCierre.required = false;
        inputHoraCierre.value = "11:00";
      }
      if (labelPrecio) {
        labelPrecio.textContent = "Precio base por día (CLP)";
      }
    } else {
      if (inputHoraApertura) {
        inputHoraApertura.required = true;
        if (!inputHoraApertura.value) inputHoraApertura.value = "09:00";
      }
      if (inputHoraCierre) {
        inputHoraCierre.required = true;
        if (!inputHoraCierre.value) inputHoraCierre.value = "19:00";
      }
      if (labelPrecio) {
        labelPrecio.textContent = "Precio (CLP)";
      }
    }
  }

  selectCategoria?.addEventListener("change", actualizarFormularioPorCategoria);
  actualizarFormularioPorCategoria();

  function comprimirImagen(archivo, maxLado = 700, calidad = 0.78) {
    return new Promise((resolve) => {
      const lector = new FileReader();
      lector.onload = () => {
        const img = new Image();
        img.onload = () => {
          let w = img.width;
          let h = img.height;
          if (w > h && w > maxLado) {
            h = Math.round((h * maxLado) / w);
            w = maxLado;
          } else if (h > maxLado) {
            w = Math.round((w * maxLado) / h);
            h = maxLado;
          }
          const canvas = document.createElement("canvas");
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL("image/jpeg", calidad));
        };
        img.src = String(lector.result || "");
      };
      lector.readAsDataURL(archivo);
    });
  }

  function renderizarPreviewImagenes() {
    if (contadorFotosEl) {
      contadorFotosEl.textContent = `${imagenesServicio.length} / ${MAX_IMAGENES} imágenes seleccionadas`;
    }
    if (!previewImagenesEl) return;

    previewImagenesEl.innerHTML = "";
    imagenesServicio.forEach((src, idx) => {
      const wrap = document.createElement("div");
      wrap.className = "galeria-preview-item";
      wrap.innerHTML = `
        <img src="${src}" alt="Foto ${idx + 1}" />
        <button type="button" class="galeria-quitar-btn" title="Quitar foto">×</button>
      `;
      wrap.querySelector(".galeria-quitar-btn").addEventListener("click", () => {
        imagenesServicio.splice(idx, 1);
        renderizarPreviewImagenes();
      });
      previewImagenesEl.appendChild(wrap);
    });
  }

  if (inputImagenes) {
    inputImagenes.addEventListener("change", async () => {
      const archivos = Array.from(inputImagenes.files || []);
      if (archivos.length === 0) return;

      const cupoDisponible = MAX_IMAGENES - imagenesServicio.length;
      if (cupoDisponible <= 0) {
        mostrarMensaje(`Solo puedes subir un máximo de ${MAX_IMAGENES} imágenes por servicio.`, "error");
        inputImagenes.value = "";
        return;
      }

      const seleccionados = archivos.slice(0, cupoDisponible);
      if (archivos.length > cupoDisponible) {
        mostrarMensaje(
          `Se agregaron ${seleccionados.length} fotos porque el límite es de ${MAX_IMAGENES} imágenes.`,
          "info"
        );
      }

      for (const archivo of seleccionados) {
        const base64 = await comprimirImagen(archivo);
        imagenesServicio.push(base64);
      }

      renderizarPreviewImagenes();
      inputImagenes.value = "";
    });
  }

  async function cargarReservasOperador() {
    if (!tbodyReservas) return;
    try {
      const resp = await fetch(`https://litoralgest.onrender.com/api/reservas/operador?operadorId=${usuario.id}`);
      if (!resp.ok) throw new Error("Error al cargar reservas");
      const reservas = await resp.json();

      tbodyReservas.innerHTML = "";
      if (!Array.isArray(reservas) || reservas.length === 0) {
        tbodyReservas.innerHTML = `
          <tr>
            <td colspan="5" style="padding: 18px; text-align: center; color: var(--text-muted);">
              Aún no tienes reservas registradas en tus servicios.
            </td>
          </tr>
        `;
        return;
      }

      reservas.forEach((r) => {
        const tr = document.createElement("tr");
        tr.style.borderBottom = "1px solid var(--card-border)";
        tr.innerHTML = `
          <td style="padding: 12px;"><strong>${r.clienteNombre}</strong></td>
          <td style="padding: 12px;">${r.servicioTitulo} (${r.comuna})</td>
          <td style="padding: 12px;">${r.fecha}</td>
          <td style="padding: 12px;">${r.bloqueHorario}</td>
          <td style="padding: 12px;">${r.estado}</td>
        `;
        tbodyReservas.appendChild(tr);
      });
    } catch (err) {
      tbodyReservas.innerHTML = `
        <tr>
          <td colspan="5" style="padding: 18px; text-align: center; color: #ef4444;">
            No se pudieron cargar las reservas.
          </td>
        </tr>
      `;
    }
  }

  if (formCrear) {
    formCrear.addEventListener("submit", async (e) => {
      e.preventDefault();

      const diasSeleccionados = Array.from(
        document.querySelectorAll("#dias-trabajo-grupo input[type='checkbox']:checked")
      ).map((cb) => cb.value);

      if (diasSeleccionados.length === 0) {
        mostrarMensaje("Selecciona al menos un día de trabajo.", "error");
        return;
      }

      const titulo = document.getElementById("servicio-titulo").value.trim();
      const descripcion = inputDescripcion ? inputDescripcion.value.trim() : "";
      const categoria = (selectCategoria?.value || "").trim();
      const comuna = document.getElementById("servicio-comuna").value.trim();
      const precio = Number(document.getElementById("servicio-precio").value);
      const fechaInicio = document.getElementById("servicio-fecha-inicio").value;
      const fechaFin = document.getElementById("servicio-fecha-fin").value;
      const esAlojamiento = esCategoriaAlojamiento(categoria);
      const modalidadCobro = esAlojamiento ? "DIA_SEMANA" : "HORA";
      const horaApertura = esAlojamiento
        ? "15:00"
        : (inputHoraApertura?.value || "09:00");
      const horaCierre = esAlojamiento
        ? "11:00"
        : (inputHoraCierre?.value || "19:00");

      try {
        const resp = await fetch("https://litoralgest.onrender.com/api/servicios", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            operadorId: usuario.id,
            titulo,
            descripcion,
            categoria,
            comuna,
            precio,
            modalidadCobro,
            diasTrabajo: diasSeleccionados.join(","),
            fechaInicio,
            fechaFin,
            horaApertura,
            horaCierre,
            imagenUrl: imagenesServicio[0] || "",
            imagenes: imagenesServicio
          })
        });

        const data = await resp.json().catch(() => ({}));
        if (!resp.ok) {
          mostrarMensaje(data.mensaje || `Error ${resp.status} al publicar el servicio.`, "error");
          return;
        }

        mostrarMensaje("¡Servicio publicado con éxito!", "info");
        formCrear.reset();
        imagenesServicio = [];
        renderizarPreviewImagenes();
        actualizarFormularioPorCategoria();
        cargarReservasOperador();
      } catch (err) {
        console.error("Error publicar servicio:", err);
        mostrarMensaje("Error al conectar con el servidor.", "error");
      }
    });
  }

  cargarReservasOperador();
});