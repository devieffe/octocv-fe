import React, { useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { useNavigate } from "react-router-dom";
import axiosInstance, { publicApi } from "../../api/axiosInstance";
import { login } from "../../slices/authSlice";
import { resetAllQuizzes } from "../../slices/questionnaireSlice";
import { useTheme } from "../../context/ThemeContext";
import { getApiErrorMessage } from "../../utils/apiError";

const GOOGLE_CLIENT_ID = (import.meta.env.REACT_APP_GOOGLE_CLIENT_ID || "").trim();

const GoogleAuthButton = ({
  label = "Google",
  ariaLabel = "Continue with Google",
  onError,
  disabled = false,
}) => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { theme } = useTheme();
  const isDark = theme === "dark";
  const [busy, setBusy] = useState(false);
  const isDisabled = disabled || busy;

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) return;
    if (document.getElementById("google-gsi-script")) return;

    const script = document.createElement("script");
    script.id = "google-gsi-script";
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    document.head.appendChild(script);
  }, []);

  const finishAuth = async (payload) => {
    setBusy(true);
    try {
      const res = await publicApi.post("/api/auth/google/", payload);
      const { access, refresh, is_staff, user_info } = res.data;

      localStorage.setItem("access_token", access);
      localStorage.setItem("refresh_token", refresh);

      const safeUser = {
        ...(user_info || {}),
        is_staff: Boolean(user_info?.is_staff ?? is_staff),
      };

      dispatch(resetAllQuizzes());
      dispatch(
        login({
          user: safeUser,
          accessToken: access,
          refreshToken: refresh || null,
        })
      );

      if (safeUser.is_staff) {
        navigate("/admin");
        return;
      }

      const testResponse = await axiosInstance.get("/api/passed-tests/");
      const tests = testResponse.data?.response || [];
      navigate(tests.length > 0 && tests.every(Boolean) ? "/user" : "/onboarding");
    } catch (err) {
      if (onError) {
        onError(getApiErrorMessage(err, "Google sign-in failed. Please try again."));
      }
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleClick = () => {
    if (onError) onError("");

    if (GOOGLE_CLIENT_ID) {
      const oauth2 = window.google?.accounts?.oauth2;
      if (!oauth2) {
        if (onError) {
          onError("Google Sign-In is still loading. Please try again in a moment.");
        }
        return;
      }

      const tokenClient = oauth2.initTokenClient({
        client_id: GOOGLE_CLIENT_ID,
        scope: "openid email profile",
        callback: (tokenResponse) => {
          if (tokenResponse?.error) {
            if (onError) onError("Google sign-in was cancelled or failed.");
            return;
          }
          if (tokenResponse?.access_token) {
            finishAuth({ access_token: tokenResponse.access_token });
          }
        },
      });
      tokenClient.requestAccessToken({ prompt: "select_account" });
      return;
    }

    if (onError) {
      onError(
        "Google Sign-In is not configured yet. Set REACT_APP_GOOGLE_CLIENT_ID in .env."
      );
    }
  };

  return (
    <button
      type="button"
      onClick={handleGoogleClick}
      disabled={isDisabled}
      aria-label={ariaLabel}
      className={`w-full h-12 rounded-xl px-5 text-base font-semibold inline-flex items-center justify-center gap-2.5 transition-all disabled:opacity-60 hero-cta-secondary ${
        isDark
          ? `hero-cta-secondary--dark text-white ${isDisabled ? "" : "hover:bg-white/15"}`
          : `hero-cta-secondary--light text-slate-900 ${isDisabled ? "" : "hover:bg-slate-900/10"}`
      }`}
    >
      <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
        <path
          fill="#4285F4"
          d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
        />
        <path
          fill="#34A853"
          d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
        />
        <path
          fill="#FBBC05"
          d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
        />
        <path
          fill="#EA4335"
          d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
        />
      </svg>
      <span>{busy ? "Signing in with Google..." : label}</span>
    </button>
  );
};

export default GoogleAuthButton;
