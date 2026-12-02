package rutas;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpHandler;
import datos.ConexionBD;

import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.sql.*;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

public class ServicioHandler implements HttpHandler {

    @Override
    public void handle(HttpExchange exchange) throws IOException {
        exchange.getResponseHeaders().set("Access-Control-Allow-Origin", "*");
        exchange.getResponseHeaders().set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
        exchange.getResponseHeaders().set("Access-Control-Allow-Headers", "Content-Type");

        if ("OPTIONS".equalsIgnoreCase(exchange.getRequestMethod())) {
            exchange.sendResponseHeaders(204, -1);
            return;
        }

        String metodo = exchange.getRequestMethod().toUpperCase();
        if ("GET".equals(metodo)) {
            listarServicios(exchange);
        } else if ("POST".equals(metodo)) {
            String cuerpo = new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
            crearServicio(exchange, cuerpo);
        } else {
            enviarJson(exchange, 405, "{\"mensaje\":\"Método no permitido\"}");
        }
    }

    private void listarServicios(HttpExchange exchange) throws IOException {
        String sql = "SELECT id, operador_id, titulo, descripcion, categoria, comuna, precio, capacidad_maxima, activo, " +
                     "modalidad_cobro, dias_trabajo, fecha_inicio, fecha_fin, hora_apertura, hora_cierre, imagen_url, imagenes_json " +
                     "FROM public.servicios WHERE activo = true ORDER BY id DESC";

        StringBuilder json = new StringBuilder("[");
        boolean primero = true;

        try (Connection conn = ConexionBD.obtenerConexion();
             PreparedStatement stmt = conn.prepareStatement(sql);
             ResultSet rs = stmt.executeQuery()) {

            while (rs.next()) {
                if (!primero) json.append(",");
                primero = false;
                json.append(construirServicioJson(rs));
            }

            json.append("]");
            enviarJson(exchange, 200, json.toString());
        } catch (SQLException e) {
            enviarJson(exchange, 500, "{\"mensaje\":\"Error al cargar servicios: " + escaparJson(e.getMessage()) + "\"}");
        }
    }

    private void crearServicio(HttpExchange exchange, String cuerpo) throws IOException {
        int operadorId = extraerEntero(cuerpo, "operadorId");
        String titulo = extraerTexto(cuerpo, "titulo");
        if (titulo.isEmpty()) titulo = extraerTexto(cuerpo, "nombre");
        String descripcion = extraerTexto(cuerpo, "descripcion");
        String categoria = extraerTexto(cuerpo, "categoria");
        String comuna = extraerTexto(cuerpo, "comuna");
        int precio = extraerEntero(cuerpo, "precio");
        int capacidadMaxima = extraerEntero(cuerpo, "capacidadMaxima");
        if (capacidadMaxima <= 0) capacidadMaxima = 4;

        String modalidadCobro = extraerTexto(cuerpo, "modalidadCobro").toUpperCase();
        if (modalidadCobro.isEmpty()) {
            modalidadCobro = ("Cabaña".equalsIgnoreCase(categoria) || "Hotel".equalsIgnoreCase(categoria))
                ? "DIA"
                : "HORA";
        }

        String diasTrabajo = extraerTexto(cuerpo, "diasTrabajo");
        if (diasTrabajo.isEmpty()) diasTrabajo = "Lun,Mar,Mie,Jue,Vie,Sab,Dom";

        String fechaInicioStr = extraerTexto(cuerpo, "fechaInicio");
        String fechaFinStr = extraerTexto(cuerpo, "fechaFin");
        String horaAperturaStr = extraerTexto(cuerpo, "horaApertura");
        if (horaAperturaStr.isEmpty()) horaAperturaStr = "09:00";
        String horaCierreStr = extraerTexto(cuerpo, "horaCierre");
        if (horaCierreStr.isEmpty()) horaCierreStr = "19:00";

        List<String> imagenes = extraerArregloTexto(cuerpo, "imagenes", 10);
        String imagenUrl = extraerTexto(cuerpo, "imagenUrl");
        if (imagenUrl.isEmpty() && !imagenes.isEmpty()) {
            imagenUrl = imagenes.get(0);
        }
        if (imagenes.isEmpty() && !imagenUrl.isEmpty()) {
            imagenes.add(imagenUrl);
        }
        String imagenesJson = listaAJson(imagenes);

        if (operadorId <= 0 || titulo.isEmpty() || categoria.isEmpty() || comuna.isEmpty() || precio <= 0) {
            enviarJson(exchange, 400, "{\"mensaje\":\"Completa título, categoría, comuna y precio válido.\"}");
            return;
        }

        Date fechaInicio = null;
        Date fechaFin = null;
        Time horaApertura;
        Time horaCierre;

        try {
            if (!fechaInicioStr.isEmpty()) fechaInicio = Date.valueOf(fechaInicioStr);
            if (!fechaFinStr.isEmpty()) fechaFin = Date.valueOf(fechaFinStr);
            horaApertura = Time.valueOf(normalizarHora(horaAperturaStr));
            horaCierre = Time.valueOf(normalizarHora(horaCierreStr));
        } catch (IllegalArgumentException ex) {
            enviarJson(exchange, 400, "{\"mensaje\":\"Revisa el formato de fechas (YYYY-MM-DD) u horas (HH:MM).\"}");
            return;
        }

        String sqlValidarOperador = "SELECT rol, estado FROM public.usuarios WHERE id = ?";
        String sqlInsertar = "INSERT INTO public.servicios " +
                             "(operador_id, titulo, descripcion, categoria, comuna, precio, capacidad_maxima, activo, " +
                             "modalidad_cobro, dias_trabajo, fecha_inicio, fecha_fin, hora_apertura, hora_cierre, imagen_url, imagenes_json) " +
                             "VALUES (?, ?, ?, ?, ?, ?, ?, true, ?, ?, ?, ?, ?, ?, ?, ?) " +
                             "RETURNING id, operador_id, titulo, descripcion, categoria, comuna, precio, capacidad_maxima, activo, " +
                             "modalidad_cobro, dias_trabajo, fecha_inicio, fecha_fin, hora_apertura, hora_cierre, imagen_url, imagenes_json";

        try (Connection conn = ConexionBD.obtenerConexion();
             PreparedStatement stmtVal = conn.prepareStatement(sqlValidarOperador)) {

            stmtVal.setInt(1, operadorId);
            ResultSet rsVal = stmtVal.executeQuery();

            if (!rsVal.next()) {
                enviarJson(exchange, 404, "{\"mensaje\":\"Usuario operador no encontrado.\"}");
                return;
            }

            String rol = rsVal.getString("rol");
            String estado = rsVal.getString("estado");

            if (!"OPERADOR".equalsIgnoreCase(rol) || !"APROBADO".equalsIgnoreCase(estado)) {
                enviarJson(exchange, 403, "{\"mensaje\":\"Solo los operadores APROBADOS pueden crear publicaciones.\"}");
                return;
            }

            try (PreparedStatement stmtIns = conn.prepareStatement(sqlInsertar)) {
                stmtIns.setInt(1, operadorId);
                stmtIns.setString(2, titulo);
                stmtIns.setString(3, descripcion);
                stmtIns.setString(4, categoria);
                stmtIns.setString(5, comuna);
                stmtIns.setInt(6, precio);
                stmtIns.setInt(7, capacidadMaxima);
                stmtIns.setString(8, modalidadCobro);
                stmtIns.setString(9, diasTrabajo);
                stmtIns.setDate(10, fechaInicio);
                stmtIns.setDate(11, fechaFin);
                stmtIns.setTime(12, horaApertura);
                stmtIns.setTime(13, horaCierre);
                stmtIns.setString(14, imagenUrl);
                stmtIns.setString(15, imagenesJson);

                ResultSet rs = stmtIns.executeQuery();
                if (rs.next()) {
                    String respuesta = String.format(
                        "{\"mensaje\":\"Servicio publicado con éxito\",\"servicio\":%s}",
                        construirServicioJson(rs)
                    );
                    enviarJson(exchange, 201, respuesta);
                }
            }
        } catch (SQLException e) {
            enviarJson(exchange, 500, "{\"mensaje\":\"Error al guardar servicio: " + escaparJson(e.getMessage()) + "\"}");
        }
    }

    private String construirServicioJson(ResultSet rs) throws SQLException {
        int id = rs.getInt("id");
        int operadorId = rs.getInt("operador_id");
        String titulo = escaparJson(rs.getString("titulo"));
        String descripcion = escaparJson(rs.getString("descripcion"));
        String categoria = escaparJson(rs.getString("categoria"));
        String comuna = escaparJson(rs.getString("comuna"));
        int precio = rs.getInt("precio");
        int capacidadMaxima = rs.getInt("capacidad_maxima");
        boolean activo = rs.getBoolean("activo");
        String modalidadCobro = escaparJson(rs.getString("modalidad_cobro"));
        if (modalidadCobro.isEmpty()) {
            modalidadCobro = ("Cabaña".equalsIgnoreCase(categoria) || "Hotel".equalsIgnoreCase(categoria))
                ? "DIA"
                : "HORA";
        }
        String diasTrabajo = escaparJson(rs.getString("dias_trabajo"));
        Date fIni = rs.getDate("fecha_inicio");
        Date fFin = rs.getDate("fecha_fin");
        Time hAp = rs.getTime("hora_apertura");
        Time hCi = rs.getTime("hora_cierre");
        String imagenUrl = escaparJson(rs.getString("imagen_url"));
        String imagenesJson = rs.getString("imagenes_json");
        if (imagenesJson == null || imagenesJson.isBlank()) {
            imagenesJson = imagenUrl.isEmpty() ? "[]" : "[\"" + imagenUrl + "\"]";
        }

        return String.format(
            "{\"id\":%d,\"operadorId\":%d,\"titulo\":\"%s\",\"nombre\":\"%s\",\"descripcion\":\"%s\",\"categoria\":\"%s\",\"comuna\":\"%s\",\"precio\":%d,\"capacidadMaxima\":%d,\"activo\":%s,\"modalidadCobro\":\"%s\",\"diasTrabajo\":\"%s\",\"fechaInicio\":\"%s\",\"fechaFin\":\"%s\",\"horaApertura\":\"%s\",\"horaCierre\":\"%s\",\"imagenUrl\":\"%s\",\"imagenes\":%s}",
            id,
            operadorId,
            titulo,
            titulo,
            descripcion,
            categoria,
            comuna,
            precio,
            capacidadMaxima,
            activo,
            modalidadCobro,
            diasTrabajo.isEmpty() ? "Lun,Mar,Mie,Jue,Vie,Sab,Dom" : diasTrabajo,
            fIni != null ? fIni.toString() : "",
            fFin != null ? fFin.toString() : "",
            hAp != null ? hAp.toString().substring(0, 5) : "09:00",
            hCi != null ? hCi.toString().substring(0, 5) : "19:00",
            imagenUrl,
            imagenesJson
        );
    }

    private List<String> extraerArregloTexto(String json, String clave, int limite) {
        List<String> resultado = new ArrayList<>();
        Pattern pArreglo = Pattern.compile("\"" + clave + "\"\\s*:\\s*\\[(.*?)\\]", Pattern.DOTALL);
        Matcher mArreglo = pArreglo.matcher(json);
        if (!mArreglo.find()) return resultado;

        String contenido = mArreglo.group(1);
        Pattern pItem = Pattern.compile("\"([^\"]*)\"", Pattern.DOTALL);
        Matcher mItem = pItem.matcher(contenido);
        while (mItem.find() && resultado.size() < limite) {
            String val = mItem.group(1).trim();
            if (!val.isEmpty()) {
                resultado.add(val);
            }
        }
        return resultado;
    }

    private String listaAJson(List<String> items) {
        StringBuilder sb = new StringBuilder("[");
        for (int i = 0; i < items.size(); i++) {
            if (i > 0) sb.append(",");
            sb.append("\"").append(escaparJson(items.get(i))).append("\"");
        }
        sb.append("]");
        return sb.toString();
    }

    private String normalizarHora(String hora) {
        String h = hora.trim();
        if (h.length() == 5) return h + ":00";
        return h;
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