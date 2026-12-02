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

public class AdminHandler implements HttpHandler {

    @Override
    public void handle(HttpExchange exchange) throws IOException {
        exchange.getResponseHeaders().add("Access-Control-Allow-Origin", "*");
        exchange.getResponseHeaders().add("Access-Control-Allow-Methods", "GET, PUT, OPTIONS");
        exchange.getResponseHeaders().add("Access-Control-Allow-Headers", "Content-Type");

        if ("OPTIONS".equalsIgnoreCase(exchange.getRequestMethod())) {
            exchange.sendResponseHeaders(204, -1);
            return;
        }

        String ruta = exchange.getRequestURI().getPath();
        String metodo = exchange.getRequestMethod().toUpperCase();

        if ("/api/admin/operadores".equals(ruta) && "GET".equals(metodo)) {
            listarOperadores(exchange);
        } else if ("/api/admin/operadores/estado".equals(ruta) && "PUT".equals(metodo)) {
            String cuerpo = new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
            actualizarEstadoOperador(exchange, cuerpo);
        } else {
            enviarJson(exchange, 404, "{\"mensaje\":\"Ruta de administración no encontrada\"}");
        }
    }

    private void listarOperadores(HttpExchange exchange) throws IOException {
        String sql = "SELECT id, nombre, email, rol, estado FROM usuarios " +
                     "WHERE UPPER(rol) = 'OPERADOR' ORDER BY id DESC";

        StringBuilder json = new StringBuilder("[");
        boolean primero = true;

        try (Connection conn = ConexionBD.obtenerConexion();
             PreparedStatement stmt = conn.prepareStatement(sql);
             ResultSet rs = stmt.executeQuery()) {

            while (rs.next()) {
                if (!primero) json.append(",");
                primero = false;

                json.append(String.format(
                    "{\"id\":%d,\"nombre\":\"%s\",\"email\":\"%s\",\"rol\":\"%s\",\"estado\":\"%s\"}",
                    rs.getInt("id"),
                    escaparJson(rs.getString("nombre")),
                    escaparJson(rs.getString("email")),
                    escaparJson(rs.getString("rol")),
                    escaparJson(rs.getString("estado"))
                ));
            }

            json.append("]");
            enviarJson(exchange, 200, json.toString());
        } catch (SQLException e) {
            enviarJson(exchange, 500, "{\"mensaje\":\"Error al consultar operadores: " + escaparJson(e.getMessage()) + "\"}");
        }
    }

    private void actualizarEstadoOperador(HttpExchange exchange, String cuerpo) throws IOException {
        int id = extraerEntero(cuerpo, "id");
        String estado = extraerTexto(cuerpo, "estado").toUpperCase();

        if (id <= 0 || (!"APROBADO".equals(estado) && !"RECHAZADO".equals(estado) && !"PENDIENTE".equals(estado))) {
            enviarJson(exchange, 400, "{\"mensaje\":\"Datos inválidos para actualizar estado.\"}");
            return;
        }

        String sql = "UPDATE usuarios SET estado = ? WHERE id = ? AND UPPER(rol) = 'OPERADOR' " +
                     "RETURNING id, nombre, email, rol, estado";

        try (Connection conn = ConexionBD.obtenerConexion();
             PreparedStatement stmt = conn.prepareStatement(sql)) {

            stmt.setString(1, estado);
            stmt.setInt(2, id);

            ResultSet rs = stmt.executeQuery();
            if (rs.next()) {
                String respuesta = String.format(
                    "{\"mensaje\":\"Estado actualizado\",\"operador\":{\"id\":%d,\"nombre\":\"%s\",\"email\":\"%s\",\"rol\":\"%s\",\"estado\":\"%s\"}}",
                    rs.getInt("id"),
                    escaparJson(rs.getString("nombre")),
                    escaparJson(rs.getString("email")),
                    escaparJson(rs.getString("rol")),
                    escaparJson(rs.getString("estado"))
                );
                enviarJson(exchange, 200, respuesta);
            } else {
                enviarJson(exchange, 404, "{\"mensaje\":\"Operador no encontrado.\"}");
            }
        } catch (SQLException e) {
            enviarJson(exchange, 500, "{\"mensaje\":\"Error al actualizar estado: " + escaparJson(e.getMessage()) + "\"}");
        }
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

    private String extraerTexto(String json, String clave) {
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