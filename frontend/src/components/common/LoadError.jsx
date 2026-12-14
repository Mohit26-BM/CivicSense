import { errorMessage } from "../../constants";
import { t } from "../../i18n";

// Shown in place of content that could not be loaded.
export default function LoadError({ error, onRetry, className = "m-4" }) {
  const offline = !error?.response || error.response.status >= 500;
  return (
    <div role="alert" className={`card p-5 text-center space-y-3 ${className}`}>
      <p className="font-display uppercase tracking-wider text-lg font-bold">{t("Road blocked")}</p>
      <p className="text-sm text-gray-600">
        {offline
          ? t("Could not reach the server. Check your connection.")
          : errorMessage(error, "Could not load this.")}
      </p>
      {onRetry && (
        <button type="button" onClick={onRetry} className="btn-primary !w-auto px-6">
          {t("Try again")}
        </button>
      )}
    </div>
  );
}
