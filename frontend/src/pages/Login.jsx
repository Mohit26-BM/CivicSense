import { Spinner } from "../components/common/Loading";
import { useState } from "react";
import { useAuth } from "../context/AuthContext";
import { register as apiRegister } from "../services/api";
import { useToast } from "../context/ToastContext";
import { errorMessage } from "../constants";
import PasswordField from "../components/common/PasswordField";
import { passwordStrength, suggestUsername } from "../utils/accounts";
import { t } from "../i18n";
import LanguageToggle from "../components/common/LanguageToggle";

export default function Login() {
  const { login } = useAuth();
  const toast = useToast();
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({ email: "", password: "", username: "", city: "" });
  const [loading, setLoading] = useState(false);

  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (mode === "register" && passwordStrength(form.password, form.username, form.email) < 2) {
      toast(t("Choose a stronger password"), "error");
      return;
    }
    setLoading(true);
    try {
      if (mode === "login") {
        await login(form.email, form.password);
        toast(t("Welcome back!"), "success");
      } else {
        await apiRegister({ email: form.email, password: form.password, username: form.username, city: form.city });
        await login(form.email, form.password);
        toast(t("Account created successfully!"), "success");
      }
    } catch (err) {
      toast(errorMessage(err, "Something went wrong"), "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-paper">
      <div className="bg-ink text-white px-6 pt-12 pb-8">
        <LanguageToggle className="float-right" />
        <div className="flex items-center gap-3">
          <img src="/icons/logo.svg" alt="" className="w-10 h-10" />
          <p className="font-display uppercase tracking-[0.3em] text-sm text-white/70">Sudhaar</p>
        </div>
        <h1 className="mt-3 text-5xl font-extrabold leading-[0.95]">
          {t("Spot it.")}<br />{t("Report it.")}<br /><span className="text-signal">{t("See it fixed.")}</span>
        </h1>
        <div className="lane h-1.5 mt-6" aria-hidden="true" />
        <p className="mt-4 text-sm text-white/80">{t("Photograph a civic problem and earn points for your city.")}</p>
      </div>
      <div className="hazard h-3" aria-hidden="true" />

      {/* Form */}
      <div className="flex-1 px-6 py-8">
        <h2 className="section-title mb-5">
          {mode === "login" ? t("Sign in") : t("Create an account")}
        </h2>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === "register" && (
            <>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="username" className="font-display uppercase tracking-wider text-sm font-bold">{t("Name to show")} <span className="normal-case font-sans font-normal text-gray-500">{t("(optional)")}</span></label>
                  <button type="button" onClick={() => setForm({ ...form, username: suggestUsername() })} className="text-xs font-semibold text-primary-700">
                    {t("Suggest one")}
                  </button>
                </div>
                <input id="username" className="input" placeholder={t("e.g. Meera K")} value={form.username} onChange={set("username")} maxLength={30} autoComplete="nickname" />
                <p className="mt-1 text-xs text-gray-500">{t("Others see this on the leaderboard. Leave it empty and we will pick one.")}</p>
              </div>
              <div>
                <label className="block font-display uppercase tracking-wider text-sm font-bold mb-1">{t("City")}</label>
                <input className="input" placeholder={t("e.g. Delhi")} value={form.city} onChange={set("city")} />
              </div>
            </>
          )}
          <div>
            <label className="block font-display uppercase tracking-wider text-sm font-bold mb-1">{t("Email")}</label>
            <input className="input" type="email" placeholder="you@example.com" value={form.email} onChange={set("email")} required />
          </div>
          <PasswordField
            label={t("Password")}
            value={form.password}
            onChange={set("password")}
            check={mode === "register"}
            username={form.username}
            email={form.email}
            autoComplete={mode === "register" ? "new-password" : "current-password"}
          />

          <button type="submit" disabled={loading} className="btn-primary mt-2">
            {loading ? (
              <span className="inline-flex items-center gap-3">
                <Spinner /> {mode === "login" ? t("Signing in") : t("Creating account")}
              </span>
            ) : mode === "login" ? t("Sign In") : t("Create Account")}
          </button>
        </form>

        <div className="mt-6 text-center">
          <span className="text-sm text-gray-500">
            {mode === "login" ? t("Don't have an account?") : t("Already have an account?")}{" "}
          </span>
          <button
            type="button"
            onClick={() => setMode(mode === "login" ? "register" : "login")}
            className="text-sm text-primary-600 font-semibold"
          >
            {mode === "login" ? t("Register") : t("Sign In")}
          </button>
        </div>
      </div>
    </div>
  );
}
