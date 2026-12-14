import { useCallback, useEffect, useState } from "react";
import { CHANGED, discard, sendAll, waiting } from "../../utils/outbox";
import { submitReport } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { label } from "../../constants";
import { t } from "../../i18n";

export function reportForm(photo, fields) {
  const form = new FormData();
  form.append("image", photo, "photo.jpg");
  Object.entries(fields).forEach(([name, value]) => value !== null && value !== undefined && form.append(name, value));
  return form;
}

const send = (item) => submitReport(reportForm(item.photo, item.fields));

// Sends waiting reports whenever there may be a signal again.
export function useOutboxSender() {
  const { user, refreshUser } = useAuth();
  const toast = useToast();
  const id = user?.id;

  useEffect(() => {
    if (!id) return;
    const attempt = async () => {
      if (!navigator.onLine) return;
      const sent = await sendAll(id, send).catch(() => 0);
      if (sent) {
        toast(t("Saved reports sent: {n}", { n: sent }), "success");
        refreshUser().catch(() => {});
      }
    };
    attempt();
    const timer = setInterval(attempt, 60_000);
    window.addEventListener("online", attempt);
    document.addEventListener("visibilitychange", attempt);
    return () => {
      clearInterval(timer);
      window.removeEventListener("online", attempt);
      document.removeEventListener("visibilitychange", attempt);
    };
  }, [id, toast, refreshUser]);
}

export default function Outbox({ className = "" }) {
  const { user, refreshUser } = useAuth();
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [busy, setBusy] = useState(false);
  const id = user?.id;

  const load = useCallback(() => {
    if (id) waiting(id).then(setItems).catch(() => {});
  }, [id]);

  useEffect(() => {
    load();
    window.addEventListener(CHANGED, load);
    return () => window.removeEventListener(CHANGED, load);
  }, [load]);

  if (!items.length) return null;

  const now = async () => {
    setBusy(true);
    const sent = await sendAll(id, send).catch(() => 0);
    setBusy(false);
    toast(sent ? t("Saved reports sent: {n}", { n: sent }) : t("Still no connection. They are safe on this phone."), sent ? "success" : "info");
    if (sent) refreshUser().catch(() => {});
  };

  const ready = items.filter((i) => !i.error);
  return (
    <div className={`card p-3 space-y-2 !border-yellow-600 ${className}`}>
      {ready.length > 0 && (
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-semibold text-gray-900">{t("Reports waiting to be sent: {n}", { n: ready.length })}</p>
          <button type="button" onClick={now} disabled={busy} className="border-2 border-ink rounded-md px-3 py-1.5 font-display uppercase font-bold bg-signal shrink-0">
            {busy ? t("Sending") : t("Send now")}
          </button>
        </div>
      )}
      {items.filter((i) => i.error).map((item) => (
        <div key={item.id} className="flex items-center justify-between gap-3 text-sm">
          <p className="text-red-700">
            {label(item.fields.category)}: {t(String(item.error))}
          </p>
          <button type="button" onClick={() => discard(item.id)} className="underline shrink-0">
            {t("Discard")}
          </button>
        </div>
      ))}
    </div>
  );
}
