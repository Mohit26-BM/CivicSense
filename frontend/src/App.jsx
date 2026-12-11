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
import AdminLayout from "./admin/AdminLayout";
import Overview from "./admin/pages/Overview";
import Reports from "./admin/pages/Reports";
import Analytics from "./admin/pages/Analytics";
import MapView from "./admin/pages/MapView";

// The 3D library is large, so the AR screens load only when opened.
const SortGame = lazy(() => import("./pages/SortGame"));
const NearbyAR = lazy(() => import("./pages/NearbyAR"));
import AfterPhoto from "./pages/AfterPhoto";

// The server enforces this too; this only keeps others off the screens.
function AdminOnly({ children }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" />;
  return user.is_admin ? children : <Navigate to="/" />;
}

function AppRoutes() {
  const { user, loading } = useAuth();
  const { pathname } = useLocation();
  const fullScreen = pathname.startsWith("/ar/") || pathname.startsWith("/after/");

  if (loading) return <Loading text="Signing you in" className="min-h-screen bg-paper" />;

  return (
    <Routes>
      {/* Admin — full-width, no mobile shell */}
      <Route path="/admin" element={<AdminOnly><AdminLayout /></AdminOnly>}>
        <Route index element={<Overview />} />
        <Route path="reports" element={<Reports />} />
        <Route path="analytics" element={<Analytics />} />
        <Route path="map" element={<MapView />} />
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
              <Route path="/learn" element={user ? <Learn /> : <Navigate to="/login" />} />
              <Route path="/ar/sort" element={user ? <Suspense fallback={<Loading text="Setting up the game" />}><SortGame /></Suspense> : <Navigate to="/login" />} />
              <Route path="/ar/nearby" element={user ? <Suspense fallback={<Loading text="Opening the view" />}><NearbyAR /></Suspense> : <Navigate to="/login" />} />
              <Route path="/after/:id" element={<AdminOnly><AfterPhoto /></AdminOnly>} />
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
