import React, { useState } from "react";
import { Lock, Mail, Eye, EyeOff, ArrowRight, Shield, AlertCircle } from "lucide-react";
import { motion } from "framer-motion";

export default function LoginPage({ onLogin }) {
  const [isRegister, setIsRegister] = useState(false);

  // form state
  const [email, setEmail] = useState("");       // email or phone, sent as "email" to backend
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errors, setErrors] = useState({});

  // Match your backend (server.js -> 5000; routes: /api/auth/login, /api/auth/register)
  const API_BASE = process.env.REACT_APP_API_BASE || "http://localhost:5000";

  const isEmail = (v) => /\S+@\S+\.\S+/.test(v);
  const isPhone = (v) => /^[0-9+\-\s()]{8,}$/.test(v);

  const validateForm = () => {
    const e = {};
    if (!email) e.email = "Email or phone is required";
    else if (!(isEmail(email) || isPhone(email))) {
      e.email = "Enter a valid email or phone";
    }
    if (!password) e.password = "Password is required";
    else if (password.length < 6) e.password = "Password must be at least 6 characters";

    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (e) => {
    console.log("HANDLE SUBMIT CALLED")
    e.preventDefault();

    // Enable client-side validation
    if (!validateForm()) return;

    setIsLoading(true);
    setErrors({});
    try {
      const url = isRegister ? `${API_BASE}/api/auth/register` : `${API_BASE}/api/auth/login`;
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // IMPORTANT: backend key stays "email" for both email or phone
        body: JSON.stringify({ email, password }),
      });

      // Try to parse JSON safely
      let data = null;
      try {
        data = await res.json();
      } catch {
        // fallback if server sent no/invalid JSON
        data = {};
      }

      if (!res.ok) {
        const msg =
          data?.message ||
          (isRegister ? "Registration failed" : "Login failed");
        setIsLoading(false);
        return setErrors({ form: msg });
      }

      console.log("Login/Register success:", data.token);
      // Expecting { token, user: { id, email } } per your backend
      if (data?.token) {
        localStorage.setItem("token", data.token);
      }

      // Bubble up to app
      if (typeof onLogin === "function") {
        onLogin(data.user || null, data.token || null);
      }
    } catch (err) {
      setErrors({ form: "Network error. Please try again." });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="relative min-h-[100svh] w-full overflow-hidden bg-gradient-to-br from-slate-50 via-white to-slate-100 flex items-center justify-center px-4 sm:px-6">
      {/* Background pattern */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(circle_at_1px_1px,rgba(15,23,42,0.08)_1px,transparent_0)] [background-size:22px_22px]"
      />

      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45 }}
        className="w-full max-w-2xl lg:max-w-4xl"
      >
        <div className="overflow-hidden rounded-2xl border border-white/40 bg-white/90 backdrop-blur-xl shadow-xl">
          <div className="grid grid-cols-1 lg:grid-cols-2">
            {/* Brand / Visual side */}
            <div className="relative hidden lg:block">
              <div className="absolute inset-0 bg-gradient-to-b from-slate-900 to-slate-800" />
              <div className="relative h-full flex flex-col items-center justify-center text-white p-10">
                <div className="mb-6 rounded-2xl bg-white/10 p-4">
                  <Shield className="h-8 w-8" />
                </div>
                <h2 className="text-3xl font-semibold tracking-tight text-center">AI Consultant</h2>
                <p className="mt-3 text-slate-300 text-center">
                  Secure access with enterprise-grade protection.
                </p>
              </div>
            </div>

            {/* Form side */}
            <div className="px-6 sm:px-8 py-8">
              {/* Header (mobile/tablet) */}
              <div className="mb-6 lg:hidden">
                <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-slate-900 text-white">
                  <Shield className="h-6 w-6" />
                </div>
                <h1 className="text-center text-2xl font-semibold tracking-tight text-slate-900">
                  AI Consultant
                </h1>
                <p className="mt-1 text-center text-sm text-slate-500">
                  {isRegister ? "Create your account" : "Sign in to your account"}
                </p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-6">
                {/* Email or phone (sent as "email") */}
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">Email or phone</label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
                    <input
                      type="text"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (errors.email) setErrors((p) => ({ ...p, email: "" }));
                      }}
                      className={`w-full rounded-xl border-2 bg-slate-50 pl-10 pr-4 py-3 text-base transition-all placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-4 focus:ring-slate-200 ${errors.email ? "border-red-300 focus:ring-red-100" : "border-slate-200 hover:border-slate-300 focus:border-slate-900"
                        }`}
                      placeholder="name@company.com or +92 3xx xxx xxxx"
                      autoComplete="email"
                    />
                  </div>
                  {errors.email && <p className="mt-1 text-sm text-red-600">{errors.email}</p>}
                </div>

                {/* Password */}
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">Password</label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
                    <input
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (errors.password) setErrors((p) => ({ ...p, password: "" }));
                      }}
                      className={`w-full rounded-xl border-2 bg-slate-50 pl-10 pr-12 py-3 text-base transition-all placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-4 focus:ring-slate-200 ${errors.password ? "border-red-300 focus:ring-red-100" : "border-slate-200 hover:border-slate-300 focus:border-slate-900"
                        }`}
                      placeholder="••••••••"
                      autoComplete={isRegister ? "new-password" : "current-password"}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-700"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                    >
                      {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                    </button>
                  </div>
                  {errors.password && <p className="mt-1 text-sm text-red-600">{errors.password}</p>}
                </div>

                {/* Remember / Forgot (hide Forgot on signup) */}
                {!isRegister && (
                  <div className="flex items-center justify-between text-sm">
                    <label className="flex items-center gap-2 text-slate-600">
                      <input
                        type="checkbox"
                        className="h-4 w-4 rounded border-slate-300 text-slate-900 focus:ring-slate-300"
                      />
                      Remember me
                    </label>
                    <button type="button" className="font-medium text-slate-900 hover:text-slate-700">
                      Forgot password?
                    </button>
                  </div>
                )}

                {errors.form && (
                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="mb-4 rounded-lg bg-red-500/10 text-red-700 text-sm px-3 py-2 flex items-center justify-between"
                  >
                    <div className="flex items-center gap-2">
                      <AlertCircle className="h-5 w-5 text-red-600 flex-shrink-0" />
                      <span>{errors.form}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setErrors((p) => ({ ...p, form: "" }))}
                      className="ml-2 text-red-500 hover:text-red-700"
                    >
                      ✕
                    </button>
                  </motion.div>
                )}

                {/* Submit */}
                <motion.button
                  type="submit"
                  disabled={isLoading}
                  whileTap={{ scale: 0.98 }}
                  className="flex w-full items-center justify-center rounded-xl bg-slate-900 py-3 font-medium text-white shadow-sm transition-colors hover:bg-slate-950 disabled:cursor-not-allowed disabled:bg-slate-400"
                >
                  {isLoading ? (
                    <span className="inline-flex items-center">
                      <span className="mr-2 h-5 w-5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                      {isRegister ? "Signing up…" : "Signing in…"}
                    </span>
                  ) : (
                    <>
                      {isRegister ? "Sign up" : "Sign in"} <ArrowRight className="ml-2 h-4 w-4" />
                    </>
                  )}
                </motion.button>
              </form>

              {/* Divider + Social (optional; identical in both modes) */}
              <div className="relative my-6">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-slate-200" />
                </div>
                <div className="relative flex justify-center text-sm">
                  <span className="bg-white px-3 text-slate-500">or continue with</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button className="flex items-center justify-center rounded-xl border border-slate-200 px-4 py-2.5 text-sm hover:bg-slate-50">
                  <svg className="mr-2 h-5 w-5" viewBox="0 0 24 24">
                    <path fill="#4285f4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                    <path fill="#34a853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                    <path fill="#fbbc05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                    <path fill="#ea4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                  </svg>
                  Google
                </button>
                <button className="flex items-center justify-center rounded-xl border border-slate-200 px-4 py-2.5 text-sm hover:bg-slate-50">
                  <svg className="mr-2 h-5 w-5" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M12.017 0C5.396 0 .029 5.367.029 11.987c0 5.079 3.158 9.417 7.618 11.024-.105-.949-.199-2.403.041-3.439.219-.937 1.406-5.957 1.406-5.957s-.359-.72-.359-1.781c0-1.663.967-2.911 2.168-2.911 1.024 0 1.518.769 1.518 1.688 0 1.029-.653 2.567-.992 3.992-.285 1.193.6 2.165 1.775 2.165 2.128 0 3.768-2.245 3.768-5.487 0-2.861-2.063-4.869-5.008-4.869-3.41 0-5.409 2.562-5.409 5.199 0 1.033.394 2.143.889 2.741.25.301.029.943-.104 1.199-.098.285-.317 1.223-.402 1.394-.112.221-.402.133-.402-.519 0-1.729 1.145-3.305 3.293-3.305 1.729 0 3.072 1.225 3.072 2.864 0 1.71-1.081 3.087-2.588 3.087-.504 0-.979-.262-1.141-.576l-.308 1.149c-.112.439-.415 1.05-.617 1.432C10.365 23.847 11.181 24 12.017 24c6.624 0 11.99-5.367 11.99-11.987C24.007 5.367 18.641.001 12.017.001z" />
                  </svg>
                  Microsoft
                </button>
              </div>

              {/* Footer: toggles between Sign up and Sign in */}
              {!isRegister ? (
                <div className="mt-6 text-center text-sm text-slate-500">
                  Don’t have an account?{" "}
                  <button
                    className="font-medium text-slate-900 hover:text-slate-700"
                    onClick={() => {
                      setIsRegister(true);
                      setErrors({});
                    }}
                  >
                    Sign up
                  </button>
                </div>
              ) : (
                <div className="mt-6 text-center text-sm text-slate-500">
                  Already have an account?{" "}
                  <button
                    className="font-medium text-slate-900 hover:text-slate-700"
                    onClick={() => {
                      setIsRegister(false);
                      setErrors({});
                    }}
                  >
                    Back to login
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        <p className="mt-4 text-center text-xs text-slate-500">
          Protected by enterprise-grade security
        </p>
      </motion.div>
    </div>
  );
}