document.addEventListener("DOMContentLoaded", () => {
  const grid = document.getElementById("grid-publicaciones");
  const estadoVacio = document.getElementById("estado-vacio");
  const estadoVacioTitulo = document.getElementById("estado-vacio-titulo");
  const estadoVacioTexto = document.getElementById("estado-vacio-texto");
  const contador = document.getElementById("contador-resultados");

  const formFiltros = document.getElementById("form-filtros");
  const inputNombre = document.getElementById("input-buscar-nombre");
  const selectComuna = document.getElementById("select-comuna");
  const selectCategoria = document.getElementById("select-categoria");
  const btnLimpiar = document.getElementById("btn-limpiar-filtros");

  const navAcciones = document.getElementById("nav-usuario-acciones");
  const modal = document.getElementById("modal-reserva");
  const btnCerrarModal = document.getElementById("btn-cerrar-modal");
  const formReserva = document.getElementById("form-confirmar-reserva");
  const modalMensaje = document.getElementById("modal-mensaje");

  const inputFechaReserva = document.getElementById("reserva-fecha");
  const ayudaFecha = document.getElementById("ayuda-fecha-disponible");
  const gridBloques = document.getElementById("grid-bloques-horarios");
  const inputBloqueSeleccionado = document.getElementById("reserva-bloque-horario");
  const btnSubmitReserva = document.getElementById("btn-submit-reserva");

  const labelFechaOriginal = inputFechaReserva
    ? inputFechaReserva.closest("div")?.querySelector("label")
    : null;
  const textoLabelFechaOriginal = labelFechaOriginal ? labelFechaOriginal.textContent : "1. Fecha de reserva";

  const tituloPasoBloque = modal
    ? Array.from(modal.querySelectorAll("label, h3, h4, p")).find((el) =>
        (el.textContent || "").toLowerCase().includes("bloque horario")
      )
    : null;
  const bloquePasoHorario = gridBloques ? gridBloques.closest("div") : null;

  // Contenedor de galería dentro del modal
  let galeriaModalWrap = null;
  let galeriaImgPrincipal = null;
  let galeriaContadorEl = null;
  let galeriaThumbsEl = null;
  let btnFotoPrev = null;
  let btnFotoNext = null;
  let fotosModalActuales = [];
  let indiceFotoActual = 0;

  if (modal) {
    const tituloModalEl = document.getElementById("modal-titulo");
    const anclaGaleria =
      tituloModalEl ||
      document.getElementById("modal-comuna-badge") ||
      modal.querySelector("h2, h3");

    if (anclaGaleria && anclaGaleria.parentElement) {
      galeriaModalWrap = document.createElement("div");
      galeriaModalWrap.id = "modal-galeria-servicio";
      galeriaModalWrap.style.margin = "10px 0 14px";
      galeriaModalWrap.innerHTML = `
        <div style="position:relative; border-radius:10px; overflow:hidden; border:1px solid var(--card-border); background:rgba(0,0,0,0.22);">
          <img id="modal-galeria-img" alt="Foto del servicio" style="width:100%; max-height:220px; object-fit:cover; display:block;" />
          <button type="button" id="modal-foto-prev" aria-label="Foto anterior" style="position:absolute; left:8px; top:50%; transform:translateY(-50%); width:32px; height:32px; border-radius:999px; border:none; background:rgba(15,23,42,0.72); color:#fff; font-size:1.15rem; cursor:pointer; display:none; align-items:center; justify-content:center;">‹</button>
          <button type="button" id="modal-foto-next" aria-label="Foto siguiente" style="position:absolute; right:8px; top:50%; transform:translateY(-50%); width:32px; height:32px; border-radius:999px; border:none; background:rgba(15,23,42,0.72); color:#fff; font-size:1.15rem; cursor:pointer; display:none; align-items:center; justify-content:center;">›</button>
          <span id="modal-galeria-contador" style="position:absolute; right:10px; bottom:8px; padding:2px 8px; border-radius:999px; background:rgba(15,23,42,0.78); color:#fff; font-size:0.78rem; display:none;">1 / 1</span>
        </div>
        <div id="modal-galeria-thumbs" style="display:flex; gap:6px; overflow-x:auto; margin-top:8px; padding-bottom:2px;"></div>
      `;
      anclaGaleria.insertAdjacentElement("afterend", galeriaModalWrap);

      galeriaImgPrincipal = galeriaModalWrap.querySelector("#modal-galeria-img");
      galeriaContadorEl = galeriaModalWrap.querySelector("#modal-galeria-contador");
      galeriaThumbsEl = galeriaModalWrap.querySelector("#modal-galeria-thumbs");
      btnFotoPrev = galeriaModalWrap.querySelector("#modal-foto-prev");
      btnFotoNext = galeriaModalWrap.querySelector("#modal-foto-next");

      btnFotoPrev?.addEventListener("click", () => {
        if (fotosModalActuales.length <= 1) return;
        indiceFotoActual = (indiceFotoActual - 1 + fotosModalActuales.length) % fotosModalActuales.length;
        renderizarGaleriaModal();
      });

      btnFotoNext?.addEventListener("click", () => {
        if (fotosModalActuales.length <= 1) return;
        indiceFotoActual = (indiceFotoActual + 1) % fotosModalActuales.length;
        renderizarGaleriaModal();
      });
    }
  }

  // Controles dinámicos para alojamiento (por días o por semana, desde - hasta)
  let alojContenedor = null;
  let selectTipoEstadia = null;
  let inputFechaHasta = null;
  let resumenEstadiaEl = null;

  if (inputFechaReserva && inputFechaReserva.parentElement) {
    alojContenedor = document.createElement("div");
    alojContenedor.id = "alojamiento-rango-controles";
    alojContenedor.className = "hidden";
    alojContenedor.style.marginTop = "12px";
    alojContenedor.innerHTML = `
      <div style="margin-bottom: 10px;">
        <label for="reserva-tipo-estadia" style="display:block; margin-bottom:6px; font-weight:600;">
          ¿Cómo deseas reservar?
        </label>
        <select id="reserva-tipo-estadia" class="operador-select" style="width:100%;">
          <option value="DIA">Por días (elige fecha desde y hasta)</option>
          <option value="SEMANA">Por semana (7 días por semana)</option>
        </select>
      </div>
      <div>
        <label for="reserva-fecha-hasta" style="display:block; margin-bottom:6px; font-weight:600;">
          Hasta (fecha de salida)
        </label>
        <input type="date" id="reserva-fecha-hasta" class="operador-input" style="width:100%;" />
      </div>
      <div id="reserva-resumen-estadia" style="margin-top:10px; font-size:0.9rem; color:var(--text-muted);"></div>
    `;
    inputFechaReserva.insertAdjacentElement("afterend", alojContenedor);

    selectTipoEstadia = alojContenedor.querySelector("#reserva-tipo-estadia");
    inputFechaHasta = alojContenedor.querySelector("#reserva-fecha-hasta");
    resumenEstadiaEl = alojContenedor.querySelector("#reserva-resumen-estadia");
  }

  let todasLasPublicaciones = [];
  let servicioActivoModal = null;

  const DIAS_SEMANA = ["Dom", "Lun", "Mar", "Mie", "Jue", "Vie", "Sab"];

  const usuarioGuardado = JSON.parse(localStorage.getItem("litoralgest-usuario") || "null");
  if (usuarioGuardado && navAcciones) {
    const rol = (usuarioGuardado.rol || "").toUpperCase();
    let botonPanel = "";

    if (rol === "ADMIN") {
      botonPanel = `<a href="admin.html" class="btn btn-primary">Panel Admin</a>`;
    } else if (rol === "OPERADOR") {
      botonPanel = `<a href="operador.html" class="btn btn-primary">Panel Operador</a>`;
    }

    navAcciones.innerHTML = `
      <span style="font-size:0.9rem; color:var(--text-muted);">Hola, <strong>${usuarioGuardado.nombre}</strong></span>
      <a href="perfil.html" class="btn btn-secondary">Mi perfil</a>
      ${botonPanel}
      <a href="index.html" class="btn btn-secondary">Inicio</a>
      <button type="button" id="btn-cerrar-sesion" class="btn btn-outline">Salir</button>
    `;
    const btnSalir = document.getElementById("btn-cerrar-sesion");
    if (btnSalir) {
      btnSalir.addEventListener("click", () => {
        localStorage.removeItem("litoralgest-usuario");
        window.location.href = "login.html";
      });
    }
  }

  function mostrarModal() {
    if (!modal) return;
    modal.classList.remove("hidden");
    if (getComputedStyle(modal).display === "none") {
      modal.style.display = "flex";
    }
  }

  function ocultarModal() {
    if (!modal) return;
    modal.classList.add("hidden");
    if (modal.style.display === "flex") {
      modal.style.display = "";
    }
  }

  function formatearPrecio(precio) {
    return "$" + Number(precio || 0).toLocaleString("es-CL");
  }

  function esAlojamiento(item) {
    const mod = (item?.modalidadCobro || "").toUpperCase();
    if (mod === "DIA" || mod === "SEMANA" || mod === "DIA_SEMANA") return true;
    const cat = (item?.categoria || "").toLowerCase();
    return cat.includes("cabaña") || cat.includes("hotel");
  }

  function formatearDias(diasStr) {
    return (diasStr || "Lun,Mar,Mie,Jue,Vie,Sab,Dom")
      .split(",")
      .map((d) => d.trim())
      .filter(Boolean)
      .join(", ");
  }

  function sumarDiasISO(fechaISO, dias) {
    if (!fechaISO) return "";
    const [a, m, d] = fechaISO.split("-").map(Number);
    const dt = new Date(a, m - 1, d);
    dt.setDate(dt.getDate() + dias);
    const yyyy = dt.getFullYear();
    const mm = String(dt.getMonth() + 1).padStart(2, "0");
    const dd = String(dt.getDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
  }

  function diferenciaDiasISO(inicioISO, finISO) {
    if (!inicioISO || !finISO) return 0;
    const [a1, m1, d1] = inicioISO.split("-").map(Number);
    const [a2, m2, d2] = finISO.split("-").map(Number);
    const t1 = Date.UTC(a1, m1 - 1, d1);
    const t2 = Date.UTC(a2, m2 - 1, d2);
    return Math.round((t2 - t1) / 86400000);
  }

  function imagenPorDefecto(categoria) {
    const cat = (categoria || "").toLowerCase();
    if (cat.includes("lancha")) {
      return "https://images.unsplash.com/photo-1544551763-46a013bb70d5?auto=format&fit=crop&w=800&q=80";
    }
    if (cat.includes("hotel")) {
      return "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=800&q=80";
    }
    return "https://images.unsplash.com/photo-1499793983690-e29da59ef1c2?auto=format&fit=crop&w=800&q=80";
  }

  function obtenerImagenesServicio(servicio) {
    const lista = [];
    if (Array.isArray(servicio?.imagenes)) {
      servicio.imagenes.forEach((src) => {
        if (typeof src === "string" && src.trim() !== "" && !lista.includes(src.trim())) {
          lista.push(src.trim());
        }
      });
    }
    if (typeof servicio?.imagenUrl === "string" && servicio.imagenUrl.trim() !== "") {
      const principal = servicio.imagenUrl.trim();
      if (!lista.includes(principal)) {
        lista.unshift(principal);
      }
    }
    if (lista.length === 0) {
      lista.push(imagenPorDefecto(servicio?.categoria));
    }
    return lista.slice(0, 10);
  }

  function renderizarGaleriaModal() {
    if (!galeriaImgPrincipal || fotosModalActuales.length === 0) return;

    if (indiceFotoActual < 0 || indiceFotoActual >= fotosModalActuales.length) {
      indiceFotoActual = 0;
    }

    const titulo = servicioActivoModal?.titulo || servicioActivoModal?.nombre || "Servicio";
    galeriaImgPrincipal.src = fotosModalActuales[indiceFotoActual];
    galeriaImgPrincipal.alt = `${titulo} - foto ${indiceFotoActual + 1}`;

    const tieneVarias = fotosModalActuales.length > 1;
    if (btnFotoPrev) btnFotoPrev.style.display = tieneVarias ? "flex" : "none";
    if (btnFotoNext) btnFotoNext.style.display = tieneVarias ? "flex" : "none";
    if (galeriaContadorEl) {
      galeriaContadorEl.style.display = tieneVarias ? "inline-block" : "none";
      galeriaContadorEl.textContent = `${indiceFotoActual + 1} / ${fotosModalActuales.length}`;
    }

    if (galeriaThumbsEl) {
      galeriaThumbsEl.innerHTML = "";
      if (tieneVarias) {
        fotosModalActuales.forEach((src, idx) => {
          const thumb = document.createElement("img");
          thumb.src = src;
          thumb.alt = `Miniatura ${idx + 1}`;
          thumb.style.width = "54px";
          thumb.style.height = "40px";
          thumb.style.objectFit = "cover";
          thumb.style.borderRadius = "6px";
          thumb.style.cursor = "pointer";
          thumb.style.flexShrink = "0";
          thumb.style.opacity = idx === indiceFotoActual ? "1" : "0.55";
          thumb.style.border = idx === indiceFotoActual
            ? "2px solid #0284c7"
            : "1px solid var(--card-border)";
          thumb.addEventListener("click", () => {
            indiceFotoActual = idx;
            renderizarGaleriaModal();
          });
          galeriaThumbsEl.appendChild(thumb);
        });
      }
    }
  }

  function renderizarPublicaciones(lista) {
    if (!grid || !estadoVacio) return;
    grid.innerHTML = "";

    if (!lista || lista.length === 0) {
      grid.classList.add("hidden");
      estadoVacio.classList.remove("hidden");
      if (contador) contador.textContent = "0 publicaciones encontradas";

      const hayFiltrosActivos =
        (inputNombre && inputNombre.value.trim() !== "") ||
        (selectComuna && selectComuna.value !== "") ||
        (selectCategoria && selectCategoria.value !== "");

      if (hayFiltrosActivos && todasLasPublicaciones.length > 0) {
        if (estadoVacioTitulo) estadoVacioTitulo.textContent = "No encontramos coincidencias con tu búsqueda";
        if (estadoVacioTexto) {
          estadoVacioTexto.textContent = "Prueba con otro nombre o cambia la comuna seleccionada.";
        }
      } else {
        if (estadoVacioTitulo) estadoVacioTitulo.textContent = "Aún no hay publicaciones disponibles";
        if (estadoVacioTexto) {
          estadoVacioTexto.textContent =
            "Cuando los arrendadores y operadores publiquen sus cabañas, hoteles o paseos en lancha, aparecerán ordenados de 4 en 4 aquí automáticamente.";
        }
      }
      return;
    }

    estadoVacio.classList.add("hidden");
    grid.classList.remove("hidden");
    if (contador) {
      contador.textContent = `Mostrando ${lista.length} ${lista.length === 1 ? "publicación" : "publicaciones"}`;
    }

    lista.forEach((item) => {
      const card = document.createElement("article");
      card.className = "servicio-card";
      const tituloServicio = item.titulo || item.nombre || "Servicio";
      const fotos = obtenerImagenesServicio(item);
      const imgUrl = fotos[0];

      const aloj = esAlojamiento(item);
      const diasBonitos = formatearDias(item.diasTrabajo);
      const detalleDisponibilidad = aloj
        ? `Modalidad: <strong>Día / Semana</strong>`
        : `Horario: <strong>${item.horaApertura || "09:00"} - ${item.horaCierre || "19:00"}</strong>`;
      const descHtml = item.descripcion
        ? `<p class="servicio-desc" style="margin-bottom: 6px;">${item.descripcion}</p>`
        : "";
      const etiquetaPrecio = aloj ? "Desde / día" : "Por bloque horario";

      card.innerHTML = `
        <div class="servicio-img-wrap">
          <img src="${imgUrl}" alt="${tituloServicio}" loading="lazy" />
          <span class="badge-comuna">${item.comuna || "Litoral Central"}</span>
          <span class="badge-categoria">${item.categoria || "Servicio"}</span>
        </div>
        <div class="servicio-body">
          <h3 class="servicio-titulo">${tituloServicio}</h3>
          ${descHtml}
          <p class="servicio-desc">
            ${detalleDisponibilidad}<br />
            Días: ${diasBonitos}
          </p>
          <div class="servicio-footer">
            <div class="servicio-precio">
              ${formatearPrecio(item.precio)}
              <small>${etiquetaPrecio}</small>
            </div>
            <button type="button" class="btn btn-primary btn-reservar">Ver disponibilidad</button>
          </div>
        </div>
      `;

      const btnReservar = card.querySelector(".btn-reservar");
      if (btnReservar) {
        btnReservar.addEventListener("click", () => abrirModalReserva(item));
      }
      grid.appendChild(card);
    });
  }

  function aplicarFiltros() {
    const texto = inputNombre ? inputNombre.value.trim().toLowerCase() : "";
    const comuna = selectComuna ? selectComuna.value.toLowerCase() : "";
    const categoria = selectCategoria ? selectCategoria.value.toLowerCase() : "";

    const filtradas = todasLasPublicaciones.filter((item) => {
      const titulo = (item.titulo || item.nombre || "").toLowerCase();
      const desc = (item.descripcion || "").toLowerCase();
      const coincideNombre = !texto || titulo.includes(texto) || desc.includes(texto);
      const coincideComuna = !comuna || (item.comuna && item.comuna.toLowerCase() === comuna);
      const coincideCategoria = !categoria || (item.categoria && item.categoria.toLowerCase().includes(categoria));
      return coincideNombre && coincideComuna && coincideCategoria;
    });

    renderizarPublicaciones(filtradas);
  }

  async function cargarPublicaciones() {
    try {
      const resp = await fetch("http://localhost:8080/api/servicios");
      if (!resp.ok) throw new Error("No se pudieron cargar los servicios");
      const data = await resp.json();
      todasLasPublicaciones = Array.isArray(data) ? data : [];
      aplicarFiltros();
    } catch (error) {
      console.error("Error cargarPublicaciones:", error);
      todasLasPublicaciones = [];
      aplicarFiltros();
    }
  }

  function generarBloques(horaApertura, horaCierre) {
    const [hIni] = (horaApertura || "09:00").split(":").map(Number);
    const [hFin] = (horaCierre || "19:00").split(":").map(Number);
    const bloques = [];
    for (let h = hIni; h < hFin; h++) {
      const inicio = String(h).padStart(2, "0") + ":00";
      const fin = String(h + 1).padStart(2, "0") + ":00";
      bloques.push(`${inicio} - ${fin}`);
    }
    return bloques;
  }

  function sincronizarRangoAlojamiento(forzarSemana = false) {
    if (!servicioActivoModal || !esAlojamiento(servicioActivoModal) || !inputFechaReserva || !inputFechaHasta) {
      return;
    }

    const desde = inputFechaReserva.value;
    if (!desde) return;

    const tipo = selectTipoEstadia?.value || "DIA";
    const maxFecha = servicioActivoModal.fechaFin || "";

    inputFechaHasta.min = sumarDiasISO(desde, 1);
    if (maxFecha) {
      inputFechaHasta.max = maxFecha;
    } else {
      inputFechaHasta.removeAttribute("max");
    }

    if (tipo === "SEMANA") {
      if (forzarSemana || !inputFechaHasta.value || diferenciaDiasISO(desde, inputFechaHasta.value) < 7) {
        let sugerida = sumarDiasISO(desde, 7);
        if (maxFecha && sugerida > maxFecha) sugerida = maxFecha;
        inputFechaHasta.value = sugerida;
      }
    } else if (!inputFechaHasta.value || inputFechaHasta.value <= desde) {
      let sugerida = sumarDiasISO(desde, 1);
      if (maxFecha && sugerida > maxFecha) sugerida = maxFecha;
      inputFechaHasta.value = sugerida;
    }
  }

  async function actualizarDisponibilidadFecha() {
    if (!servicioActivoModal || !inputFechaReserva) return;

    const fechaVal = inputFechaReserva.value;
    const aloj = esAlojamiento(servicioActivoModal);

    if (inputBloqueSeleccionado) inputBloqueSeleccionado.value = "";
    if (btnSubmitReserva) btnSubmitReserva.disabled = true;
    if (modalMensaje) {
      modalMensaje.textContent = "";
      modalMensaje.className = "login-mensaje";
    }

    if (alojContenedor) alojContenedor.classList.toggle("hidden", !aloj);
    if (labelFechaOriginal) {
      labelFechaOriginal.textContent = aloj ? "1. Desde (fecha de ingreso)" : textoLabelFechaOriginal;
    }
    if (bloquePasoHorario) bloquePasoHorario.classList.toggle("hidden", aloj);
    if (tituloPasoBloque) tituloPasoBloque.classList.toggle("hidden", aloj);

    if (!fechaVal) {
      if (ayudaFecha) ayudaFecha.textContent = "Selecciona una fecha para revisar disponibilidad.";
      if (gridBloques) {
        gridBloques.innerHTML = `<span style="color: var(--text-muted); font-size: 0.9rem;">Selecciona una fecha para ver horarios.</span>`;
      }
      if (resumenEstadiaEl) resumenEstadiaEl.textContent = "";
      return;
    }

    if (servicioActivoModal.fechaInicio && fechaVal < servicioActivoModal.fechaInicio) {
      if (ayudaFecha) ayudaFecha.textContent = `Disponible desde el ${servicioActivoModal.fechaInicio}.`;
      if (gridBloques) {
        gridBloques.innerHTML = `<span style="color: #ef4444; font-size: 0.9rem;">Fecha fuera de temporada disponible.</span>`;
      }
      return;
    }
    if (servicioActivoModal.fechaFin && fechaVal > servicioActivoModal.fechaFin) {
      if (ayudaFecha) ayudaFecha.textContent = `Disponible hasta el ${servicioActivoModal.fechaFin}.`;
      if (gridBloques) {
        gridBloques.innerHTML = `<span style="color: #ef4444; font-size: 0.9rem;">Fecha fuera de temporada disponible.</span>`;
      }
      return;
    }

    const [anio, mes, dia] = fechaVal.split("-").map(Number);
    const fechaObj = new Date(anio, mes - 1, dia);
    const nombreDia = DIAS_SEMANA[fechaObj.getDay()];
    const diasPermitidos = (servicioActivoModal.diasTrabajo || "Lun,Mar,Mie,Jue,Vie,Sab,Dom")
      .split(",")
      .map((d) => d.trim());

    if (!diasPermitidos.includes(nombreDia)) {
      if (ayudaFecha) {
        ayudaFecha.textContent = `No disponible los días ${nombreDia}. Días activos: ${formatearDias(servicioActivoModal.diasTrabajo)}.`;
      }
      if (gridBloques) {
        gridBloques.innerHTML = `<span style="color: #ef4444; font-size: 0.9rem;">Cerrado ese día de la semana.</span>`;
      }
      return;
    }

    if (aloj) {
      sincronizarRangoAlojamiento(false);
      const hastaVal = inputFechaHasta?.value || "";
      const tipo = selectTipoEstadia?.value || "DIA";
      const diasEstadia = diferenciaDiasISO(fechaVal, hastaVal);

      if (!hastaVal || diasEstadia <= 0) {
        if (ayudaFecha) ayudaFecha.textContent = `Ingreso ${fechaVal} (${nombreDia}) disponible.`;
        if (resumenEstadiaEl) {
          resumenEstadiaEl.textContent = "Elige una fecha 'Hasta' posterior a la de ingreso.";
        }
        if (btnSubmitReserva) btnSubmitReserva.disabled = true;
        return;
      }

      if (servicioActivoModal.fechaFin && hastaVal > servicioActivoModal.fechaFin) {
        if (resumenEstadiaEl) {
          resumenEstadiaEl.textContent = `La salida supera la fecha disponible (${servicioActivoModal.fechaFin}).`;
        }
        if (btnSubmitReserva) btnSubmitReserva.disabled = true;
        return;
      }

      const precioBase = Number(servicioActivoModal.precio || 0);
      let totalEstimado = 0;
      let etiquetaResumen = "";

      if (tipo === "SEMANA") {
        const semanas = Math.max(1, Math.ceil(diasEstadia / 7));
        totalEstimado = semanas * precioBase * 7;
        etiquetaResumen = `Estadía: ${diasEstadia} días (${semanas} ${semanas === 1 ? "semana" : "semanas"}) · Total estimado: ${formatearPrecio(totalEstimado)}`;
        if (inputBloqueSeleccionado) inputBloqueSeleccionado.value = `Semana (${fechaVal} a ${hastaVal})`;
      } else {
        totalEstimado = diasEstadia * precioBase;
        etiquetaResumen = `Estadía: ${diasEstadia} ${diasEstadia === 1 ? "día" : "días"} (${fechaVal} a ${hastaVal}) · Total estimado: ${formatearPrecio(totalEstimado)}`;
        if (inputBloqueSeleccionado) inputBloqueSeleccionado.value = `Días (${fechaVal} a ${hastaVal})`;
      }

      if (ayudaFecha) {
        ayudaFecha.textContent = `Ingreso ${fechaVal} (${nombreDia}) disponible · Modalidad: ${tipo === "SEMANA" ? "Por semana" : "Por días"}.`;
      }
      if (resumenEstadiaEl) {
        resumenEstadiaEl.innerHTML = `<strong>${etiquetaResumen}</strong>`;
      }
      if (btnSubmitReserva) btnSubmitReserva.disabled = false;
      return;
    }

    if (!gridBloques) return;
    if (ayudaFecha) {
      ayudaFecha.textContent = `Día ${nombreDia} disponible. Elige un horario libre:`;
    }
    gridBloques.innerHTML = `<span style="color: var(--text-muted); font-size: 0.9rem;">Consultando disponibilidad...</span>`;

    let ocupados = [];
    try {
      const resp = await fetch(
        `http://localhost:8080/api/reservas/ocupadas?servicioId=${servicioActivoModal.id}&fecha=${fechaVal}`
      );
      if (resp.ok) {
        ocupados = await resp.json();
      }
    } catch (e) {
      ocupados = [];
    }

    const todosLosBloques = generarBloques(
      servicioActivoModal.horaApertura,
      servicioActivoModal.horaCierre
    );

    gridBloques.innerHTML = "";
    todosLosBloques.forEach((bloque) => {
      const estaOcupado = ocupados.includes(bloque);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.disabled = estaOcupado;
      btn.textContent = estaOcupado ? `${bloque} (Ocupado)` : bloque;
      btn.style.padding = "8px 10px";
      btn.style.borderRadius = "8px";
      btn.style.border = "1px solid var(--card-border)";
      btn.style.fontSize = "0.85rem";
      btn.style.cursor = estaOcupado ? "not-allowed" : "pointer";
      btn.style.background = estaOcupado ? "rgba(239, 68, 68, 0.14)" : "var(--bg-card)";
      btn.style.color = estaOcupado ? "#ef4444" : "inherit";

      if (!estaOcupado) {
        btn.addEventListener("click", () => {
          Array.from(gridBloques.querySelectorAll("button:not(:disabled)")).forEach((b) => {
            b.style.background = "var(--bg-card)";
            b.style.color = "inherit";
            b.style.borderColor = "var(--card-border)";
          });
          btn.style.background = "#0284c7";
          btn.style.color = "#ffffff";
          btn.style.borderColor = "#0284c7";
          if (inputBloqueSeleccionado) inputBloqueSeleccionado.value = bloque;
          if (btnSubmitReserva) btnSubmitReserva.disabled = false;
        });
      }

      gridBloques.appendChild(btn);
    });
  }

  function abrirModalReserva(servicio) {
    if (!usuarioGuardado) {
      alert("Inicia sesión o crea tu cuenta para poder reservar.");
      window.location.href = "login.html";
      return;
    }

    if (!modal) {
      console.error("No se encontró #modal-reserva en reservas.html");
      return;
    }

    servicioActivoModal = servicio;
    const aloj = esAlojamiento(servicio);

    fotosModalActuales = obtenerImagenesServicio(servicio);
    indiceFotoActual = 0;
    renderizarGaleriaModal();

    const inputSrvId = document.getElementById("reserva-servicio-id");
    if (inputSrvId) inputSrvId.value = servicio.id;

    const badgeEl = document.getElementById("modal-comuna-badge");
    if (badgeEl) badgeEl.textContent = `${servicio.comuna} · ${servicio.categoria || "Servicio"}`;

    const tituloEl = document.getElementById("modal-titulo");
    if (tituloEl) tituloEl.textContent = servicio.titulo || servicio.nombre || "Servicio";

    const descEl = document.getElementById("modal-descripcion");
    if (descEl) {
      const descTexto = servicio.descripcion
        ? `<p style="margin: 0 0 8px; color: var(--text-muted); font-size: 0.94rem;">${servicio.descripcion}</p>`
        : "";
      const tarifaTexto = aloj
        ? `${formatearPrecio(servicio.precio)} por día`
        : `${formatearPrecio(servicio.precio)} por bloque horario`;
      descEl.innerHTML = `${descTexto}<strong>Valor:</strong> ${tarifaTexto}`;
    }

    const infoHorarios = document.getElementById("modal-info-horarios");
    if (infoHorarios) {
      infoHorarios.style.lineHeight = "1.55";
      const rangoFechas =
        servicio.fechaInicio || servicio.fechaFin
          ? `<br /><strong>Temporada:</strong> ${servicio.fechaInicio || "Hoy"} al ${servicio.fechaFin || "Abierto"}`
          : "";
      const detalleModalidad = aloj
        ? `<strong>Arriendo:</strong> Disponible por día o semana`
        : `<strong>Atención:</strong> ${servicio.horaApertura || "09:00"} a ${servicio.horaCierre || "19:00"}`;

      infoHorarios.innerHTML = `
        ${detalleModalidad}<br />
        <strong>Días:</strong> ${formatearDias(servicio.diasTrabajo)}${rangoFechas}
      `;
    }

    if (inputFechaReserva) {
      const hoy = new Date().toISOString().split("T")[0];
      inputFechaReserva.min = servicio.fechaInicio && servicio.fechaInicio > hoy ? servicio.fechaInicio : hoy;
      if (servicio.fechaFin) {
        inputFechaReserva.max = servicio.fechaFin;
      } else {
        inputFechaReserva.removeAttribute("max");
      }

      inputFechaReserva.value = inputFechaReserva.min;
      if (aloj && selectTipoEstadia && inputFechaHasta) {
        selectTipoEstadia.value = "DIA";
        inputFechaHasta.value = "";
        sincronizarRangoAlojamiento(false);
      }
    }

    if (modalMensaje) {
      modalMensaje.textContent = "";
      modalMensaje.className = "login-mensaje";
    }

    mostrarModal();
    actualizarDisponibilidadFecha();
  }

  if (inputFechaReserva) {
    inputFechaReserva.addEventListener("change", () => {
      sincronizarRangoAlojamiento(selectTipoEstadia?.value === "SEMANA");
      actualizarDisponibilidadFecha();
    });
  }

  if (selectTipoEstadia) {
    selectTipoEstadia.addEventListener("change", () => {
      sincronizarRangoAlojamiento(selectTipoEstadia.value === "SEMANA");
      actualizarDisponibilidadFecha();
    });
  }

  if (inputFechaHasta) {
    inputFechaHasta.addEventListener("change", actualizarDisponibilidadFecha);
  }

  if (btnCerrarModal) {
    btnCerrarModal.addEventListener("click", ocultarModal);
  }

  if (modal) {
    modal.addEventListener("click", (e) => {
      if (e.target === modal) ocultarModal();
    });
  }

  if (formReserva) {
    formReserva.addEventListener("submit", async (e) => {
      e.preventDefault();
      const servicioId = Number(document.getElementById("reserva-servicio-id")?.value || servicioActivoModal?.id || 0);
      const fecha = inputFechaReserva?.value || "";
      const bloqueHorario = inputBloqueSeleccionado?.value || "";

      if (!fecha || !bloqueHorario) {
        if (modalMensaje) {
          modalMensaje.textContent = esAlojamiento(servicioActivoModal)
            ? "Selecciona las fechas desde y hasta para tu estadía."
            : "Selecciona una fecha y un bloque horario libre.";
          modalMensaje.className = "login-mensaje show error";
        }
        return;
      }

      try {
        const resp = await fetch("http://localhost:8080/api/reservas", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            usuarioId: usuarioGuardado.id,
            servicioId,
            fecha,
            bloqueHorario,
            cupos: 1
          })
        });

        const data = await resp.json().catch(() => ({}));
        if (!resp.ok) {
          if (modalMensaje) {
            modalMensaje.textContent = data.mensaje || "No se pudo completar la reserva.";
            modalMensaje.className = "login-mensaje show error";
          }
          actualizarDisponibilidadFecha();
          return;
        }

        if (modalMensaje) {
          modalMensaje.textContent = "¡Reserva confirmada! Quedó registrada en el sistema.";
          modalMensaje.className = "login-mensaje show info";
        }
        await actualizarDisponibilidadFecha();
        setTimeout(ocultarModal, 1300);
      } catch (err) {
        if (modalMensaje) {
          modalMensaje.textContent = "Error al conectar con el servidor.";
          modalMensaje.className = "login-mensaje show error";
        }
      }
    });
  }

  if (formFiltros) {
    formFiltros.addEventListener("submit", (e) => {
      e.preventDefault();
      aplicarFiltros();
    });
  }

  if (inputNombre) inputNombre.addEventListener("input", aplicarFiltros);
  if (selectComuna) selectComuna.addEventListener("change", aplicarFiltros);
  if (selectCategoria) selectCategoria.addEventListener("change", aplicarFiltros);

  if (btnLimpiar) {
    btnLimpiar.addEventListener("click", (e) => {
      e.preventDefault();
      if (inputNombre) inputNombre.value = "";
      if (selectComuna) selectComuna.selectedIndex = 0;
      if (selectCategoria) selectCategoria.selectedIndex = 0;
      aplicarFiltros();
      if (inputNombre) inputNombre.focus();
    });
  }

  cargarPublicaciones();
});