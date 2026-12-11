import { useState } from "react";
import { useAuth } from "../context/AuthContext";
import { register as apiRegister } from "../services/api";
import { useToast } from "../context/ToastContext";
import { errorMessage } from "../constants";

function PasswordStrength({ password }) {
  if (!password) return null;

  const checks = [
    { label: "8+ characters", pass: password.length >= 8 },
    { label: "Uppercase letter", pass: /[A-Z]/.test(password) },
    { label: "Number", pass: /\d/.test(password) },
  ];
  const score = checks.filter((c) => c.pass).length;
  const bar = ["bg-red-400", "bg-yellow-400", "bg-primary-500"];
  const label = ["Weak", "Fair", "Strong"];

  return (
    <div className="mt-2 space-y-1.5">
      <div className="flex gap-1">
        {[0, 1, 2].map((i) => (
          <div key={i} className={`h-1 flex-1 rounded-full transition-colors ${i < score ? bar[score - 1] : "bg-gray-200"}`} />
        ))}
      </div>
      <div className="flex items-center justify-between">
        <p className="text-xs text-gray-400">{checks.filter((c) => !c.pass).map((c) => c.label).join(", ") || "All checks passed"}</p>
        {score > 0 && <p className={`text-xs font-medium ${["text-red-500", "text-yellow-500", "text-primary-600"][score - 1]}`}>{label[score - 1]}</p>}
      </div>
    </div>
  );
}

export default function Login() {
  const { login } = useAuth();
  const toast = useToast();
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({ email: "", password: "", username: "", city: "" });
  const [loading, setLoading] = useState(false);

  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (mode === "login") {
        await login(form.email, form.password);
        toast("Welcome back!", "success");
      } else {
        await apiRegister({ email: form.email, password: form.password, username: form.username, city: form.city });
        await login(form.email, form.password);
        toast("Account created successfully!", "success");
      }
    } catch (err) {
      toast(errorMessage(err, "Something went wrong"), "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-white">
      {/* Hero */}
      <div className="bg-primary-600 px-6 pt-16 pb-12">
        <div className="flex items-center gap-2 mb-6">
          <div className="w-8 h-8 bg-white rounded-md flex items-center justify-center">
            <svg className="w-5 h-5 text-primary-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          </div>
          <span className="text-white font-bold text-lg tracking-tight">CivicSense</span>
        </div>
        <h1 className="text-3xl font-extrabold text-white leading-tight">
          Report civic issues.<br />Earn points. Drive change.
        </h1>
        <p className="text-primary-100 mt-2 text-sm">AI-powered issue reporting for smarter cities.</p>
      </div>

      {/* Form */}
      <div className="flex-1 px-6 py-8">
        <h2 className="text-xl font-bold text-gray-900 mb-6">
          {mode === "login" ? "Sign in to your account" : "Create an account"}
        </h2>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === "register" && (
            <>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Username</label>
                <input className="input" placeholder="e.g. mohit_b" value={form.username} onChange={set("username")} minLength={3} maxLength={30} pattern="[A-Za-z0-9_.\-]+" title="Letters, numbers, dot, dash or underscore" required />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">City</label>
                <input className="input" placeholder="e.g. Delhi" value={form.city} onChange={set("city")} />
              </div>
            </>
          )}
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Email</label>
            <input className="input" type="email" placeholder="you@example.com" value={form.email} onChange={set("email")} required />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Password</label>
            <input className="input" type="password" placeholder="••••••••" value={form.password} onChange={set("password")} minLength={mode === "register" ? 8 : undefined} required />
            {mode === "register" && <PasswordStrength password={form.password} />}
          </div>

          <button type="submit" disabled={loading} className="btn-primary mt-2">
            {loading ? "Please wait..." : mode === "login" ? "Sign In" : "Create Account"}
          </button>
        </form>

        <div className="mt-6 text-center">
          <span className="text-sm text-gray-500">
            {mode === "login" ? "Don't have an account? " : "Already have an account? "}
          </span>
          <button
            type="button"
            onClick={() => setMode(mode === "login" ? "register" : "login")}
            className="text-sm text-primary-600 font-semibold"
          >
            {mode === "login" ? "Register" : "Sign In"}
          </button>
        </div>
      </div>
    </div>
  );
}
