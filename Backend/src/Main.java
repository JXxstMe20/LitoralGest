import com.sun.net.httpserver.HttpServer;
import rutas.AdminHandler;
import rutas.AuthHandler;
import rutas.PerfilHandler;
import rutas.ReservaHandler;
import rutas.ServicioHandler;
import java.net.InetSocketAddress;

public class Main {
    public static void main(String[] args) throws Exception {
        int puerto = obtenerPuerto();
        HttpServer server = HttpServer.create(new InetSocketAddress(puerto), 0);

        AuthHandler authHandler = new AuthHandler();
        server.createContext("/api/login", authHandler);
        server.createContext("/api/registro", authHandler);
        server.createContext("/api/usuario/tema", authHandler);

        AdminHandler adminHandler = new AdminHandler();
        server.createContext("/api/admin/operadores", adminHandler);
        server.createContext("/api/admin/operadores/estado", adminHandler);

        ServicioHandler servicioHandler = new ServicioHandler();
        server.createContext("/api/servicios", servicioHandler);

        ReservaHandler reservaHandler = new ReservaHandler();
        server.createContext("/api/reservas", reservaHandler);
        server.createContext("/api/reservas/ocupadas", reservaHandler);
        server.createContext("/api/reservas/operador", reservaHandler);

        PerfilHandler perfilHandler = new PerfilHandler();
        server.createContext("/api/perfil", perfilHandler);
        server.createContext("/api/perfil/solicitar-arriendo", perfilHandler);

        server.setExecutor(null);
        server.start();
        System.out.println("Servidor LitoralGest corriendo en puerto " + puerto);
    }

    private static int obtenerPuerto() {
        String envPort = System.getenv("PORT");
        if (envPort != null && !envPort.isBlank()) {
            try {
                int parsed = Integer.parseInt(envPort.trim());
                if (parsed > 0) return parsed;
            } catch (NumberFormatException ignored) {
            }
        }
        return 8080;
    }
}