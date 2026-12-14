import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import { useGeolocation } from "../../hooks/useGeolocation";
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { color, label, sizeText } from "../../constants";
import { t } from "../../i18n";

// Fix default marker icons broken by Vite bundling
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
});

function categoryIcon(category) {
  // A teardrop map pin in the category's colour.
  return L.divIcon({
    html: `<div style="width:22px;height:22px;background:${color(category)};border:2px solid #16181b;border-radius:50% 50% 50% 0;transform:rotate(-45deg);box-shadow:1px 2px 0 rgba(0,0,0,.35)"><div style="width:6px;height:6px;margin:6px;border-radius:50%;background:#fff"></div></div>`,
    className: "",
    iconSize: [22, 22],
    iconAnchor: [11, 26],
    popupAnchor: [0, -24],
  });
}

// Move to the user once; after that the map is theirs to move.
function RecenterOnUser() {
  const { location } = useGeolocation();
  const map = useMap();
  const centred = useRef(false);
  useEffect(() => {
    if (location && !centred.current) {
      map.setView([location.lat, location.lng], 14);
      centred.current = true;
    }
  }, [location, map]);
  return null;
}

export default function IssueMap({ reports }) {
  const { user } = useAuth();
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
            <p className="font-semibold capitalize">{label(r.category)}</p>
            {r.description && <p className="text-xs text-gray-500">{r.description}</p>}
            <p className="text-xs text-gray-400 mt-1">{t("Status: {s}", { s: t(r.status) })}</p>
            {r.confirmations > 0 && <p className="text-xs text-gray-400">{t("Confirmed by {n}", { n: r.confirmations })}</p>}
            {r.length_cm && <p className="text-xs text-gray-600">{sizeText(r)}</p>}
            {user?.is_admin && r.status !== "resolved" && (
              <Link to={`/after/${r.id}`} className="block mt-1 text-xs font-semibold">{t("Take the after photo")}</Link>
            )}
            {r.resolved_image_url && (
              <>
                <p className="text-xs font-semibold text-primary-700 mt-2">{t("After the fix")}</p>
                <img src={r.resolved_image_url} alt="After the fix" className="w-40 h-28 object-cover rounded" />
              </>
            )}
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  );
}
