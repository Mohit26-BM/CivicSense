import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { MapContainer, TileLayer, CircleMarker, Popup } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import PageHeader from "../components/common/PageHeader";
import LoadError from "../components/common/LoadError";
import Loading from "../components/common/Loading";
import { useGeolocation } from "../hooks/useGeolocation";
import { getBins } from "../services/api";

const COLOURS = { "Litter bin": "#12875a", "Waste container": "#f97316", "Recycling point": "#3b82f6" };
const RADII = [500, 1000, 3000];
const away = (m) => (m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${m} m`);
const directions = (b) => `https://www.openstreetmap.org/?mlat=${b.latitude}&mlon=${b.longitude}#map=19/${b.latitude}/${b.longitude}`;

export default function Bins() {
  const { location, error: locationError } = useGeolocation();
  // the first position is enough; following every GPS wobble would keep asking the map service
  const [here, setHere] = useState(null);
  const [radius, setRadius] = useState(1000);
  const [result, setResult] = useState({ bins: null, error: null });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (location && !here) setHere(location);
  }, [location, here]);

  useEffect(() => {
    if (!here) return;
    let current = true;
    setResult({ bins: null, error: null });
    getBins({ latitude: here.lat, longitude: here.lng, radius }).then(
      ({ data }) => current && setResult({ bins: data, error: null }),
      (error) => current && setResult({ bins: null, error })
    );
    return () => {
      current = false;
    };
  }, [here, radius, attempt]);

  const { bins, error } = result;

  return (
    <div className="pb-24">
      <PageHeader title="Bins" subtitle={bins ? `${bins.length} within ${away(radius)}` : "Bins and recycling points near you"}>
        <Link to="/" className="block bg-white text-ink border-2 border-ink rounded-md px-3 py-2 font-display font-bold uppercase tracking-wider shadow-sign-sm">
          Back
        </Link>
      </PageHeader>

      <div className="p-2 space-y-2">
        <div className="flex gap-2" role="group" aria-label="Search distance">
          {RADII.map((r) => (
            <button
              key={r}
              onClick={() => setRadius(r)}
              aria-pressed={radius === r}
              className={`flex-1 border-2 border-ink rounded-md py-1.5 font-display font-bold uppercase ${radius === r ? "bg-signal" : "bg-white"}`}
            >
              {away(r)}
            </button>
          ))}
        </div>

        {!here ? (
          locationError ? (
            <p className="card px-4 py-3 text-sm text-gray-700">Allow location access to find bins near you.</p>
          ) : (
            <Loading text="Finding where you are" />
          )
        ) : error ? (
          error.response?.status === 502 ? (
            <div role="alert" className="card p-5 text-center space-y-3">
              <p className="text-sm text-gray-600">The free map service is busy and did not answer.</p>
              <button type="button" onClick={() => setAttempt((n) => n + 1)} className="btn-primary !w-auto px-6">
                Try again
              </button>
            </div>
          ) : (
            <LoadError error={error} what="bins" onRetry={() => setAttempt((n) => n + 1)} />
          )
        ) : !bins ? (
          <Loading text="Looking for bins. This can take up to a minute." />
        ) : (
          <>
            <div className="h-72 rounded-lg border-2 border-ink overflow-hidden">
              <MapContainer center={[here.lat, here.lng]} zoom={15} className="h-full w-full" style={{ zIndex: 0 }}>
                <TileLayer
                  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />
                <CircleMarker center={[here.lat, here.lng]} radius={8} pathOptions={{ color: "#16181b", fillColor: "#ffc400", fillOpacity: 1 }}>
                  <Popup>You are here</Popup>
                </CircleMarker>
                {bins.map((b) => (
                  <CircleMarker key={b.id} center={[b.latitude, b.longitude]} radius={7} pathOptions={{ color: "#16181b", weight: 1.5, fillColor: COLOURS[b.kind], fillOpacity: 1 }}>
                    <Popup>
                      {b.kind}, {away(b.distance_m)}
                    </Popup>
                  </CircleMarker>
                ))}
              </MapContainer>
            </div>

            {bins.length === 0 ? (
              <div className="card px-4 py-3 text-sm text-gray-700">
                <p className="font-semibold">No bins are mapped here yet.</p>
                <p className="mt-1">
                  This does not mean there are none. The list comes from{" "}
                  <a href="https://www.openstreetmap.org" target="_blank" rel="noreferrer" className="underline">OpenStreetMap</a>, where anyone can add a missing bin.
                </p>
              </div>
            ) : (
              <ul className="space-y-2">
                {bins.slice(0, 20).map((b) => (
                  <li key={b.id} className="card px-4 py-2.5 flex items-center gap-3">
                    <span className="w-3 h-3 rounded-full border border-ink shrink-0" style={{ background: COLOURS[b.kind] }} />
                    <div className="flex-1">
                      <p className="text-sm font-semibold text-gray-900">{b.kind}</p>
                      {b.takes.length > 0 && <p className="text-xs text-gray-500">Takes {b.takes.join(", ")}</p>}
                    </div>
                    <a href={directions(b)} target="_blank" rel="noreferrer" className="text-sm font-semibold text-primary-700">
                      {away(b.distance_m)} →
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </div>
  );
}
