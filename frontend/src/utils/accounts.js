// The same rules the server applies (backend/app/core/accounts.py). The server has the
// final say: it knows a longer list of common passwords.
const COMMON = ["password", "passw0rd", "p@ssword", "qwerty", "qwertyuiop", "iloveyou", "welcome", "admin", "letmein", "india", "sudhaar", "cricket", "test"];

const bytes = (text) => new TextEncoder().encode(text).length;

export function passwordChecks(password, username = "", email = "") {
  const lowered = password.toLowerCase();
  const base = lowered.replace(/[^\p{L}]+$/u, "");
  const personal = [username.toLowerCase(), email.toLowerCase().split("@")[0]].some((p) => p.length >= 4 && lowered.includes(p));
  return [
    { label: "8 characters or more", pass: password.length >= 8 && bytes(password) <= 72 },
    { label: "Letters and numbers", pass: /\p{L}/u.test(password) && /\d/.test(password) },
    { label: "Not a common password", pass: password.length > 0 && new Set(password).size >= 4 && !COMMON.includes(base) && !/^(?:0?123456789?0?)+\D?$/.test(lowered) },
    { label: "Without your name or email", pass: password.length > 0 && !personal },
  ];
}

// 0 nothing typed, 1 weak (not accepted), 2 fair, 3 good, 4 strong
export function passwordStrength(password, username = "", email = "") {
  if (!password) return 0;
  if (passwordChecks(password, username, email).some((c) => !c.pass)) return 1;
  const kinds = [/\p{Ll}/u, /\p{Lu}/u, /\d/, /[^\p{L}\d]/u].filter((r) => r.test(password)).length;
  const points = (password.length >= 12 ? 1 : 0) + (password.length >= 16 ? 1 : 0) + (kinds >= 3 ? 1 : 0);
  return Math.min(2 + points, 4);
}

const FIRST = ["sunny", "bright", "swift", "green", "kind", "brave", "clever", "calm", "lively", "honest"];
const SECOND = ["peacock", "banyan", "koel", "lotus", "tiger", "neem", "parrot", "river", "mango", "sparrow"];
const pick = (list) => list[Math.floor(Math.random() * list.length)];

export const suggestUsername = () => `${pick(FIRST)}-${pick(SECOND)}-${10 + Math.floor(Math.random() * 990)}`;
