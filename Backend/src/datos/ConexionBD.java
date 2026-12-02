package datos;

import java.net.URI;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;

public class ConexionBD {

    private static final String DEFAULT_URL = "jdbc:postgresql://localhost:5432/litoralgest";
    private static final String DEFAULT_USER = "postgres";
    private static final String DEFAULT_PASSWORD = "";

    public static Connection obtenerConexion() throws SQLException {
        try {
            Class.forName("org.postgresql.Driver");
        } catch (ClassNotFoundException e) {
            throw new SQLException("Driver JDBC de PostgreSQL no encontrado.", e);
        }

        String envUrl = getenvTrimmed("DB_URL");
        String envUser = getenvTrimmed("DB_USER");
        String envPass = getenvTrimmed("DB_PASSWORD");

        if (!envUrl.isEmpty()) {
            String jdbcUrl = normalizarJdbcUrl(envUrl);
            if (!envUser.isEmpty()) {
                return DriverManager.getConnection(jdbcUrl, envUser, envPass);
            }
            return DriverManager.getConnection(jdbcUrl);
        }

        String databaseUrl = getenvTrimmed("DATABASE_URL");
        if (!databaseUrl.isEmpty()) {
            return conectarDesdeDatabaseUrl(databaseUrl);
        }

        String fallbackUrl = !DEFAULT_URL.isEmpty() ? DEFAULT_URL : "";
        String fallbackUser = !DEFAULT_USER.isEmpty() ? DEFAULT_USER : "";
        String fallbackPass = !DEFAULT_PASSWORD.isEmpty() ? DEFAULT_PASSWORD : "";
        return DriverManager.getConnection(fallbackUrl, fallbackUser, fallbackPass);
    }

    private static Connection conectarDesdeDatabaseUrl(String rawUrl) throws SQLException {
        if (rawUrl.startsWith("jdbc:postgresql://")) {
            return DriverManager.getConnection(normalizarJdbcUrl(rawUrl));
        }

        try {
            String cleaned = rawUrl.replaceFirst("^postgres(ql)?://", "postgresql://");
            URI uri = URI.create(cleaned);
            String host = uri.getHost();
            int port = uri.getPort() > 0 ? uri.getPort() : 5432;
            String path = uri.getPath();
            String query = uri.getRawQuery();

            String jdbcUrl = "jdbc:postgresql://" + host + ":" + port + path;
            if (query != null && !query.isBlank()) {
                if (!query.contains("sslmode=")) {
                    jdbcUrl += "?" + query + "&sslmode=require";
                } else {
                    jdbcUrl += "?" + query;
                }
            } else {
                jdbcUrl += "?sslmode=require";
            }

            String userInfo = uri.getUserInfo();
            if (userInfo != null && !userInfo.isEmpty()) {
                String[] partes = userInfo.split(":", 2);
                String user = partes[0];
                String pass = partes.length > 1 ? partes[1] : "";
                return DriverManager.getConnection(jdbcUrl, user, pass);
            }

            return DriverManager.getConnection(jdbcUrl);
        } catch (Exception e) {
            throw new SQLException("No se pudo interpretar DATABASE_URL.", e);
        }
    }

    private static String normalizarJdbcUrl(String url) {
        String normalizada = url.startsWith("jdbc:") ? url : "jdbc:" + url;
        if (normalizada.contains(".neon.tech") && !normalizada.contains("sslmode=")) {
            normalizada += normalizada.contains("?") ? "&sslmode=require" : "?sslmode=require";
        }
        return normalizada;
    }

    private static String getenvTrimmed(String clave) {
        String val = System.getenv(clave);
        return val != null ? val.trim() : "";
    }
}