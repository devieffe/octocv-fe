import React, { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useTheme } from "../../context/ThemeContext";
import { publicApi } from "../../api/axiosInstance";
import AuthCardBackground from "../AuthCardBackground";

const ResetPassword = () => {
  const { uidb64, token } = useParams();
  const { theme } = useTheme();
  const isDark = theme === "dark";
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const [complete, setComplete] = useState(false);
  const [loading, setLoading] = useState(false);

  const inputClass = `block w-full rounded-xl border-0 px-4 py-3 text-base focus:outline-none focus:ring-0 focus:placeholder-transparent transition-colors ${
    isDark
      ? "bg-slate-800 text-white placeholder-gray-500"
      : "bg-white text-gray-900 placeholder-gray-400"
  }`;

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    if (password !== confirmation) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      await publicApi.post(
        `/api/password/reset-confirm/${uidb64}/${token}/`,
        { new_password: password },
        { headers: { "Content-Type": "application/json" } }
      );
      setComplete(true);
    } catch (requestError) {
      const data = requestError?.response?.data;
      const passwordError = data?.new_password;
      setError(
        (Array.isArray(passwordError) ? passwordError[0] : passwordError) ||
          data?.error ||
          data?.detail ||
          "Could not reset your password. The link may have expired."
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
        <h2 className="text-left text-2xl font-normal">Choose a new password</h2>
      </div>

      <div
        className={`auth-dot-card relative mt-5 sm:mx-auto sm:w-full sm:max-w-md rounded-2xl p-6 sm:p-8 ${
          isDark ? "bg-slate-950" : "bg-slate-100"
        }`}
      >
        <AuthCardBackground isDark={isDark} />
        {complete ? (
          <div className="relative z-10 space-y-5">
            <p className="text-sm text-emerald-500">Your password has been reset.</p>
            <Link
              to="/login"
              className="hero-cta-primary inline-flex w-full items-center justify-center rounded-xl px-5 py-3.5 text-base font-semibold text-white transition-all duration-200"
            >
              Go to login
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="relative z-10 space-y-5">
            {error && (
              <p className="text-sm text-red-500" role="alert">
                {error}
              </p>
            )}
            <div>
              <label className="mb-1 block text-sm font-medium" htmlFor="new-password">
                New password
              </label>
              <input
                id="new-password"
                type="password"
                autoComplete="new-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium" htmlFor="confirm-password">
                Confirm new password
              </label>
              <input
                id="confirm-password"
                type="password"
                autoComplete="new-password"
                required
                value={confirmation}
                onChange={(event) => setConfirmation(event.target.value)}
                className={inputClass}
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="hero-cta-primary w-full rounded-xl px-5 py-3.5 text-base font-semibold text-white transition-all duration-200 disabled:opacity-60"
            >
              {loading ? "Saving password..." : "Reset password"}
            </button>
          </form>
        )}
      </div>
    </section>
  );
};

export default ResetPassword;
