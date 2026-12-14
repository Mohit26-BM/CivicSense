import axios from "axios";
import { getLang } from "../i18n";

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

export const changePassword = (current_password, new_password) =>
  api.post("/auth/password", { current_password, new_password });

// --- Reports ---
export const submitReport = (formData) =>
  api.post("/reports/", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });

export const getReports = (params = {}) =>
  api.get("/reports/", { params });

export const getMyReports = () =>
  api.get("/reports/my");

export const getNearby = (params) => api.get("/reports/nearby", { params });

export const confirmReport = (id, position) => api.post(`/reports/${id}/confirm`, position);

export const markResolutionsSeen = () => api.post("/reports/my/seen");

export const resolveReport = (id, formData) =>
  api.post(`/admin/reports/${id}/resolve`, formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });

// --- Bins and recycling points ---
export const getBins = (params) => api.get("/places/bins", { params });
export const addBin = (data) => api.post("/places/bins", data);
export const voteBin = (key, data) => api.post(`/places/bins/${key}/vote`, data);

// --- Learning ---
const inLanguage = () => ({ params: { lang: getLang() } });

export const getProgress = () => api.get("/learn/progress", inLanguage());

export const getLesson = (id) => api.get(`/learn/lessons/${id}`, inLanguage());

export const submitQuiz = (id, answers) => api.post(`/learn/lessons/${id}/quiz`, { answers }, inLanguage());

export const getReport = (id) => api.get(`/reports/${id}`);

// --- Classification (preview before submit) ---
export const classifyImage = (formData) =>
  api.post("/classify/", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });

// --- Leaderboard ---
export const getLeaderboard = (params = {}) =>
  api.get("/leaderboard/", { params });

export default api;
