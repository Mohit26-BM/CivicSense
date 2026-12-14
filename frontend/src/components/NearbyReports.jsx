import { useEffect, useState } from "react";
import { confirmReport, getNearby } from "../services/api";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { errorMessage, label } from "../constants";
import { t } from "../i18n";

// Reports of the same kind already filed where the user is standing.
export default function NearbyReports({ location, category }) {
  const [reports, setReports] = useState([]);
  const [busy, setBusy] = useState(null);
  const toast = useToast();
  const { refreshUser } = useAuth();

  // GPS jitters constantly; only look again after moving about 10 m.
  const lat = location?.lat.toFixed(4);
  const lng = location?.lng.toFixed(4);

  useEffect(() => {
    setReports([]);
    if (!lat || !category) return;
    getNearby({ latitude: lat, longitude: lng, category })
      .then((res) => setReports(res.data.filter((r) => !r.yours)))
      .catch(() => {});
  }, [lat, lng, category]);

  if (!reports.length) return null;

  const confirm = async (id) => {
    setBusy(id);
    try {
      const { data } = await confirmReport(id, { latitude: location.lat, longitude: location.lng });
      setReports((list) =>
        list.map((r) => (r.id === id ? { ...r, confirmed_by_you: true, confirmations: data.confirmations } : r))
      );
      toast(t("Thanks for confirming: +2 points"), "success");
      refreshUser().catch(() => {});
    } catch (err) {
      toast(errorMessage(err, "Could not confirm"), "error");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="rounded-xl border border-yellow-200 bg-yellow-50 p-3 space-y-3">
      <div>
        <p className="text-sm font-semibold text-yellow-800">{t("Already reported here?")}</p>
        <p className="text-xs text-yellow-700">
          {t("If it is one of these, confirm it instead of filing it again.")}
        </p>
      </div>
      {reports.map((r) => (
        <div key={r.id} className="card p-2 flex gap-3 items-center">
          <img src={r.image_url} alt={label(r.category)} className="w-14 h-14 rounded-lg object-cover shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-gray-800">{label(r.category)}</p>
            <p className="text-xs text-gray-500">
              {t("{d} m away · confirmed by {n}", { d: r.distance_m, n: r.confirmations })}
            </p>
          </div>
          <button
            type="button"
            onClick={() => confirm(r.id)}
            disabled={r.confirmed_by_you || busy === r.id}
            className="text-xs font-semibold px-3 py-2 rounded-lg bg-primary-600 text-white disabled:opacity-50 shrink-0"
          >
            {r.confirmed_by_you ? t("Confirmed") : t("I see it too")}
          </button>
        </div>
      ))}
    </div>
  );
}
