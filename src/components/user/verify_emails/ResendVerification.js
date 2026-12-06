import React, { useEffect, useState } from "react";
import { publicApi } from "../../../api/axiosInstance";
import { useNavigate } from "react-router-dom";
import { useTheme } from "../../../context/ThemeContext";
import AuthCardBackground from "../../AuthCardBackground";

const ResendVerification = () => {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [verifyLink, setVerifyLink] = useState("");
  const [error, setError] = useState("");
  const [verified, setVerified] = useState(false);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { theme } = useTheme();
  const isDark = theme === "dark";

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage("");
    setError("");
    setVerified(false);

    if (!/\S+@\S+\.\S+/.test(email)) {
      setError("Please enter a valid email address.");
      return;
    }

    setLoading(true);
    try {
      const res = await publicApi.post("/api/resend-verification-email/", { email });
      setMessage(res.data.message);
      setVerifyLink(res.data.verify_email_url || "");
    } catch (err) {
      setError(err.response?.data?.error || "Failed to resend email.");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyClick = async () => {
    try {
      const token = new URL(verifyLink, window.location.origin).searchParams.get("token");
      const res = await publicApi.get("/api/verify-email/", { params: { token } });
      setMessage(res.data.message || "Email verified!");
      setVerified(true);
    } catch (err) {
      setError(err.response?.data?.error || err.response?.data?.detail || "Verification failed.");
    }
  };

  useEffect(() => {
    if (!verified) return;
    const timeoutId = setTimeout(() => navigate("/login"), 2000);
    return () => clearTimeout(timeoutId);
  }, [verified, navigate]);

  return (
    <section
      className={`flex min-h-screen flex-col px-6 pt-28 pb-12 lg:px-8 ${
        isDark ? "bg-slate-900 text-white" : "bg-white text-slate-900"
      }`}
    >
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <h2 className="text-left text-2xl font-normal">
          Resend verification email
        </h2>
      </div>

      <div
        className={`auth-dot-card mt-5 sm:mx-auto sm:w-full sm:max-w-md rounded-2xl p-6 sm:p-8 space-y-5 text-left ${
          isDark ? "bg-slate-950" : "bg-slate-100"
        }`}
      >
        <AuthCardBackground isDark={isDark} />

          {!verified ? (
            <form onSubmit={handleSubmit} className="space-y-4">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder="Enter your email"
                className={`w-full rounded-xl border px-4 py-2.5 text-sm focus:outline-none ${
                  isDark
                    ? "bg-slate-800 border-white/10 text-white placeholder-gray-500"
                    : "bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400"
                }`}
              />
              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-red-600 hover:bg-red-500 text-white py-2.5 text-sm font-semibold transition disabled:opacity-60"
              >
                {loading ? "Sending..." : "Send Verification Link"}
              </button>
            </form>
          ) : (
            <div className="text-center space-y-4">
              <p className="text-sm font-medium text-emerald-500">{message}</p>
              <button
                type="button"
                onClick={() => navigate("/login")}
                className="w-full rounded-xl bg-red-600 hover:bg-red-500 text-white py-2.5 text-sm font-semibold transition"
              >
                Go to Login
              </button>
            </div>
          )}

          {message && !verified && (
            <div className="text-sm text-center space-y-2">
              <p className="text-emerald-500">{message}</p>
              {verifyLink && (
                <button
                  type="button"
                  onClick={handleVerifyClick}
                  className="text-xs underline font-semibold hover:opacity-80"
                >
                  Verify now
                </button>
              )}
            </div>
          )}

          {error && (
            <p className={`text-sm text-center ${isDark ? "text-red-400" : "text-red-600"}`}>{error}</p>
          )}
        </div>
    </section>
  );
};

export default ResendVerification;
