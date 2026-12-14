import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { MapContainer, TileLayer, CircleMarker, Popup } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import PageHeader from "../components/common/PageHeader";
import LoadError from "../components/common/LoadError";
import Loading from "../components/common/Loading";
import { useGeolocation } from "../hooks/useGeolocation";
import { addBin, getBins, voteBin } from "../services/api";
import { useToast } from "../context/ToastContext";
import { errorMessage } from "../constants";
import { distanceMetres } from "../ar/geo";
import { t } from "../i18n";

const COLOURS = { "Litter bin": "#12875a", "Waste container": "#f97316", "Recycling point": "#3b82f6" };
const KINDS = [["waste_basket", "Litter bin"], ["waste_disposal", "Waste container"], ["recycling", "Recycling point"]];
const RADII = [500, 1000, 3000];
const AT_THE_BIN = 100; // metres; the server checks this too
const away = (m) => (m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${m} m`);
const directions = (b) => `https://www.openstreetmap.org/?mlat=${b.latitude}&mlon=${b.longitude}#map=19/${b.latitude}/${b.longitude}`;

export default function Bins() {
  const { location, error: locationError } = useGeolocation();
  // the first position is enough for the list; following every GPS wobble would keep asking the map service
  const [here, setHere] = useState(null);
  const [radius, setRadius] = useState(1000);
  const [result, setResult] = useState({ data: null, error: null });
  const [kind, setKind] = useState("waste_basket");
  const [adding, setAdding] = useState(false);
  const toast = useToast();

  useEffect(() => {
    if (location && !here) setHere(location);
  }, [location, here]);

  const load = useCallback(
    (quietly = false) => {
      if (!here) return;
      if (!quietly) setResult({ data: null, error: null });
      getBins({ latitude: here.lat, longitude: here.lng, radius }).then(
        ({ data }) => setResult({ data, error: null }),
        (error) => setResult({ data: null, error })
      );
    },
    [here, radius]
  );
  useEffect(() => load(), [load]);

  const { data, error } = result;
  const bins = data?.bins;
  // where you are now, not where you were when the list was made
  const spot = location && { latitude: location.lat, longitude: location.lng };
  const closeTo = (b) => location && distanceMetres(location.lat, location.lng, b.latitude, b.longitude) <= AT_THE_BIN;

  const act = async (action, done) => {
    try {
      await action();
      toast(t(done), "success");
      load(true);
    } catch (err) {
      toast(errorMessage(err, "That did not work. Try again."), "error");
    }
  };

  const vote = (bin, there) =>
    act(() => voteBin(bin.key, { ...spot, bin_latitude: bin.latitude, bin_longitude: bin.longitude, there }), "Thank you for checking");

  const add = async () => {
    setAdding(true);
    await act(() => addBin({ ...spot, kind }), "Bin added");
    setAdding(false);
  };

  return (
    <div className="pb-24">
      <PageHeader title={t("Bins")} subtitle={bins ? t("{n} within {d}", { n: bins.length, d: away(radius) }) : t("Bins and recycling points near you")}>
        <Link to="/" className="block bg-white text-ink border-2 border-ink rounded-md px-3 py-2 font-display font-bold uppercase tracking-wider shadow-sign-sm">
          {t("Back")}
        </Link>
      </PageHeader>

      <div className="p-2 space-y-2">
        <div className="flex gap-2" role="group" aria-label={t("Search distance")}>
          {RADII.map((r) => (
            <button key={r} onClick={() => setRadius(r)} aria-pressed={radius === r} className={`flex-1 border-2 border-ink rounded-md py-1.5 font-display font-bold uppercase ${radius === r ? "bg-signal" : "bg-white"}`}>
              {away(r)}
            </button>
          ))}
        </div>

        {!here ? (
          locationError ? (
            <p className="card px-4 py-3 text-sm text-gray-700">{t("Allow location access to find bins near you.")}</p>
          ) : (
            <Loading text={t("Finding where you are")} />
          )
        ) : error ? (
          <LoadError error={error} what="bins" onRetry={() => load()} />
        ) : !data ? (
          <Loading text={t("Looking for bins. This can take up to a minute.")} />
        ) : (
          <>
            {!data.map_ok && (
              <div role="alert" className="card px-4 py-3 text-sm text-gray-700 flex items-center justify-between gap-3">
                <p>{t("The free map service is busy. Only bins added by Sudhaar users are shown.")}</p>
                <button type="button" onClick={() => load()} className="underline font-semibold shrink-0">{t("Try again")}</button>
              </div>
            )}
            <div className="h-64 rounded-lg border-2 border-ink overflow-hidden">
              <MapContainer center={[here.lat, here.lng]} zoom={15} className="h-full w-full" style={{ zIndex: 0 }}>
                <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                <CircleMarker center={[here.lat, here.lng]} radius={8} pathOptions={{ color: "#16181b", fillColor: "#ffc400", fillOpacity: 1 }}>
                  <Popup>{t("You are here")}</Popup>
                </CircleMarker>
                {bins.map((b) => (
                  <CircleMarker key={b.key} center={[b.latitude, b.longitude]} radius={7} pathOptions={{ color: "#16181b", weight: 1.5, fillColor: COLOURS[b.kind], fillOpacity: 1 }}>
                    <Popup>{t(b.kind)}, {away(b.distance_m)}</Popup>
                  </CircleMarker>
                ))}
              </MapContainer>
            </div>

            {bins.length === 0 && (
              <div className="card px-4 py-3 text-sm text-gray-700">
                <p className="font-semibold">{t("No bins are listed here yet.")}</p>
                <p className="mt-1">{t("This does not mean there are none. If you are standing at one, add it below.")}</p>
              </div>
            )}

            <ul className="space-y-2">
              {bins.slice(0, 20).map((b) => (
                <li key={b.key} className="card px-4 py-2.5 space-y-2">
                  <div className="flex items-center gap-3">
                    <span className="w-3 h-3 rounded-full border border-ink shrink-0" style={{ background: COLOURS[b.kind] }} />
                    <div className="flex-1">
                      <p className="text-sm font-semibold text-gray-900">{t(b.kind)}</p>
                      <p className="text-xs text-gray-500">
                        {b.source === "user" ? t("Added by a Sudhaar user") : t("From OpenStreetMap")}
                        {b.yes > 0 && ` · ${t("{n} say it is here", { n: b.yes })}`}
                        {b.no > 0 && ` · ${t("{n} say it is gone", { n: b.no })}`}
                      </p>
                      {b.takes.length > 0 && <p className="text-xs text-gray-500">{t("Takes {things}", { things: b.takes.join(", ") })}</p>}
                    </div>
                    <a href={directions(b)} target="_blank" rel="noreferrer" className="text-sm font-semibold text-primary-700 shrink-0">{away(b.distance_m)} →</a>
                  </div>
                  {closeTo(b) && (
                    <div className="flex gap-2">
                      <button type="button" onClick={() => vote(b, true)} aria-pressed={b.your_vote === true} className={`flex-1 border-2 border-ink rounded-md py-1.5 text-sm font-bold ${b.your_vote === true ? "bg-signal" : "bg-white"}`}>
                        {t("It is here")}
                      </button>
                      <button type="button" onClick={() => vote(b, false)} aria-pressed={b.your_vote === false} className={`flex-1 border-2 border-ink rounded-md py-1.5 text-sm font-bold ${b.your_vote === false ? "bg-signal" : "bg-white"}`}>
                        {b.yours ? t("Remove my bin") : t("It is gone")}
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>

            <div className="card p-4 space-y-2">
              <p className="font-display uppercase tracking-wider text-sm font-bold">{t("Standing at a bin that is missing?")}</p>
              <select className="input" value={kind} onChange={(e) => setKind(e.target.value)} aria-label={t("Kind of bin")}>
                {KINDS.map(([key, name]) => <option key={key} value={key}>{t(name)}</option>)}
              </select>
              <button type="button" onClick={add} disabled={!spot || adding} className="btn-primary">
                {adding ? t("Adding") : t("Add a bin here")}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
