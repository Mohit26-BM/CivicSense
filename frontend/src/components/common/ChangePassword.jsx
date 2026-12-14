import { useState } from "react";
import PasswordField from "./PasswordField";
import { changePassword } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { errorMessage } from "../../constants";
import { t } from "../../i18n";

const EMPTY = { current: "", next: "" };

export default function ChangePassword() {
  const { user } = useAuth();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { data } = await changePassword(form.current, form.next);
      localStorage.setItem("token", data.access_token); // the old one stopped working
      toast(t("Password changed. Other devices are signed out."), "success");
      setForm(EMPTY);
      setOpen(false);
    } catch (err) {
      toast(errorMessage(err, "Could not change the password"), "error");
    } finally {
      setSaving(false);
    }
  };

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="card w-full px-4 py-3 text-left text-sm font-semibold text-gray-800">
        {t("Change password")}
      </button>
    );
  }
  return (
    <form onSubmit={save} className="card p-4 space-y-3">
      <PasswordField label={t("Current password")} value={form.current} onChange={set("current")} autoComplete="current-password" />
      <PasswordField label={t("New password")} value={form.next} onChange={set("next")} autoComplete="new-password" check username={user?.username} email={user?.email} />
      <div className="flex gap-2">
        <button type="button" onClick={() => { setOpen(false); setForm(EMPTY); }} className="flex-1 border-2 border-ink rounded-md font-display font-bold uppercase">
          {t("Cancel")}
        </button>
        <button type="submit" disabled={saving} className="btn-primary !w-auto flex-1">
          {saving ? t("Saving") : t("Save")}
        </button>
      </div>
    </form>
  );
}
