import { useId, useState } from "react";
import { passwordChecks, passwordStrength } from "../../utils/accounts";
import { t } from "../../i18n";

const NAMES = ["", "Weak", "Fair", "Good", "Strong"];
const BARS = ["", "bg-red-500", "bg-signal", "bg-primary-500", "bg-primary-600"];

// A password box with a show button and, when choosing one, a strength checker.
export default function PasswordField({ label, value, onChange, check = false, username = "", email = "", ...input }) {
  const id = useId();
  const [shown, setShown] = useState(false);
  const score = check ? passwordStrength(value, username, email) : 0;

  return (
    <div>
      <label htmlFor={id} className="block font-display uppercase tracking-wider text-sm font-bold mb-1">{label}</label>
      <div className="relative">
        <input id={id} className="input !pr-16" type={shown ? "text" : "password"} value={value} onChange={onChange} autoCapitalize="none" spellCheck="false" required {...input} />
        <button type="button" onClick={() => setShown(!shown)} aria-pressed={shown} className="absolute right-2 top-1/2 -translate-y-1/2 px-2 py-1 text-xs font-semibold text-primary-700">
          {shown ? t("Hide") : t("Show")}
        </button>
      </div>
      {check && value && (
        <div className="mt-2 space-y-1.5" aria-live="polite">
          <div className="flex items-center gap-2">
            <div className="flex gap-1 flex-1">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className={`h-1.5 flex-1 rounded-full ${i <= score ? BARS[score] : "bg-gray-200"}`} />
              ))}
            </div>
            <span className="text-xs font-semibold text-gray-700 w-12 text-right">{t(NAMES[score])}</span>
          </div>
          <ul className="text-xs space-y-0.5">
            {passwordChecks(value, username, email).map((c) => (
              <li key={c.label} className={c.pass ? "text-primary-700" : "text-gray-500"}>
                <span aria-hidden="true">{c.pass ? "✓" : "○"}</span> {t(c.label)}
                <span className="sr-only">{" "}{c.pass ? t("(done)") : t("(still needed)")}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
