import React, { useEffect, useState } from "react";
import { publicApi } from "../../../api/axiosInstance";
import { useSearchParams, useNavigate, useLocation, Link } from "react-router-dom";
import { useTheme } from "../../../context/ThemeContext";
import AuthCardBackground from "../../AuthCardBackground";

const VerifyEmail = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { theme } = useTheme();
  const isDark = theme === "dark";

  const token = searchParams.get("token");
  const pendingEmail = location.state?.email;

  const [message, setMessage] = useState(
    token
      ? "Verifying your email..."
      : pendingEmail
        ? location.state?.emailSent === false
          ? `Your account was created, but we couldn't send a verification link to ${pendingEmail}. Check the backend email settings, then request another link.`
          : `We sent a verification link to ${pendingEmail}. Check your inbox.`
        : "Missing verification token."
  );
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(Boolean(token));

  useEffect(() => {
    if (!token) return;
    let active = true;

    publicApi
      .get("/api/verify-email/", { params: { token } })
      .then((res) => {
        if (!active) return;
        setMessage(res.data.message || "Email confirmed successfully!");
        setSuccess(true);
      })
      .catch(() => {
        if (!active) return;
        setError("Verification failed or token expired.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [token]);

  return (
    <section
      className={`flex min-h-screen flex-1 flex-col px-6 pt-28 pb-12 lg:px-8 ${
        isDark ? "bg-slate-900 text-slate-100" : "bg-white text-slate-900"
      }`}
    >
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <h2 className="text-left text-2xl font-normal">
          Email verification
        </h2>
      </div>

      <div
        className={`auth-dot-card mt-5 sm:mx-auto sm:w-full sm:max-w-md rounded-2xl p-6 sm:p-8 text-left space-y-5 ${
          isDark ? "bg-slate-950" : "bg-slate-100"
        }`}
      >
        <AuthCardBackground isDark={isDark} />
        {loading ? (
          <p className={`text-sm ${isDark ? "text-gray-400" : "text-slate-600"}`}>{message}</p>
        ) : error ? (
          <div className="space-y-5">
            <p className={`text-sm ${isDark ? "text-red-400" : "text-red-600"}`}>{error}</p>
            <Link
              to="/resend-verification"
              className="hero-cta-primary inline-flex items-center justify-center w-full py-3.5 px-5 rounded-xl text-base font-semibold text-white transition-all duration-200"
            >
              <span>Resend Verification Email</span>
            </Link>
          </div>
        ) : success ? (
          <div className="space-y-5">
            <p className="text-sm font-medium text-emerald-500">{message}</p>
            <button
              type="button"
              onClick={() => navigate("/login")}
              className="hero-cta-primary w-full py-3.5 px-5 rounded-xl text-base font-semibold text-white transition-all duration-200"
            >
              <span>Go to Login</span>
            </button>
          </div>
        ) : (
          <div className="space-y-5">
            <p className={`text-sm ${isDark ? "text-gray-300" : "text-slate-600"}`}>{message}</p>
            <div className="flex flex-col gap-3">
              <Link
                to="/login"
                className="hero-cta-primary inline-flex items-center justify-center w-full py-3.5 px-5 rounded-xl text-base font-semibold text-white transition-all duration-200"
              >
                <span>Go to Login</span>
              </Link>
              <Link
                to="/resend-verification"
                className="text-sm font-semibold text-red-500 hover:text-red-400 transition-colors"
              >
                Resend verification email
              </Link>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};

export default VerifyEmail;
