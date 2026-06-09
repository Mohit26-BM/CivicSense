import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import { useGeolocation } from "../../hooks/useGeolocation";
import "leaflet/dist/leaflet.css";
import L from "leaflet";

// Fix default marker icons broken by Vite bundling
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
});

const CATEGORY_COLORS = {
  pothole: "#ef4444",
  garbage_dump: "#f97316",
  broken_infrastructure: "#8b5cf6",
  illegal_dumping: "#dc2626",
  waterlogging: "#3b82f6",
  other: "#6b7280",
};

function categoryIcon(category) {
  const color = CATEGORY_COLORS[category] ?? "#6b7280";
  return L.divIcon({
    html: `<div style="background:${color};width:14px;height:14px;border-radius:50%;border:2px solid white;box-shadow:0 1px 3px rgba(0,0,0,0.4)"></div>`,
    className: "",
    iconSize: [14, 14],
  });
}

function RecenterOnUser() {
  const { location } = useGeolocation();
  const map = useMap();
  if (location) map.setView([location.lat, location.lng], 14);
  return null;
}

export default function IssueMap({ reports }) {
  return (
    <MapContainer
      center={[20.5937, 78.9629]}
      zoom={5}
      className="h-full w-full"
      style={{ zIndex: 0 }}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <RecenterOnUser />
      {reports.map((r) => (
        <Marker key={r.id} position={[r.latitude, r.longitude]} icon={categoryIcon(r.category)}>
          <Popup>
            <img src={r.image_url} alt={r.category} className="w-40 h-28 object-cover rounded mb-2" />
            <p className="font-semibold capitalize">{r.category.replace("_", " ")}</p>
            {r.description && <p className="text-xs text-gray-500">{r.description}</p>}
            <p className="text-xs text-gray-400 mt-1">Status: {r.status}</p>
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  );
}
