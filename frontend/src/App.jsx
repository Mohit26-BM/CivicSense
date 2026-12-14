import Loading from "./components/common/Loading";
import { lazy, Suspense } from "react";
import { Routes, Route, Navigate, useLocation } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import BottomNav from "./components/common/BottomNav";
import Home from "./pages/Home";
import Report from "./pages/Report";
import Leaderboard from "./pages/Leaderboard";
import Learn from "./pages/Learn";
import Lesson from "./pages/Lesson";
import Profile from "./pages/Profile";
import Login from "./pages/Login";
import { useOutboxSender } from "./components/common/Outbox";
import { t } from "./i18n";

// Loaded only when opened: the 3D library and the admin charts are large, and
// most people never need them.
const SortGame = lazy(() => import("./pages/SortGame"));
const NearbyAR = lazy(() => import("./pages/NearbyAR"));
const AfterPhoto = lazy(() => import("./pages/AfterPhoto"));
const Bins = lazy(() => import("./pages/Bins"));
const Crossing = lazy(() => import("./pages/Crossing"));
const AdminLayout = lazy(() => import("./admin/AdminLayout"));
const Overview = lazy(() => import("./admin/pages/Overview"));
const Reports = lazy(() => import("./admin/pages/Reports"));
const Analytics = lazy(() => import("./admin/pages/Analytics"));
const MapView = lazy(() => import("./admin/pages/MapView"));

const later = (screen, text) => <Suspense fallback={<Loading text={text} />}>{screen}</Suspense>;

// The server enforces this too; this only keeps others off the screens.
function AdminOnly({ children }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" />;
  return user.is_admin ? children : <Navigate to="/" />;
}

function AppRoutes() {
  const { user, loading } = useAuth();
  const { pathname } = useLocation();
  useOutboxSender();
  const fullScreen = pathname.startsWith("/ar/") || pathname.startsWith("/after/");

  if (loading) return <Loading text={t("Signing you in")} className="min-h-screen bg-paper" />;

  return (
    <Routes>
      {/* Admin — full-width, no mobile shell */}
      <Route path="/admin" element={<AdminOnly>{later(<AdminLayout />, t("Opening the dashboard"))}</AdminOnly>}>
        <Route index element={later(<Overview />, t("Loading"))} />
        <Route path="reports" element={later(<Reports />, t("Loading"))} />
        <Route path="analytics" element={later(<Analytics />, t("Loading"))} />
        <Route path="map" element={later(<MapView />, t("Loading"))} />
      </Route>

      {/* Mobile app */}
      <Route
        path="/*"
        element={
          <div className="max-w-md mx-auto min-h-screen bg-paper relative">
            <Routes>
              <Route path="/login" element={user ? <Navigate to="/" /> : <Login />} />
              <Route path="/" element={user ? <Home /> : <Navigate to="/login" />} />
              <Route path="/report" element={user ? <Report /> : <Navigate to="/login" />} />
              <Route path="/bins" element={user ? later(<Bins />, t("Opening the map")) : <Navigate to="/login" />} />
              <Route path="/learn" element={user ? <Learn /> : <Navigate to="/login" />} />
              <Route path="/ar/sort" element={user ? later(<SortGame />, t("Setting up the game")) : <Navigate to="/login" />} />
              <Route path="/ar/cross" element={user ? later(<Crossing />, t("Setting up the game")) : <Navigate to="/login" />} />
              <Route path="/ar/nearby" element={user ? later(<NearbyAR />, t("Opening the view")) : <Navigate to="/login" />} />
              <Route path="/after/:id" element={<AdminOnly>{later(<AfterPhoto />, t("Opening the camera"))}</AdminOnly>} />
              <Route path="/learn/:id" element={user ? <Lesson /> : <Navigate to="/login" />} />
              <Route path="/leaderboard" element={user ? <Leaderboard /> : <Navigate to="/login" />} />
              <Route path="/profile" element={user ? <Profile /> : <Navigate to="/login" />} />
            </Routes>
            {user && !fullScreen && <BottomNav />}
          </div>
        }
      />
    </Routes>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppRoutes />
    </AuthProvider>
  );
}
