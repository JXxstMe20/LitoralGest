document.addEventListener("DOMContentLoaded", () => {
  const themeToggle = document.getElementById("theme-toggle");

  function obtenerClaveTema() {
    const usuarioGuardado = localStorage.getItem("litoralgest-usuario");
    if (usuarioGuardado) {
      try {
        const usuario = JSON.parse(usuarioGuardado);
        if (usuario && usuario.email) {
          return `litoralgest-tema-${usuario.email}`;
        }
      } catch (e) {
      }
    }
    return "litoralgest-tema-general";
  }

  function aplicarTema() {
    const clave = obtenerClaveTema();
    const temaGuardado = localStorage.getItem(clave) || localStorage.getItem("litoralgest-tema-general");
    const esOscuro = temaGuardado === "dark";

    document.body.classList.toggle("dark-mode", esOscuro);

    if (themeToggle) {
      themeToggle.textContent = esOscuro ? "☀️ Modo Claro" : "🌙 Modo Oscuro";
    }
  }

  aplicarTema();

  if (themeToggle) {
    themeToggle.addEventListener("click", () => {
      document.body.classList.toggle("dark-mode");
      const esOscuro = document.body.classList.contains("dark-mode");
      const nuevoTema = esOscuro ? "dark" : "light";

      localStorage.setItem(obtenerClaveTema(), nuevoTema);
      localStorage.setItem("litoralgest-tema-general", nuevoTema);

      themeToggle.textContent = esOscuro ? "☀️ Modo Claro" : "🌙 Modo Oscuro";
    });
  }
});