import { useLanguage } from "../../i18n";

export default function LanguageToggle({ className = "" }) {
  const { lang, choose } = useLanguage();
  return (
    <div role="group" aria-label="Language" className={`inline-flex border-2 border-ink rounded-md overflow-hidden text-sm font-bold bg-white text-ink ${className}`}>
      {[["en", "English"], ["hi", "हिन्दी"]].map(([code, name]) => (
        <button key={code} type="button" lang={code} onClick={() => choose(code)} aria-pressed={lang === code} className={`px-3 py-1.5 ${lang === code ? "bg-signal" : ""}`}>
          {name}
        </button>
      ))}
    </div>
  );
}
