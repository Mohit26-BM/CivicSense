import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getMe, login as apiLogin, onSessionExpired } from "../services/api";

const AuthContext = createContext(null);

export function useAuth() {
  return useContext(AuthContext);
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(() => Boolean(localStorage.getItem("token")));
  const navigate = useNavigate();

  const logout = useCallback(() => {
    localStorage.removeItem("token");
    setUser(null);
    navigate("/login");
  }, [navigate]);

  // Any request answered with 401 means the sign-in is no longer valid.
  useEffect(() => onSessionExpired(logout), [logout]);

  const refreshUser = useCallback(async () => {
    const { data } = await getMe();
    setUser(data);
    return data;
  }, []);

  useEffect(() => {
    if (!localStorage.getItem("token")) return;
    refreshUser().catch(() => {}).finally(() => setLoading(false));
  }, [refreshUser]);

  const login = async (email, password) => {
    const { data } = await apiLogin(email, password);
    localStorage.setItem("token", data.access_token);
    await refreshUser();
    navigate("/");
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}
