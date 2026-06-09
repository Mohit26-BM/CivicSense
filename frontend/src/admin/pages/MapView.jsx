import { useEffect, useState } from "react";
import { MapContainer, TileLayer, CircleMarker, Popup } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import api from "../../services/api";

const CATEGORY_COLORS = {
  pothole:              "#ef4444",
  waste_dumping:        "#f97316",
  broken_infrastructure:"#8b5cf6",
  waterlogging:         "#3b82f6",
  road_infrastructure:  "#eab308",
  other:                "#6b7280",
};

const CATEGORIES = ["pothole", "waste_dumping", "broken_infrastructure", "waterlogging", "road_infrastructure", "other"];

export default function MapView() {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("");

  useEffect(() => {
    api.get("/admin/reports", { params: { limit: 500 } })
      .then((r) => setReports(r.data))
      .finally(() => setLoading(false));
  }, []);

  const visible = filter ? reports.filter((r) => r.category === filter) : reports;

  return (
    <div className="p-8 space-y-6 h-full flex flex-col">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Issue Map</h1>
          <p className="text-sm text-gray-500 mt-1">{visible.length} reports plotted</p>
        </div>
        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
        >
          <option value="">All Categories</option>
          {CATEGORIES.map((c) => <option key={c} value={c}>{c.replace(/_/g, " ")}</option>)}
        </select>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap gap-3">
        {CATEGORIES.map((c) => (
          <div key={c} className="flex items-center gap-1.5">
            <div className="w-3 h-3 rounded-full" style={{ background: CATEGORY_COLORS[c] }} />
            <span className="text-xs text-gray-500 capitalize">{c.replace(/_/g, " ")}</span>
          </div>
        ))}
      </div>

      {/* Map */}
      <div className="flex-1 min-h-0 rounded-xl overflow-hidden border border-gray-200 shadow-sm" style={{ height: "calc(100vh - 280px)" }}>
        {loading ? (
          <div className="h-full bg-gray-100 animate-pulse flex items-center justify-center">
            <p className="text-sm text-gray-400">Loading map...</p>
          </div>
        ) : (
          <MapContainer
            center={[20.5937, 78.9629]}
            zoom={5}
            style={{ height: "100%", width: "100%", zIndex: 0 }}
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            {visible.map((r) => (
              <CircleMarker
                key={r.id}
                center={[r.latitude, r.longitude]}
                radius={7}
                pathOptions={{
                  fillColor: CATEGORY_COLORS[r.category] ?? "#6b7280",
                  color: "#fff",
                  weight: 1.5,
                  fillOpacity: 0.85,
                }}
              >
                <Popup>
                  <div className="text-sm space-y-1 min-w-[160px]">
                    {r.image_url && (
                      <img src={r.image_url} alt="" className="w-full h-24 object-cover rounded mb-2" />
                    )}
                    <p className="font-semibold capitalize">{r.category.replace(/_/g, " ")}</p>
                    <p className="text-gray-500 text-xs">Confidence: {r.confidence ? `${(r.confidence * 100).toFixed(1)}%` : "—"}</p>
                    <p className="text-gray-500 text-xs">User: {r.username}</p>
                    <p className="text-gray-500 text-xs">City: {r.city ?? "—"}</p>
                    <span className={`inline-block text-xs px-2 py-0.5 rounded border font-medium mt-1 ${
                      r.status === "resolved" ? "bg-green-50 text-green-700 border-green-200" :
                      r.status === "acknowledged" ? "bg-blue-50 text-blue-700 border-blue-200" :
                      "bg-yellow-50 text-yellow-700 border-yellow-200"
                    }`}>{r.status}</span>
                  </div>
                </Popup>
              </CircleMarker>
            ))}
          </MapContainer>
        )}
      </div>
    </div>
  );
}
