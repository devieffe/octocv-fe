import React, { useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { publicApi } from "../../api/axiosInstance";
import { getApiErrorMessage } from "../../utils/apiError";
import { useTheme } from "../../context/ThemeContext";
import AuthCardBackground from "../AuthCardBackground";
import TurnstileWidget from "../TurnstileWidget";

const ForgotPassword = () => {
  const { theme } = useTheme();
  const isDark = theme === "dark";

  const [email, setEmail] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  const labelClass = `block text-sm font-medium ${isDark ? "text-slate-200" : "text-slate-700"}`;
  const inputClass = `mt-1 block w-full rounded-xl border-0 px-4 py-3 text-base focus:outline-none focus:ring-0 focus:placeholder-transparent transition-colors ${
    isDark
      ? "bg-slate-800 text-white placeholder-gray-500"
      : "bg-white text-gray-900 placeholder-gray-400"
  }`;

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmedEmail = email.trim();
    if (!/\S+@\S+\.\S+/.test(trimmedEmail)) {
      setError("Please enter a valid email address.");
      return;
    }

    setError("");
    setLoading(true);
    try {
      await publicApi.post(
        "/api/password/reset/",
        {
          email: trimmedEmail,
          ...(turnstileToken ? { cf_turnstile_response: turnstileToken } : {}),
        },
        { headers: { "Content-Type": "application/json" } }
      );
      setSent(true);
    } catch (err) {
      setError(
        getApiErrorMessage(err, "Could not send reset link. Please try again.")
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <section
      className={`flex min-h-screen flex-1 flex-col px-6 pt-28 pb-12 lg:px-8 ${
        isDark ? "bg-slate-900 text-slate-100" : "bg-white text-slate-900"
      }`}
    >
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <h2 className="text-left text-2xl font-normal">
          Reset password
        </h2>
      </div>

      <div
        className={`auth-dot-card mt-5 sm:mx-auto sm:w-full sm:max-w-md rounded-2xl p-6 sm:p-8 ${
          isDark ? "bg-slate-950" : "bg-slate-100"
        }`}
      >
        <AuthCardBackground isDark={isDark} />
        <div className="space-y-5">
          <AnimatePresence>
            {error && (
              <motion.p
                key="forgot-error"
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.2, ease: "easeOut" }}
                className="text-red-500 text-sm text-left"
                role="alert"
              >
                {error}
              </motion.p>
            )}
          </AnimatePresence>

          {sent ? (
            <div className="space-y-5 text-left">
              <p className={`text-sm ${isDark ? "text-gray-300" : "text-slate-600"}`}>
                If an account exists for <span className="font-semibold">{email.trim()}</span>, we
                sent a password reset link to your inbox.
              </p>
              <Link
                to="/login"
                className="hero-cta-primary inline-flex items-center justify-center w-full py-3.5 px-5 rounded-xl text-base font-semibold text-white transition-all duration-200"
              >
                <span>Back to Log in</span>
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label htmlFor="reset-email" className={labelClass}>
                  Email
                </label>
                <input
                  type="email"
                  id="reset-email"
                  name="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={loading}
                  required
                  className={inputClass}
                />
              </div>

              <TurnstileWidget onVerify={setTurnstileToken} />

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={loading}
                  className="hero-cta-primary w-full py-3.5 px-5 rounded-xl text-base font-semibold text-white transition-all duration-200 disabled:opacity-60"
                >
                  <span>{loading ? "Sending..." : "Send reset link"}</span>
                </button>
              </div>

              <p className={`!mt-3 text-center text-sm ${isDark ? "text-gray-400" : "text-gray-500"}`}>
                Remembered your password?{" "}
                <Link to="/login" className="font-semibold text-red-500 hover:text-red-400">
                  Log in
                </Link>
              </p>
            </form>
          )}
        </div>
      </div>
    </section>
  );
};

export default ForgotPassword;
