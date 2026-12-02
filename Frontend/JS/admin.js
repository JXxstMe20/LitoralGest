document.addEventListener("DOMContentLoaded", () => {
  const tbody = document.getElementById("tabla-operadores");
  const mensajeEl = document.getElementById("admin-mensaje");
  const btnLogout = document.getElementById("btn-logout-admin");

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

  function badgeEstado(estado) {
    const est = (estado || "PENDIENTE").toUpperCase();
    if (est === "APROBADO") {
      return `<span style="padding:4px 10px; border-radius:999px; font-size:0.8rem; font-weight:600; background:#dcfce7; color:#166534;">APROBADO</span>`;
    }
    if (est === "RECHAZADO") {
      return `<span style="padding:4px 10px; border-radius:999px; font-size:0.8rem; font-weight:600; background:#fee2e2; color:#991b1b;">RECHAZADO</span>`;
    }
    return `<span style="padding:4px 10px; border-radius:999px; font-size:0.8rem; font-weight:600; background:#fef9c3; color:#854d0e;">PENDIENTE</span>`;
  }

  async function cambiarEstado(id, nuevoEstado) {
    try {
      const resp = await fetch("https://litoralgest.onrender.com/api/admin/operadores/estado", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, estado: nuevoEstado })
      });

      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        mostrarMensaje(data.mensaje || "No se pudo actualizar el estado.", "error");
        return;
      }

      mostrarMensaje(`Operador marcado como ${nuevoEstado}.`, "info");
      cargarOperadores();
    } catch (err) {
      mostrarMensaje("Error de conexión con el servidor.", "error");
    }
  }

  async function cargarOperadores() {
    try {
      const resp = await fetch("https://litoralgest.onrender.com/api/admin/operadores");
      if (!resp.ok) throw new Error("Error al obtener operadores");
      const operadores = await resp.json();

      tbody.innerHTML = "";
      if (!Array.isArray(operadores) || operadores.length === 0) {
        tbody.innerHTML = `
          <tr>
            <td colspan="5" style="padding: 20px; text-align: center; color: var(--text-muted);">
              No hay solicitudes de operadores registradas todavía.
            </td>
          </tr>
        `;
        return;
      }

      operadores.forEach((op) => {
        const tr = document.createElement("tr");
        tr.style.borderBottom = "1px solid var(--card-border)";
        tr.innerHTML = `
          <td style="padding: 12px 16px;">#${op.id}</td>
          <td style="padding: 12px 16px;"><strong>${op.nombre}</strong></td>
          <td style="padding: 12px 16px;">${op.email}</td>
          <td style="padding: 12px 16px;">${badgeEstado(op.estado)}</td>
          <td style="padding: 12px 16px; display: flex; gap: 8px;">
            <button type="button" class="btn btn-primary btn-aprobar" style="padding: 7px 12px; font-size: 0.85rem;">
              Aprobar
            </button>
            <button type="button" class="btn btn-outline btn-rechazar" style="padding: 7px 12px; font-size: 0.85rem;">
              Rechazar
            </button>
          </td>
        `;

        tr.querySelector(".btn-aprobar").addEventListener("click", () => cambiarEstado(op.id, "APROBADO"));
        tr.querySelector(".btn-rechazar").addEventListener("click", () => cambiarEstado(op.id, "RECHAZADO"));
        tbody.appendChild(tr);
      });
    } catch (err) {
      tbody.innerHTML = `
        <tr>
          <td colspan="5" style="padding: 20px; text-align: center; color: #ef4444;">
            No se pudo conectar con https://litoralgest.onrender.com/api/admin/operadores
          </td>
        </tr>
      `;
    }
  }

  cargarOperadores();
});