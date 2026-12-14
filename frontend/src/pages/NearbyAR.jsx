import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { getNearby } from "../services/api";
import { useGeolocation } from "../hooks/useGeolocation";
import { useCameraStream } from "../hooks/useCameraStream";
import { bearingDegrees, cameraHeading, distanceMetres, smoothHeading, turnTo } from "../ar/geo";
import { useAuth } from "../context/AuthContext";
import { color, label, sizeText } from "../constants";
import { t } from "../i18n";

const RADIUS_M = 200;
const FIELD_OF_VIEW = 50; // roughly what a phone shows across, held upright

// Compass heading of the back camera, or null while unknown.
function useHeading(active) {
  const [heading, setHeading] = useState(null);
  useEffect(() => {
    if (!active) return;
    let current = null;
    const update = (event) => {
      if (event.alpha === null || event.alpha === undefined) return;
      current = smoothHeading(current, cameraHeading(event.alpha, event.beta, event.gamma));
      setHeading(current);
    };
    // "absolute" is measured from north; the plain event is not, on Android.
    window.addEventListener("deviceorientationabsolute", update);
    return () => window.removeEventListener("deviceorientationabsolute", update);
  }, [active]);
  return heading;
}

export default function NearbyAR() {
  const { user } = useAuth();
  const [started, setStarted] = useState(false);
  const [reports, setReports] = useState(null);
  const [failedToLoad, setFailedToLoad] = useState(false);
  const [selected, setSelected] = useState(null);
  const { location, error: locationError } = useGeolocation();
  const { videoRef, failed: cameraFailed } = useCameraStream(started);
  const heading = useHeading(started);

  // Ask again only after moving roughly 10 m.
  const lat = location?.lat.toFixed(4);
  const lng = location?.lng.toFixed(4);
  const latest = useRef(0);

  useEffect(() => {
    if (!started || !lat) return;
    const request = ++latest.current;
    getNearby({ latitude: lat, longitude: lng, radius: RADIUS_M })
      .then((res) => {
        if (request !== latest.current) return;
        setReports(res.data);
        setFailedToLoad(false);
      })
      .catch(() => setFailedToLoad(true));
  }, [started, lat, lng]);

  const placed = (reports ?? []).map((report) => ({
    ...report,
    metres: location ? distanceMetres(location.lat, location.lng, report.latitude, report.longitude) : report.distance_m,
    turn:
      location && heading !== null
        ? turnTo(bearingDegrees(location.lat, location.lng, report.latitude, report.longitude), heading)
        : null,
  }));
  const inView = placed.filter((r) => r.turn !== null && Math.abs(r.turn) <= FIELD_OF_VIEW / 2);
  const left = placed.filter((r) => r.turn !== null && r.turn < -FIELD_OF_VIEW / 2).length;
  const right = placed.filter((r) => r.turn !== null && r.turn > FIELD_OF_VIEW / 2).length;
  const detail = placed.find((r) => r.id === selected);

  if (!started) {
    return (
      <div className="min-h-screen bg-gray-50 p-6 space-y-4">
        <Link to="/" className="text-sm text-primary-700 font-medium">{t("Back to map")}</Link>
        <h2 className="text-lg font-bold text-gray-900">{t("Look around")}</h2>
        <p className="text-sm text-gray-700">
          {t("See reports within {n} m as labels over your camera. Stop walking before you look, and keep clear of traffic.", { n: RADIUS_M })}
        </p>
        <p className="text-xs text-gray-500">{t("Phone compasses and GPS are rough, so treat the direction as a guide.")}</p>
        <button type="button" className="btn-primary" onClick={() => setStarted(true)}>
          {t("I am standing still")}
        </button>
      </div>
    );
  }

  let status = null;
  if (locationError) status = t("Allow location to see what is near you.");
  else if (!location) status = t("Waiting for your location...");
  else if (failedToLoad) status = t("Could not load reports.");
  else if (reports === null) status = t("Looking for reports...");
  else if (!reports.length) status = t("No open reports within {n} m.", { n: RADIUS_M });
  else if (heading === null) status = t("No compass reading. Move the phone in a figure of eight.");

  return (
    <div className="fixed inset-0 bg-gray-900 overflow-hidden text-white">
      <video ref={videoRef} autoPlay playsInline muted className="absolute inset-0 w-full h-full object-cover" />

      <div className="relative flex justify-between items-center px-4 py-3 bg-black/60">
        <Link to="/" className="text-sm font-medium">{t("Back")}</Link>
        <p className="text-sm font-bold">
          {reports?.length ? t("{n} within {d}", { n: reports.length, d: `${RADIUS_M} m` }) : t("Look around")}
        </p>
        <span className="w-8" />
      </div>

      {cameraFailed && <p className="relative p-3 text-xs bg-yellow-700">{t("Camera unavailable.")}</p>}
      {status && <p role="status" className="relative m-4 rounded-lg bg-black/70 p-3 text-sm text-center">{status}</p>}

      {inView.map((report, i) => (
        <button
          key={report.id}
          type="button"
          onClick={() => setSelected(report.id)}
          className="absolute -translate-x-1/2 rounded-xl bg-black/75 px-3 py-2 text-left border-2 whitespace-nowrap"
          style={{
            left: `${50 + (report.turn / FIELD_OF_VIEW) * 100}%`,
            top: `${22 + i * 11}%`,
            borderColor: color(report.category),
          }}
        >
          <span className="block text-sm font-bold">{label(report.category)}</span>
          <span className="block text-xs text-gray-300">{Math.round(report.metres)} m</span>
        </button>
      ))}

      {(left > 0 || right > 0) && (
        <div className="absolute bottom-6 inset-x-4 flex justify-between text-sm font-semibold">
          <span className="rounded-lg bg-black/70 px-3 py-2" style={{ visibility: left ? "visible" : "hidden" }}>
            ← {left}
          </span>
          <span className="rounded-lg bg-black/70 px-3 py-2" style={{ visibility: right ? "visible" : "hidden" }}>
            {right} →
          </span>
        </div>
      )}

      {detail && (
        <div className="absolute inset-x-4 bottom-20 rounded-xl bg-white text-gray-900 p-3 flex gap-3">
          <img src={detail.image_url} alt={label(detail.category)} className="w-20 h-20 rounded-lg object-cover" />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-bold">{label(detail.category)}</p>
            {detail.description && <p className="text-xs text-gray-600 line-clamp-2">{detail.description}</p>}
            <p className="text-xs text-gray-500">
              {t("{d} m away · confirmed by {n}", { d: Math.round(detail.metres), n: detail.confirmations })} · {t(detail.status)}
            </p>
            {detail.length_cm && <p className="text-xs text-gray-600">{sizeText(detail)}</p>}
            {user?.is_admin && (
              <Link to={`/after/${detail.id}`} className="text-xs font-semibold underline">{t("Take the after photo")}</Link>
            )}
          </div>
          <button type="button" onClick={() => setSelected(null)} className="self-start text-xs text-gray-500">
            {t("Close")}
          </button>
        </div>
      )}
    </div>
  );
}
