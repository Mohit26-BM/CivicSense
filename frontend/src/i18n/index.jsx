// English is written in the code; Hindi is looked up by the English sentence, and a
// sentence without a translation stays in English.
import { createContext, Fragment, useContext, useState } from "react";
import HI from "./hi.js";

const read = () => {
  try {
    return localStorage.getItem("lang") === "hi" ? "hi" : "en";
  } catch {
    return "en";
  }
};
let current = read();

export const getLang = () => current;

export function t(text, values = {}) {
  const found = (current === "hi" && HI[text]) || text;
  return String(found).replace(/\{(\w+)\}/g, (all, name) => (name in values ? values[name] : all));
}

const LanguageContext = createContext(null);
export const useLanguage = () => useContext(LanguageContext);

export function LanguageProvider({ children }) {
  const [lang, setLang] = useState(current);
  document.documentElement.lang = lang;

  const choose = (next) => {
    current = next;
    localStorage.setItem("lang", next);
    setLang(next);
  };

  // A new key draws the whole app again, so every sentence is looked up afresh.
  return (
    <LanguageContext.Provider value={{ lang, choose }}>
      <Fragment key={lang}>{children}</Fragment>
    </LanguageContext.Provider>
  );
}
