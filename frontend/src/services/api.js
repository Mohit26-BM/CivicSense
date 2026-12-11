import axios from "axios";

const api = axios.create({
  baseURL: "/api",
});

// Attach JWT token to every request if present
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Sign the user out when the server no longer accepts the token.
let sessionExpired = () => {};
export const onSessionExpired = (handler) => {
  sessionExpired = handler;
};
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const isLogin = error.config?.url === "/auth/login";
    if (error.response?.status === 401 && !isLogin) sessionExpired();
    return Promise.reject(error);
  }
);

// --- Auth ---
export const getMe = () => api.get("/auth/me");

export const login = (email, password) =>
  api.post("/auth/login", { email, password });

export const register = (data) =>
  api.post("/auth/register", data);

// --- Reports ---
export const submitReport = (formData) =>
  api.post("/reports/", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });

export const getReports = (params = {}) =>
  api.get("/reports/", { params });

export const getMyReports = () =>
  api.get("/reports/my");

// --- Classification (preview before submit) ---
export const classifyImage = (formData) =>
  api.post("/classify/", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });

// --- Leaderboard ---
export const getLeaderboard = (params = {}) =>
  api.get("/leaderboard/", { params });

export default api;
