package rutas;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpHandler;
import datos.ConexionBD;

import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.sql.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

public class AuthHandler implements HttpHandler {

    @Override
    public void handle(HttpExchange exchange) throws IOException {
        // Cabeceras CORS para permitir peticiones desde el Frontend
        exchange.getResponseHeaders().add("Access-Control-Allow-Origin", "*");
        exchange.getResponseHeaders().add("Access-Control-Allow-Methods", "POST, PUT, OPTIONS");
        exchange.getResponseHeaders().add("Access-Control-Allow-Headers", "Content-Type");

        if ("OPTIONS".equalsIgnoreCase(exchange.getRequestMethod())) {
            exchange.sendResponseHeaders(204, -1);
            return;
        }

        String metodo = exchange.getRequestMethod().toUpperCase();
        if (!"POST".equals(metodo) && !"PUT".equals(metodo)) {
            enviarJson(exchange, 405, "{\"mensaje\":\"Método no permitido\"}");
            return;
        }

        String ruta = exchange.getRequestURI().getPath();
        String cuerpo = new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);

        if ("/api/registro".equals(ruta)) {
            manejarRegistro(exchange, cuerpo);
        } else if ("/api/login".equals(ruta)) {
            manejarLogin(exchange, cuerpo);
        } else if ("/api/usuario/tema".equals(ruta)) {
            manejarActualizarTema(exchange, cuerpo);
        } else {
            enviarJson(exchange, 404, "{\"mensaje\":\"Ruta no encontrada\"}");
        }
    }

    private void manejarRegistro(HttpExchange exchange, String cuerpo) throws IOException {
        String nombre = extraerCampo(cuerpo, "nombre");
        String email = extraerCampo(cuerpo, "email");
        String password = extraerCampo(cuerpo, "password");
        String rol = extraerCampo(cuerpo, "rol");

        if (nombre.isEmpty() || email.isEmpty() || password.isEmpty()) {
            enviarJson(exchange, 400, "{\"mensaje\":\"Completa nombre, correo y contraseña.\"}");
            return;
        }

        String rolFinal = "OPERADOR".equalsIgnoreCase(rol) ? "OPERADOR" : "TURISTA";
        String estadoFinal = "OPERADOR".equals(rolFinal) ? "PENDIENTE" : "APROBADO";

        String sql = "INSERT INTO usuarios (nombre, email, password, rol, estado, tema_preferido) " +
                     "VALUES (?, ?, ?, ?, ?, 'light') RETURNING id, nombre, email, rol, estado, tema_preferido";

        try (Connection conn = ConexionBD.obtenerConexion();
             PreparedStatement stmt = conn.prepareStatement(sql)) {

            stmt.setString(1, nombre);
            stmt.setString(2, email);
            stmt.setString(3, password);
            stmt.setString(4, rolFinal);
            stmt.setString(5, estadoFinal);

            ResultSet rs = stmt.executeQuery();
            if (rs.next()) {
                String json = construirUsuarioJson(rs);
                enviarJson(exchange, 201, json);
            }
        } catch (SQLException e) {
            if ("23505".equals(e.getSQLState())) { // Correo duplicado en PostgreSQL
                enviarJson(exchange, 409, "{\"mensaje\":\"Ese correo o usuario ya está registrado.\"}");
            } else {
                enviarJson(exchange, 500, "{\"mensaje\":\"Error en BD: " + escaparJson(e.getMessage()) + "\"}");
            }
        }
    }

    private void manejarLogin(HttpExchange exchange, String cuerpo) throws IOException {
        String email = extraerCampo(cuerpo, "email");
        String password = extraerCampo(cuerpo, "password");

        String sql = "SELECT id, nombre, email, rol, estado, tema_preferido " +
                     "FROM usuarios WHERE email = ? AND password = ?";

        try (Connection conn = ConexionBD.obtenerConexion();
             PreparedStatement stmt = conn.prepareStatement(sql)) {

            stmt.setString(1, email);
            stmt.setString(2, password);

            ResultSet rs = stmt.executeQuery();
            if (rs.next()) {
                String json = construirUsuarioJson(rs);
                enviarJson(exchange, 200, json);
            } else {
                enviarJson(exchange, 401, "{\"mensaje\":\"Correo/usuario o contraseña incorrectos.\"}");
            }
        } catch (SQLException e) {
            enviarJson(exchange, 500, "{\"mensaje\":\"Error en BD: " + escaparJson(e.getMessage()) + "\"}");
        }
    }

    private void manejarActualizarTema(HttpExchange exchange, String cuerpo) throws IOException {
        int usuarioId = extraerEntero(cuerpo, "usuarioId");
        String tema = extraerCampo(cuerpo, "tema").toLowerCase();

        if (usuarioId <= 0 || (!"light".equals(tema) && !"dark".equals(tema) && !"claro".equals(tema) && !"oscuro".equals(tema))) {
            enviarJson(exchange, 400, "{\"mensaje\":\"Datos de tema inválidos.\"}");
            return;
        }

        String sql = "UPDATE public.usuarios SET tema_preferido = ? WHERE id = ?";

        try (Connection conn = ConexionBD.obtenerConexion();
             PreparedStatement stmt = conn.prepareStatement(sql)) {

            stmt.setString(1, tema);
            stmt.setInt(2, usuarioId);
            int filas = stmt.executeUpdate();

            if (filas == 0) {
                enviarJson(exchange, 404, "{\"mensaje\":\"Usuario no encontrado.\"}");
                return;
            }

            enviarJson(exchange, 200, "{\"mensaje\":\"Tema actualizado\",\"temaPreferido\":\"" + tema + "\"}");
        } catch (SQLException e) {
            enviarJson(exchange, 500, "{\"mensaje\":\"Error en BD: " + escaparJson(e.getMessage()) + "\"}");
        }
    }

    private String construirUsuarioJson(ResultSet rs) throws SQLException {
        return String.format(
            "{\"id\":%d,\"nombre\":\"%s\",\"email\":\"%s\",\"rol\":\"%s\",\"estado\":\"%s\",\"temaPreferido\":\"%s\"}",
            rs.getInt("id"),
            escaparJson(rs.getString("nombre")),
            escaparJson(rs.getString("email")),
            escaparJson(rs.getString("rol")),
            escaparJson(rs.getString("estado")),
            escaparJson(rs.getString("tema_preferido"))
        );
    }

    private int extraerEntero(String json, String clave) {
        Pattern p = Pattern.compile("\"" + clave + "\"\\s*:\\s*(\\d+)");
        Matcher m = p.matcher(json);
        if (!m.find()) return -1;
        try {
            return Integer.parseInt(m.group(1));
        } catch (NumberFormatException e) {
            return -1;
        }
    }

    private String extraerCampo(String json, String clave) {
        Pattern p = Pattern.compile("\"" + clave + "\"\\s*:\\s*\"([^\"]*)\"");
        Matcher m = p.matcher(json);
        return m.find() ? m.group(1).trim() : "";
    }

    private String escaparJson(String texto) {
        if (texto == null) return "";
        return texto.replace("\\", "\\\\").replace("\"", "\\\"");
    }

    private void enviarJson(HttpExchange exchange, int codigo, String json) throws IOException {
        byte[] bytes = json.getBytes(StandardCharsets.UTF_8);
        exchange.getResponseHeaders().set("Content-Type", "application/json; charset=UTF-8");
        exchange.sendResponseHeaders(codigo, bytes.length);
        try (OutputStream os = exchange.getResponseBody()) {
            os.write(bytes);
        }
    }
}