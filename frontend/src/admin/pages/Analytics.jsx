import { useEffect, useState } from "react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  ScatterChart, Scatter, ReferenceLine,
} from "recharts";
import api from "../../services/api";

export default function Analytics() {
  const [reports, setReports] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.get("/admin/reports", { params: { limit: 500 } }),
      api.get("/admin/stats"),
    ]).then(([r, s]) => {
      setReports(r.data);
      setStats(s.data);
    }).finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="p-8 text-sm text-gray-400">Loading analytics...</div>;

  // Confidence histogram buckets
  const buckets = Array.from({ length: 10 }, (_, i) => ({
    range: `${i * 10}–${i * 10 + 10}%`,
    count: reports.filter((r) => r.confidence >= i / 10 && r.confidence < (i + 1) / 10).length,
  }));

  // Low confidence reports
  const lowConf = reports.filter((r) => r.confidence < 0.6);

  // City breakdown
  const cityMap = {};
  reports.forEach((r) => {
    const city = r.city ?? "Unknown";
    if (!cityMap[city]) cityMap[city] = {};
    cityMap[city][r.category] = (cityMap[city][r.category] ?? 0) + 1;
  });
  const cityData = Object.entries(cityMap)
    .map(([city, cats]) => ({ city, total: Object.values(cats).reduce((a, b) => a + b, 0) }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 10);

  return (
    <div className="p-8 space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Analytics</h1>
        <p className="text-sm text-gray-500 mt-1">ML performance and submission patterns</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Confidence distribution */}
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6">
          <p className="text-sm font-semibold text-gray-700 mb-1">Model Confidence Distribution</p>
          <p className="text-xs text-gray-400 mb-4">How confident the ML model is across all submissions</p>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={buckets} barSize={20}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
              <XAxis dataKey="range" tick={{ fontSize: 10 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
              <Tooltip />
              <ReferenceLine x="60–70%" stroke="#ef4444" strokeDasharray="4 2" label={{ value: "60% threshold", fontSize: 10, fill: "#ef4444" }} />
              <Bar dataKey="count" fill="#16a34a" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Reports by city */}
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6">
          <p className="text-sm font-semibold text-gray-700 mb-1">Top Cities by Reports</p>
          <p className="text-xs text-gray-400 mb-4">Cities with the most reported issues</p>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={cityData} layout="vertical" barSize={16}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
              <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
              <YAxis type="category" dataKey="city" tick={{ fontSize: 11 }} width={80} />
              <Tooltip />
              <Bar dataKey="total" fill="#6366f1" radius={[0, 3, 3, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Low confidence reports */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <p className="text-sm font-semibold text-gray-700">Low Confidence Reports</p>
            <p className="text-xs text-gray-400 mt-0.5">Reports where model confidence &lt; 60% — may need manual review</p>
          </div>
          <span className="text-xs bg-red-50 text-red-600 border border-red-200 px-2 py-1 rounded font-medium">
            {lowConf.length} flagged
          </span>
        </div>
        {lowConf.length === 0 ? (
          <p className="text-sm text-gray-400 text-center py-6">No low confidence reports</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100 text-left">
                  <th className="pb-2 text-xs font-semibold text-gray-500 uppercase tracking-wide">ID</th>
                  <th className="pb-2 text-xs font-semibold text-gray-500 uppercase tracking-wide">Category</th>
                  <th className="pb-2 text-xs font-semibold text-gray-500 uppercase tracking-wide">Confidence</th>
                  <th className="pb-2 text-xs font-semibold text-gray-500 uppercase tracking-wide">User</th>
                  <th className="pb-2 text-xs font-semibold text-gray-500 uppercase tracking-wide">City</th>
                  <th className="pb-2 text-xs font-semibold text-gray-500 uppercase tracking-wide">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {lowConf.map((r) => (
                  <tr key={r.id} className="hover:bg-gray-50">
                    <td className="py-2.5 text-gray-400 text-xs">#{r.id}</td>
                    <td className="py-2.5 capitalize text-gray-800">{r.category.replace(/_/g, " ")}</td>
                    <td className="py-2.5 text-red-500 font-semibold">{(r.confidence * 100).toFixed(1)}%</td>
                    <td className="py-2.5 text-gray-600">{r.username}</td>
                    <td className="py-2.5 text-gray-500">{r.city ?? "—"}</td>
                    <td className="py-2.5 text-gray-400 text-xs">{new Date(r.created_at).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
