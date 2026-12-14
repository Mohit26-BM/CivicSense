import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getMe, login as apiLogin, onSessionExpired } from "../services/api";

const AuthContext = createContext(null);

// Who was last signed in here, so the app can open without a signal and keep reports to send later.
const remembered = () => {
  try {
    return JSON.parse(localStorage.getItem("user"));
  } catch {
    return null;
  }
};

export function useAuth() {
  return useContext(AuthContext);
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(() => Boolean(localStorage.getItem("token")));
  const navigate = useNavigate();

  const logout = useCallback(() => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setUser(null);
    navigate("/login");
  }, [navigate]);

  // Any request answered with 401 means the sign-in is no longer valid.
  useEffect(() => onSessionExpired(logout), [logout]);

  const refreshUser = useCallback(async () => {
    const { data } = await getMe();
    setUser(data);
    localStorage.setItem("user", JSON.stringify(data));
    return data;
  }, []);

  useEffect(() => {
    if (!localStorage.getItem("token")) return;
    refreshUser()
      .catch((err) => {
        // no answer at all means no signal, not that the sign-in is bad
        if (!err.response && localStorage.getItem("token")) setUser(remembered());
      })
      .finally(() => setLoading(false));
  }, [refreshUser]);

  // An admin may have fixed something while the app was in the background.
  useEffect(() => {
    const check = () => {
      if (document.visibilityState === "visible" && localStorage.getItem("token")) {
        refreshUser().catch(() => {});
      }
    };
    document.addEventListener("visibilitychange", check);
    return () => document.removeEventListener("visibilitychange", check);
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
