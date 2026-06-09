import { Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import BottomNav from "./components/common/BottomNav";
import Home from "./pages/Home";
import Report from "./pages/Report";
import Leaderboard from "./pages/Leaderboard";
import Profile from "./pages/Profile";
import Login from "./pages/Login";
import AdminLayout from "./admin/AdminLayout";
import Overview from "./admin/pages/Overview";
import Reports from "./admin/pages/Reports";
import Analytics from "./admin/pages/Analytics";
import MapView from "./admin/pages/MapView";

function AppRoutes() {
  const { user } = useAuth();

  return (
    <Routes>
      {/* Admin — full-width, no mobile shell */}
      <Route path="/admin" element={<AdminLayout />}>
        <Route index element={<Overview />} />
        <Route path="reports" element={<Reports />} />
        <Route path="analytics" element={<Analytics />} />
        <Route path="map" element={<MapView />} />
      </Route>

      {/* Mobile app */}
      <Route
        path="/*"
        element={
          <div className="max-w-md mx-auto min-h-screen bg-gray-50 relative">
            <Routes>
              <Route path="/login" element={user ? <Navigate to="/" /> : <Login />} />
              <Route path="/" element={user ? <Home /> : <Navigate to="/login" />} />
              <Route path="/report" element={user ? <Report /> : <Navigate to="/login" />} />
              <Route path="/leaderboard" element={user ? <Leaderboard /> : <Navigate to="/login" />} />
              <Route path="/profile" element={user ? <Profile /> : <Navigate to="/login" />} />
            </Routes>
            {user && <BottomNav />}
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
