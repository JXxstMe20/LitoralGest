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
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

public class ReservaHandler implements HttpHandler {

    private static final Pattern PATRON_ESTADO = Pattern.compile("^/api/reservas/(\\d+)/estado$");
    private static final Pattern PATRON_ID = Pattern.compile("^/api/reservas/(\\d+)$");
    private static final Set<String> ESTADOS_VALIDOS = Set.of("CONFIRMADA", "COMPLETADA", "CANCELADA");

    @Override
    public void handle(HttpExchange exchange) throws IOException {
        exchange.getResponseHeaders().add("Access-Control-Allow-Origin", "*");
        exchange.getResponseHeaders().add("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
        exchange.getResponseHeaders().add("Access-Control-Allow-Headers", "Content-Type");

        if ("OPTIONS".equalsIgnoreCase(exchange.getRequestMethod())) {
            exchange.sendResponseHeaders(204, -1);
            return;
        }

        String ruta = exchange.getRequestURI().getPath();
        String metodo = exchange.getRequestMethod().toUpperCase();
        Map<String, String> params = parsearQuery(exchange.getRequestURI().getRawQuery());

        Matcher matcherEstado = PATRON_ESTADO.matcher(ruta);
        Matcher matcherId = PATRON_ID.matcher(ruta);

        if ("/api/reservas/ocupadas".equals(ruta) && "GET".equals(metodo)) {
            listarBloquesOcupados(exchange, params);
        } else if ("/api/reservas/operador".equals(ruta) && "GET".equals(metodo)) {
            listarReservasOperador(exchange, params);
        } else if ("/api/reservas".equals(ruta) && "POST".equals(metodo)) {
            String cuerpo = new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
            crearReserva(exchange, cuerpo);
        } else if (matcherEstado.matches() && "PUT".equals(metodo)) {
            int reservaId = parseEntero(matcherEstado.group(1), -1);
            String cuerpo = new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
            actualizarEstadoReserva(exchange, reservaId, cuerpo);
        } else if (matcherId.matches() && "DELETE".equals(metodo)) {
            int reservaId = parseEntero(matcherId.group(1), -1);
            int operadorId = parseEntero(params.get("operadorId"), -1);
            eliminarReserva(exchange, reservaId, operadorId);
        } else {
            enviarJson(exchange, 404, "{\"mensaje\":\"Ruta de reservas no encontrada\"}");
        }
    }

    private void actualizarEstadoReserva(HttpExchange exchange, int reservaId, String cuerpo) throws IOException {
        int operadorId = extraerEntero(cuerpo, "operadorId");
        String nuevoEstado = extraerTexto(cuerpo, "estado").toUpperCase();

        if (reservaId <= 0 || operadorId <= 0 || !ESTADOS_VALIDOS.contains(nuevoEstado)) {
            enviarJson(exchange, 400, "{\"mensaje\":\"Datos inválidos para actualizar estado de reserva.\"}");
            return;
        }

        String sql = "UPDATE public.reservas r " +
                     "SET estado = ? " +
                     "FROM public.servicios s " +
                     "WHERE r.id = ? AND r.servicio_id = s.id AND s.operador_id = ?";

        try (Connection conn = ConexionBD.obtenerConexion();
             PreparedStatement stmt = conn.prepareStatement(sql)) {

            stmt.setString(1, nuevoEstado);
            stmt.setInt(2, reservaId);
            stmt.setInt(3, operadorId);

            int filas = stmt.executeUpdate();
            if (filas == 0) {
                enviarJson(exchange, 404, "{\"mensaje\":\"Reserva no encontrada o no pertenece a tus servicios.\"}");
                return;
            }

            enviarJson(exchange, 200, "{\"mensaje\":\"Estado actualizado a " + escaparJson(nuevoEstado) + "\"}");
        } catch (SQLException e) {
            enviarJson(exchange, 500, "{\"mensaje\":\"Error al actualizar estado: " + escaparJson(e.getMessage()) + "\"}");
        }
    }

    private void eliminarReserva(HttpExchange exchange, int reservaId, int operadorId) throws IOException {
        if (reservaId <= 0 || operadorId <= 0) {
            enviarJson(exchange, 400, "{\"mensaje\":\"Falta reservaId u operadorId válido.\"}");
            return;
        }

        String sql = "DELETE FROM public.reservas r " +
                     "USING public.servicios s " +
                     "WHERE r.id = ? AND r.servicio_id = s.id AND s.operador_id = ?";

        try (Connection conn = ConexionBD.obtenerConexion();
             PreparedStatement stmt = conn.prepareStatement(sql)) {

            stmt.setInt(1, reservaId);
            stmt.setInt(2, operadorId);

            int filas = stmt.executeUpdate();
            if (filas == 0) {
                enviarJson(exchange, 404, "{\"mensaje\":\"Reserva no encontrada o no pertenece a tus servicios.\"}");
                return;
            }

            enviarJson(exchange, 200, "{\"mensaje\":\"Reserva eliminada correctamente.\"}");
        } catch (SQLException e) {
            enviarJson(exchange, 500, "{\"mensaje\":\"Error al eliminar reserva: " + escaparJson(e.getMessage()) + "\"}");
        }
    }

    private void listarBloquesOcupados(HttpExchange exchange, Map<String, String> params) throws IOException {
        int servicioId = parseEntero(params.get("servicioId"), -1);
        String fechaStr = params.getOrDefault("fecha", "").trim();

        if (servicioId <= 0 || fechaStr.isEmpty()) {
            enviarJson(exchange, 400, "{\"mensaje\":\"Falta servicioId o fecha.\"}");
            return;
        }

        Date fecha;
        try {
            fecha = Date.valueOf(fechaStr);
        } catch (IllegalArgumentException e) {
            enviarJson(exchange, 400, "{\"mensaje\":\"Fecha inválida. Usa YYYY-MM-DD.\"}");
            return;
        }

        String sql = "SELECT bloque_horario FROM public.reservas " +
                     "WHERE servicio_id = ? AND fecha = ? AND UPPER(COALESCE(estado, '')) <> 'CANCELADA'";

        StringBuilder json = new StringBuilder("[");
        boolean primero = true;

        try (Connection conn = ConexionBD.obtenerConexion();
             PreparedStatement stmt = conn.prepareStatement(sql)) {

            stmt.setInt(1, servicioId);
            stmt.setDate(2, fecha);

            ResultSet rs = stmt.executeQuery();
            while (rs.next()) {
                String bloque = rs.getString("bloque_horario");
                if (bloque != null && !bloque.isBlank()) {
                    if (!primero) json.append(",");
                    primero = false;
                    json.append("\"").append(escaparJson(bloque.trim())).append("\"");
                }
            }
            json.append("]");
            enviarJson(exchange, 200, json.toString());
        } catch (SQLException e) {
            enviarJson(exchange, 500, "{\"mensaje\":\"Error al consultar disponibilidad: " + escaparJson(e.getMessage()) + "\"}");
        }
    }

    private void listarReservasOperador(HttpExchange exchange, Map<String, String> params) throws IOException {
        int operadorId = parseEntero(params.get("operadorId"), -1);
        if (operadorId <= 0) {
            enviarJson(exchange, 400, "{\"mensaje\":\"operadorId inválido.\"}");
            return;
        }

        String sql = "SELECT r.id, r.servicio_id, s.titulo AS servicio_titulo, s.comuna, " +
                     "r.usuario_id, COALESCE(NULLIF(r.cliente_nombre, ''), u.nombre, u.email, 'Cliente') AS cliente_nombre, " +
                     "r.fecha, r.bloque_horario, r.cupos, r.estado " +
                     "FROM public.reservas r " +
                     "JOIN public.servicios s ON s.id = r.servicio_id " +
                     "LEFT JOIN public.usuarios u ON u.id = r.usuario_id " +
                     "WHERE s.operador_id = ? " +
                     "ORDER BY r.fecha DESC, r.id DESC";

        StringBuilder json = new StringBuilder("[");
        boolean primero = true;

        try (Connection conn = ConexionBD.obtenerConexion();
             PreparedStatement stmt = conn.prepareStatement(sql)) {

            stmt.setInt(1, operadorId);
            ResultSet rs = stmt.executeQuery();

            while (rs.next()) {
                if (!primero) json.append(",");
                primero = false;

                Date f = rs.getDate("fecha");
                json.append(String.format(
                    "{\"id\":%d,\"servicioId\":%d,\"servicioTitulo\":\"%s\",\"comuna\":\"%s\",\"usuarioId\":%d,\"clienteNombre\":\"%s\",\"fecha\":\"%s\",\"bloqueHorario\":\"%s\",\"cupos\":%d,\"estado\":\"%s\"}",
                    rs.getInt("id"),
                    rs.getInt("servicio_id"),
                    escaparJson(rs.getString("servicio_titulo")),
                    escaparJson(rs.getString("comuna")),
                    rs.getInt("usuario_id"),
                    escaparJson(rs.getString("cliente_nombre")),
                    f != null ? f.toString() : "",
                    escaparJson(rs.getString("bloque_horario")),
                    rs.getInt("cupos"),
                    escaparJson(rs.getString("estado"))
                ));
            }
            json.append("]");
            enviarJson(exchange, 200, json.toString());
        } catch (SQLException e) {
            enviarJson(exchange, 500, "{\"mensaje\":\"Error al cargar reservas del operador: " + escaparJson(e.getMessage()) + "\"}");
        }
    }

    private void crearReserva(HttpExchange exchange, String cuerpo) throws IOException {
        int usuarioId = extraerEntero(cuerpo, "usuarioId");
        int servicioId = extraerEntero(cuerpo, "servicioId");
        String fechaStr = extraerTexto(cuerpo, "fecha");
        String bloqueHorario = extraerTexto(cuerpo, "bloqueHorario");
        int cupos = extraerEntero(cuerpo, "cupos");
        if (cupos <= 0) cupos = 1;

        if (usuarioId <= 0 || servicioId <= 0 || fechaStr.isEmpty() || bloqueHorario.isEmpty()) {
            enviarJson(exchange, 400, "{\"mensaje\":\"Selecciona fecha y bloque horario para reservar.\"}");
            return;
        }

        Date fecha;
        try {
            fecha = Date.valueOf(fechaStr);
        } catch (IllegalArgumentException e) {
            enviarJson(exchange, 400, "{\"mensaje\":\"Formato de fecha inválido.\"}");
            return;
        }

        String sqlBuscarUsuario = "SELECT COALESCE(NULLIF(TRIM(nombre), ''), email) AS nombre_cliente FROM public.usuarios WHERE id = ?";
        String sqlInsertar = "INSERT INTO public.reservas " +
                             "(servicio_id, usuario_id, cliente_nombre, fecha, bloque_horario, cupos, estado) " +
                             "VALUES (?, ?, ?, ?, ?, ?, 'CONFIRMADA') " +
                             "RETURNING id, servicio_id, usuario_id, cliente_nombre, fecha, bloque_horario, cupos, estado";

        try (Connection conn = ConexionBD.obtenerConexion();
             PreparedStatement stmtUser = conn.prepareStatement(sqlBuscarUsuario)) {

            stmtUser.setInt(1, usuarioId);
            ResultSet rsUser = stmtUser.executeQuery();
            if (!rsUser.next()) {
                enviarJson(exchange, 404, "{\"mensaje\":\"Usuario no encontrado.\"}");
                return;
            }
            String clienteNombre = rsUser.getString("nombre_cliente");

            try (PreparedStatement stmtIns = conn.prepareStatement(sqlInsertar)) {
                stmtIns.setInt(1, servicioId);
                stmtIns.setInt(2, usuarioId);
                stmtIns.setString(3, clienteNombre);
                stmtIns.setDate(4, fecha);
                stmtIns.setString(5, bloqueHorario);
                stmtIns.setInt(6, cupos);

                ResultSet rs = stmtIns.executeQuery();
                if (rs.next()) {
                    String respJson = String.format(
                        "{\"mensaje\":\"Reserva confirmada\",\"reserva\":{\"id\":%d,\"servicioId\":%d,\"usuarioId\":%d,\"clienteNombre\":\"%s\",\"fecha\":\"%s\",\"bloqueHorario\":\"%s\",\"cupos\":%d,\"estado\":\"%s\"}}",
                        rs.getInt("id"),
                        rs.getInt("servicio_id"),
                        rs.getInt("usuario_id"),
                        escaparJson(rs.getString("cliente_nombre")),
                        rs.getDate("fecha").toString(),
                        escaparJson(rs.getString("bloque_horario")),
                        rs.getInt("cupos"),
                        escaparJson(rs.getString("estado"))
                    );
                    enviarJson(exchange, 201, respJson);
                }
            }
        } catch (SQLException e) {
            if ("23505".equals(e.getSQLState())) {
                enviarJson(exchange, 409, "{\"mensaje\":\"Ese bloque horario ya fue reservado en esa fecha.\"}");
            } else {
                enviarJson(exchange, 500, "{\"mensaje\":\"Error al guardar reserva: " + escaparJson(e.getMessage()) + "\"}");
            }
        }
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