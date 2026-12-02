document.addEventListener("DOMContentLoaded", () => {
  const mensajeEl = document.getElementById("operador-reservas-mensaje");
  const subtituloEl = document.getElementById("operador-reservas-subtitulo");
  const tbodyReservas = document.getElementById("tabla-reservas-operador");
  const filtroEstado = document.getElementById("filtro-estado-reserva");
  const btnRefrescar = document.getElementById("btn-refrescar-reservas");
  const btnLogout = document.getElementById("btn-logout-operador");

  const usuario = JSON.parse(localStorage.getItem("litoralgest-usuario") || "null");
  let reservasCargadas = [];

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
  const estadoCuenta = (usuario.estado || "PENDIENTE").toUpperCase();

  if (rol !== "OPERADOR" || estadoCuenta !== "APROBADO") {
    window.location.href = "operador.html";
    return;
  }

  if (subtituloEl) {
    subtituloEl.textContent = `Operador: ${usuario.nombre} · Gestiona las reservas recibidas en tus publicaciones.`;
  }

  function badgeEstado(estado) {
    const est = (estado || "CONFIRMADA").toUpperCase();
    if (est === "COMPLETADA") {
      return `<span style="padding:4px 10px; border-radius:999px; font-size:0.8rem; font-weight:600; background:rgba(34,197,94,0.16); color:#22c55e;">COMPLETADA</span>`;
    }
    if (est === "CANCELADA") {
      return `<span style="padding:4px 10px; border-radius:999px; font-size:0.8rem; font-weight:600; background:rgba(239,68,68,0.16); color:#ef4444;">CANCELADA</span>`;
    }
    return `<span style="padding:4px 10px; border-radius:999px; font-size:0.8rem; font-weight:600; background:rgba(2,132,199,0.18); color:#38bdf8;">${est}</span>`;
  }

  function renderizarTabla() {
    if (!tbodyReservas) return;
    const estadoFiltro = (filtroEstado?.value || "").toUpperCase();

    const lista = reservasCargadas.filter((r) => {
      if (!estadoFiltro) return true;
      return (r.estado || "").toUpperCase() === estadoFiltro;
    });

    tbodyReservas.innerHTML = "";
    if (lista.length === 0) {
      tbodyReservas.innerHTML = `
        <tr>
          <td colspan="6" style="padding: 20px; text-align: center; color: var(--text-muted);">
            No hay reservas para mostrar con este filtro.
          </td>
        </tr>
      `;
      return;
    }

    lista.forEach((r) => {
      const tr = document.createElement("tr");
      tr.style.borderBottom = "1px solid var(--card-border)";
      const estActual = (r.estado || "CONFIRMADA").toUpperCase();

      tr.innerHTML = `
        <td style="padding: 12px;"><strong>${r.clienteNombre || "Cliente"}</strong></td>
        <td style="padding: 12px;">${r.servicioTitulo || "Servicio"} (${r.comuna || ""})</td>
        <td style="padding: 12px;">${r.fecha || "-"}</td>
        <td style="padding: 12px;">${r.bloqueHorario || "-"}</td>
        <td style="padding: 12px;">${badgeEstado(estActual)}</td>
        <td style="padding: 12px; text-align: right;">
          <div style="display: inline-flex; gap: 6px; flex-wrap: wrap; justify-content: flex-end;">
            ${
              estActual !== "COMPLETADA"
                ? `<button type="button" class="btn btn-secondary btn-completar" data-id="${r.id}" style="padding: 6px 10px; font-size: 0.82rem;">Completar</button>`
                : ""
            }
            <button type="button" class="btn btn-outline btn-eliminar" data-id="${r.id}" style="padding: 6px 10px; font-size: 0.82rem; border-color: #ef4444; color: #ef4444;">
              Eliminar
            </button>
          </div>
        </td>
      `;

      const btnCompletar = tr.querySelector(".btn-completar");
      if (btnCompletar) {
        btnCompletar.addEventListener("click", () => cambiarEstadoReserva(r.id, "COMPLETADA"));
      }

      const btnEliminar = tr.querySelector(".btn-eliminar");
      if (btnEliminar) {
        btnEliminar.addEventListener("click", () => eliminarReserva(r));
      }

      tbodyReservas.appendChild(tr);
    });
  }

  async function cargarReservasOperador() {
    if (!tbodyReservas) return;
    tbodyReservas.innerHTML = `
      <tr>
        <td colspan="6" style="padding: 18px; text-align: center; color: var(--text-muted);">
          Cargando reservas...
        </td>
      </tr>
    `;

    try {
      const resp = await fetch(`https://litoralgest.onrender.com/api/reservas/operador?operadorId=${usuario.id}`);
      if (!resp.ok) throw new Error("Error al cargar reservas");
      const data = await resp.json();
      reservasCargadas = Array.isArray(data) ? data : [];
      renderizarTabla();
    } catch (err) {
      console.error(err);
      tbodyReservas.innerHTML = `
        <tr>
          <td colspan="6" style="padding: 18px; text-align: center; color: #ef4444;">
            No se pudieron cargar las reservas.
          </td>
        </tr>
      `;
    }
  }

  async function cambiarEstadoReserva(reservaId, nuevoEstado) {
    try {
      const resp = await fetch(`https://litoralgest.onrender.com/api/reservas/${reservaId}/estado`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ estado: nuevoEstado, operadorId: usuario.id })
      });

      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        mostrarMensaje(data.mensaje || "No se pudo actualizar el estado de la reserva.", "error");
        return;
      }

      mostrarMensaje(`Reserva marcada como ${nuevoEstado}.`, "info");
      await cargarReservasOperador();
    } catch (err) {
      mostrarMensaje("Error al conectar con el servidor.", "error");
    }
  }

  async function eliminarReserva(reserva) {
    const ok = confirm(
      `¿Seguro que deseas eliminar la reserva de ${reserva.clienteNombre} (${reserva.servicioTitulo} - ${reserva.fecha})?`
    );
    if (!ok) return;

    try {
      const resp = await fetch(
        `https://litoralgest.onrender.com/api/reservas/${reserva.id}?operadorId=${usuario.id}`,
        { method: "DELETE" }
      );

      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        mostrarMensaje(data.mensaje || "No se pudo eliminar la reserva.", "error");
        return;
      }

      mostrarMensaje("Reserva eliminada correctamente.", "info");
      await cargarReservasOperador();
    } catch (err) {
      mostrarMensaje("Error al conectar con el servidor al eliminar.", "error");
    }
  }

  filtroEstado?.addEventListener("change", renderizarTabla);
  btnRefrescar?.addEventListener("click", cargarReservasOperador);

  cargarReservasOperador();
});