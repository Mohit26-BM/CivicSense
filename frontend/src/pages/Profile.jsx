import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getMyReports, markResolutionsSeen } from "../services/api";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";

const STATUS_COLORS = {
  pending:   "bg-yellow-50 text-yellow-700 border-yellow-200",
  acknowledged: "bg-blue-50 text-blue-700 border-blue-200",
  resolved:  "bg-green-50 text-green-700 border-green-200",
};

export default function Profile() {
  const { user, logout, refreshUser } = useAuth();
  const toast = useToast();
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    refreshUser().catch(() => {});
    getMyReports()
      .then((res) => {
        setReports(res.data);
        // The fixes are on screen now, so clear the badge.
        if (res.data.some((r) => r.status === "resolved")) {
          markResolutionsSeen().then(refreshUser).catch(() => {});
        }
      })
      .catch(() => toast("Could not load your reports", "error"))
      .finally(() => setLoading(false));
  }, []);

  const totalPoints = user?.points ?? 0;

  return (
    <div className="pb-24">
      {/* Profile header */}
      <div className="bg-primary-600 px-4 pt-8 pb-6">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-full bg-white/20 flex items-center justify-center">
            <svg className="w-7 h-7 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
            </svg>
          </div>
          <div>
            <p className="text-white font-bold text-base">{user?.username}</p>
            <p className="text-primary-100 text-sm">{reports.length} reports submitted</p>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3">
          <div className="bg-white/10 rounded-xl px-4 py-3">
            <p className="text-primary-100 text-xs">Total Points</p>
            <p className="text-white text-2xl font-extrabold mt-0.5">{totalPoints}</p>
          </div>
          <div className="bg-white/10 rounded-xl px-4 py-3">
            <p className="text-primary-100 text-xs">Reports</p>
            <p className="text-white text-2xl font-extrabold mt-0.5">{reports.length}</p>
          </div>
        </div>
      </div>

      <div className="p-4 space-y-4">
        <h3 className="font-semibold text-sm text-gray-700">Your Reports</h3>

        {loading ? (
          <div className="space-y-3">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="card p-3 flex gap-3 animate-pulse">
                <div className="w-16 h-16 rounded-lg bg-gray-200" />
                <div className="flex-1 space-y-2 py-1">
                  <div className="h-3 bg-gray-200 rounded w-1/2" />
                  <div className="h-2 bg-gray-100 rounded w-3/4" />
                </div>
              </div>
            ))}
          </div>
        ) : reports.length === 0 ? (
          <div className="text-center py-12">
            <svg className="w-10 h-10 text-gray-300 mx-auto mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 13h6m-3-3v6m5 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            <p className="text-sm text-gray-400">No reports yet. Start by reporting an issue.</p>
          </div>
        ) : (
          <ul className="space-y-3">
            {reports.map((r) => (
              <li key={r.id} className="card p-3 flex gap-3">
                {r.image_url && (
                  <img src={r.image_url} alt={r.category} className="w-16 h-16 rounded-lg object-cover shrink-0" />
                )}
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-sm text-gray-900 capitalize">
                    {r.category.replace(/_/g, " ")}
                  </p>
                  <p className="text-xs text-gray-400 mt-0.5 truncate">{r.address ?? "No address"}</p>
                  <div className="flex items-center gap-2 mt-1.5">
                    <span className={`text-xs px-2 py-0.5 rounded border font-medium ${STATUS_COLORS[r.status] ?? "bg-gray-50 text-gray-600 border-gray-200"}`}>
                      {r.status}
                    </span>
                    {r.points_awarded > 0 && (
                      <span className="text-xs text-primary-600 font-semibold">+{r.points_awarded} pts</span>
                    )}
                    {r.confirmations > 0 && (
                      <span className="text-xs text-gray-500">seen by {r.confirmations} more</span>
                    )}
                  </div>
                  {r.resolved_image_url && (
                    <div className="mt-2">
                      <p className="text-xs font-semibold text-primary-700">Fixed</p>
                      <img src={r.resolved_image_url} alt="After the fix" className="mt-1 w-full h-32 rounded-lg object-cover" />
                      {r.resolution_note && <p className="text-xs text-gray-500 mt-1">{r.resolution_note}</p>}
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}

        {user?.is_admin && (
          <Link to="/admin" className="block text-center border border-primary-600 text-primary-700 py-3 rounded-lg text-sm font-semibold">
            Open admin dashboard
          </Link>
        )}

        <button
          onClick={() => { toast("Signed out", "info"); logout(); }}
          className="w-full border border-gray-200 text-gray-600 py-3 rounded-lg text-sm font-semibold hover:bg-gray-50 transition"
        >
          Sign Out
        </button>
      </div>
    </div>
  );
}
