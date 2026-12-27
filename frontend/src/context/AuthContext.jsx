import { createContext, useState, useContext, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import authService from "../services/authService";
import api from "../services/api";
import { PAGOS } from "../config/funciones";
import { limpiarDatosGuardados, precargarCatalogos } from "../services/datosPublicos";

export const AuthContext = createContext();

// La sesión guardada se lee al crear el contexto: la web se pinta ya con la cuenta, sin pantalla de carga
function usuarioGuardado() {
  try {
    const storedUser = authService.getUser();
    return storedUser && authService.getToken() ? storedUser : null;
  } catch (error) {
    console.error("Error cargando usuario:", error);
    return null;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(usuarioGuardado);
  const loading = false;
  const navigate = useNavigate();

  // ================================
  // AL ABRIR LA WEB
  // ================================
  // Render (plan gratuito) apaga el servidor sin tráfico: se le da un toque al abrir la web
  // para que, cuando la persona llegue al login, ya esté despierto. Y, sin estorbar a la
  // primera pantalla, se traen los catálogos (dietas, rutinas, ejercicios) para que se vean al momento.
  useEffect(() => {
    api.get("/health").catch(() => {});
    const cuando = window.requestIdleCallback || ((fn) => setTimeout(fn, 1500));
    cuando(() => precargarCatalogos());
  }, []);

  // ================================
  // LOGIN
  // ================================
  const login = async (email, password) => {
    try {
      const data = await authService.login(email, password);

      if (data?.success) {
        setUser(data.usuario);
        navigate("/dashboard");
        return data;
      }

      return { success: false, code: data?.code, error: data?.error || "Credenciales inválidas" };
    } catch (error) {
      console.error("Error en login:", error);
      return { success: false, error: "Error de servidor" };
    }
  };

  // ================================
  // LOGOUT
  // ================================
  const logout = () => {
    authService.logout();
    limpiarDatosGuardados();
    setUser(null);
    navigate("/login");
  };

  // ================================
  // REFRESH USER (recargar desde localStorage)
  // ================================
  const refreshUser = async () => {
    try {
      const stored = authService.getUser();
      if (stored) {
        setUser(stored);
        return stored;
      }
    } catch (e) {
      console.error("Error refrescando usuario:", e);
    }
    return null;
  };

  // ================================
  // UPDATE USER (para MisDatosPersonales.jsx)
  // ================================
  const updateUser = (newUser) => {
    setUser(newUser);
    localStorage.setItem("usuario", JSON.stringify(newUser));
  };

  // ================================
  // Roles
  // ================================
  const isAdmin = () => user?.rol === "admin";
  const isTrainer = () => user?.rol === "entrenador";
  const isUser = () => user?.rol === "cliente" || (!user?.rol && user);

  const hasRole = (role) => user?.rol === role;

  // ================================
  // CONTEXTO
  // ================================
  const isPremium =
    user?.es_premium === true ||
    user?.es_premium === 1 ||
    user?.es_premium === "1";

  const value = {
    user,
    login,
    logout,
    refreshUser,
    updateUser,
    isAuthenticated: !!user,
    isPremium,
    // Acceso a todo el contenido: sin pagos activos basta con tener cuenta
    accesoCompleto: PAGOS ? isPremium : !!user,
    // Ver el contenido (técnica y videos de ejercicios, posts, suplementos): sin pagos activos,
    // todo el mundo, también sin cuenta. Lo que guarda cosas (copiar, favoritos) sigue pidiendo cuenta.
    verTodo: PAGOS ? isPremium : true,
    isAdmin,
    isTrainer,
    isUser,
    hasRole,
    loading,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// Hook personalizado
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth debe usarse dentro de AuthProvider");
  }
  return context;
}
