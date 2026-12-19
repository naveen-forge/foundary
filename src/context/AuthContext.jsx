
import React, {
  createContext,
  useContext,
  useEffect,
  useState,
} from "react";
import api from "../utils/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  // Restore the logged-in user using the JWT token
  useEffect(() => {
    const token = localStorage.getItem("token");

    if (!token) {
      setReady(true);
      return;
    }

    api
      .get("/api/auth/me")
      .then((response) => {
        setUser(response.data);
      })
      .catch(() => {
        localStorage.removeItem("token");
        setUser(null);
      })
      .finally(() => {
        setReady(true);
      });
  }, []);

  // Register a new user through Spring Boot
  async function signup({ name, email, password, phone }) {
    try {
      const response = await api.post("/api/auth/signup", {
        name: name.trim(),
        email: email.trim(),
        password,
        phone: phone?.trim() || "",
      });

      const { token, user } = response.data;

      localStorage.setItem("token", token);
      setUser(user);

      return { ok: true };
    } catch (error) {
      return {
        ok: false,
        error:
          error.response?.data?.message ||
          error.response?.data?.error ||
          "Signup failed. Please try again.",
      };
    }
  }

  // Login through Spring Boot
  async function login({ email, password }) {
    try {
      const response = await api.post("/api/auth/login", {
        email: email.trim(),
        password,
      });

      const { token, user } = response.data;

      localStorage.setItem("token", token);
      setUser(user);

      return { ok: true };
    } catch (error) {
      return {
        ok: false,
        error:
          error.response?.data?.message ||
          error.response?.data?.error ||
          "Email or password is incorrect.",
      };
    }
  }

  // Logout locally
  function logout() {
    localStorage.removeItem("token");
    setUser(null);
  }

  // Profile update needs a backend endpoint
  async function updateProfile(updates) {
    return {
      ok: false,
      error: "Profile update API is not configured yet.",
    };
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        ready,
        signup,
        login,
        logout,
        updateProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);

  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider");
  }

  return ctx;
}
