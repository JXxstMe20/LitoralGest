package rutas;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpHandler;
import datos.ConexionBD;

import java.io.IOException;
import java.io.OutputStream;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.sql.*;
import java.util.HashMap;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

public class PerfilHandler implements HttpHandler {

    @Override
    public void handle(HttpExchange exchange) throws IOException {
        exchange.getResponseHeaders().set("Access-Control-Allow-Origin", "*");
        exchange.getResponseHeaders().set("Access-Control-Allow-Methods", "GET, POST, PUT, OPTIONS");
        exchange.getResponseHeaders().set("Access-Control-Allow-Headers", "Content-Type");

        if ("OPTIONS".equalsIgnoreCase(exchange.getRequestMethod())) {
            exchange.sendResponseHeaders(204, -1);
            return;
        }

        String ruta = exchange.getRequestURI().getPath();
        String metodo = exchange.getRequestMethod().toUpperCase();

        if ("/api/perfil".equals(ruta) && "GET".equals(metodo)) {
            Map<String, String> params = parsearQuery(exchange.getRequestURI().getRawQuery());
            obtenerPerfil(exchange, params);
        } else if ("/api/perfil".equals(ruta) && "PUT".equals(metodo)) {
            String cuerpo = new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
            actualizarPerfil(exchange, cuerpo);
        } else if ("/api/perfil/solicitar-arriendo".equals(ruta) && "POST".equals(metodo)) {
            String cuerpo = new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
            solicitarArriendo(exchange, cuerpo);
        } else {
            enviarJson(exchange, 404, "{\"mensaje\":\"Ruta de perfil no encontrada\"}");
        }
    }

    private void obtenerPerfil(HttpExchange exchange, Map<String, String> params) throws IOException {
        int usuarioId = parseEntero(params.get("usuarioId"), -1);
        if (usuarioId <= 0) {
            enviarJson(exchange, 400, "{\"mensaje\":\"usuarioId inválido.\"}");
            return;
        }

        String sql = "SELECT id, nombre, email, rol, estado, tema_preferido, foto_url, descripcion " +
                     "FROM public.usuarios WHERE id = ?";

        try (Connection conn = ConexionBD.obtenerConexion();
             PreparedStatement stmt = conn.prepareStatement(sql)) {

            stmt.setInt(1, usuarioId);
            ResultSet rs = stmt.executeQuery();

            if (!rs.next()) {
                enviarJson(exchange, 404, "{\"mensaje\":\"Usuario no encontrado.\"}");
                return;
            }

            enviarJson(exchange, 200, construirUsuarioJson(rs));
        } catch (SQLException e) {
            enviarJson(exchange, 500, "{\"mensaje\":\"Error al cargar perfil: " + escaparJson(e.getMessage()) + "\"}");
        }
    }

    private void actualizarPerfil(HttpExchange exchange, String cuerpo) throws IOException {
        int usuarioId = extraerEntero(cuerpo, "usuarioId");
        String nombre = extraerTexto(cuerpo, "nombre");
        String fotoUrl = extraerTexto(cuerpo, "fotoUrl");
        String descripcion = extraerTexto(cuerpo, "descripcion");

        if (usuarioId <= 0 || nombre.isEmpty()) {
            enviarJson(exchange, 400, "{\"mensaje\":\"El nombre es obligatorio.\"}");
            return;
        }

        String sql = "UPDATE public.usuarios " +
                     "SET nombre = ?, foto_url = ?, descripcion = ? " +
                     "WHERE id = ? " +
                     "RETURNING id, nombre, email, rol, estado, tema_preferido, foto_url, descripcion";

        try (Connection conn = ConexionBD.obtenerConexion();
             PreparedStatement stmt = conn.prepareStatement(sql)) {

            stmt.setString(1, nombre);
            stmt.setString(2, fotoUrl);
            stmt.setString(3, descripcion);
            stmt.setInt(4, usuarioId);

            ResultSet rs = stmt.executeQuery();
            if (!rs.next()) {
                enviarJson(exchange, 404, "{\"mensaje\":\"Usuario no encontrado.\"}");
                return;
            }

            String json = String.format(
                "{\"mensaje\":\"Perfil actualizado\",\"usuario\":%s}",
                construirUsuarioJson(rs)
            );
            enviarJson(exchange, 200, json);
        } catch (SQLException e) {
            enviarJson(exchange, 500, "{\"mensaje\":\"Error al guardar perfil: " + escaparJson(e.getMessage()) + "\"}");
        }
    }

    private void solicitarArriendo(HttpExchange exchange, String cuerpo) throws IOException {
        int usuarioId = extraerEntero(cuerpo, "usuarioId");
        if (usuarioId <= 0) {
            enviarJson(exchange, 400, "{\"mensaje\":\"usuarioId inválido.\"}");
            return;
        }

        String sqlBuscar = "SELECT id, rol, estado FROM public.usuarios WHERE id = ?";
        String sqlSolicitar = "UPDATE public.usuarios " +
                              "SET rol = 'OPERADOR', estado = 'PENDIENTE' " +
                              "WHERE id = ? " +
                              "RETURNING id, nombre, email, rol, estado, tema_preferido, foto_url, descripcion";

        try (Connection conn = ConexionBD.obtenerConexion();
             PreparedStatement stmtBuscar = conn.prepareStatement(sqlBuscar)) {

            stmtBuscar.setInt(1, usuarioId);
            ResultSet rsBuscar = stmtBuscar.executeQuery();
            if (!rsBuscar.next()) {
                enviarJson(exchange, 404, "{\"mensaje\":\"Usuario no encontrado.\"}");
                return;
            }

            String rolActual = rsBuscar.getString("rol");
            String estadoActual = rsBuscar.getString("estado");

            if ("ADMIN".equalsIgnoreCase(rolActual)) {
                enviarJson(exchange, 400, "{\"mensaje\":\"Tu cuenta ya es administradora.\"}");
                return;
            }
            if ("OPERADOR".equalsIgnoreCase(rolActual) && "APROBADO".equalsIgnoreCase(estadoActual)) {
                enviarJson(exchange, 400, "{\"mensaje\":\"Ya estás aprobado como arrendatario/operador.\"}");
                return;
            }

            try (PreparedStatement stmtSol = conn.prepareStatement(sqlSolicitar)) {
                stmtSol.setInt(1, usuarioId);
                ResultSet rs = stmtSol.executeQuery();
                if (rs.next()) {
                    String json = String.format(
                        "{\"mensaje\":\"Solicitud de arriendo enviada. Queda pendiente de aprobación del administrador.\",\"usuario\":%s}",
                        construirUsuarioJson(rs)
                    );
                    enviarJson(exchange, 200, json);
                }
            }
        } catch (SQLException e) {
            enviarJson(exchange, 500, "{\"mensaje\":\"Error al solicitar arriendo: " + escaparJson(e.getMessage()) + "\"}");
        }
    }

    private String construirUsuarioJson(ResultSet rs) throws SQLException {
        return String.format(
            "{\"id\":%d,\"nombre\":\"%s\",\"email\":\"%s\",\"rol\":\"%s\",\"estado\":\"%s\",\"temaPreferido\":\"%s\",\"fotoUrl\":\"%s\",\"descripcion\":\"%s\"}",
            rs.getInt("id"),
            escaparJson(rs.getString("nombre")),
            escaparJson(rs.getString("email")),
            escaparJson(rs.getString("rol")),
            escaparJson(rs.getString("estado")),
            escaparJson(rs.getString("tema_preferido")),
            escaparJson(rs.getString("foto_url")),
            escaparJson(rs.getString("descripcion"))
        );
    }

    private Map<String, String> parsearQuery(String rawQuery) {
        Map<String, String> map = new HashMap<>();
        if (rawQuery == null || rawQuery.isEmpty()) return map;
        for (String par : rawQuery.split("&")) {
            String[] kv = par.split("=", 2);
            if (kv.length == 2) {
                String k = URLDecoder.decode(kv[0], StandardCharsets.UTF_8);
                String v = URLDecoder.decode(kv[1], StandardCharsets.UTF_8);
                map.put(k, v);
            }
        }
        return map;
    }

    private int parseEntero(String val, int defecto) {
        if (val == null || val.isBlank()) return defecto;
        try {
            return Integer.parseInt(val.trim());
        } catch (NumberFormatException e) {
            return defecto;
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
        Pattern p = Pattern.compile("\"" + clave + "\"\\s*:\\s*\"([^\"]*)\"", Pattern.DOTALL);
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