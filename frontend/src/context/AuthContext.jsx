import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api } from "@/lib/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null); // null = checking, false = signed out
  const [city, setCityState] = useState(() => localStorage.getItem("pp_city") || "");

  const refresh = useCallback(async () => {
    try {
      const { data } = await api.get("/auth/me");
      setUser(data);
      return data;
    } catch {
      localStorage.removeItem("pp_token");
      setUser(false);
      return false;
    }
  }, []);

  useEffect(() => {
    // Skip /me while returning from Google; AuthCallback establishes the session first.
    if (window.location.hash?.includes("session_id=")) {
      setUser(false);
      return;
    }
    refresh();
  }, [refresh]);

  const signIn = (token, u) => {
    localStorage.setItem("pp_token", token);
    setUser(u);
    if (u.city && !localStorage.getItem("pp_city")) setCity(u.city);
  };

  const signOut = async () => {
    try { await api.post("/auth/logout"); } catch { /* already signed out */ }
    localStorage.removeItem("pp_token");
    setUser(false);
  };

  const setCity = (c) => {
    localStorage.setItem("pp_city", c);
    setCityState(c);
  };

  return (
    <AuthContext.Provider value={{ user, setUser, refresh, signIn, signOut, city, setCity }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
