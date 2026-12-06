import React, { useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { login } from "../../slices/authSlice";
import { resetAllQuizzes } from "../../slices/questionnaireSlice";
import { useNavigate, useLocation, Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Eye, EyeOff } from "lucide-react";
import axiosInstance, { publicApi } from "../../api/axiosInstance";
import { getApiErrorMessage } from "../../utils/apiError";
import { useTheme } from "../../context/ThemeContext";
import AuthCardBackground from "../AuthCardBackground";
import GoogleAuthButton from "./GoogleAuthButton";
import GitHubAuthButton from "./GitHubAuthButton";
import TurnstileWidget from "../TurnstileWidget";

const LogIn = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const { theme } = useTheme();
  const isDark = theme === "dark";

  const [formData, setFormData] = useState({ email: location.state?.email || "", password: "" });
  const [turnstileToken, setTurnstileToken] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const registrationNotice = location.state?.registrationSuccess
    ? "Account created. You can now sign in without email confirmation."
    : location.state?.emailVerificationDisabled
      ? "Email verification is disabled. You can sign in directly."
    : "";

  // Handle the GitHub OAuth callback (?code=...&state=...).
  useEffect(() => {
    const searchParams = new URLSearchParams(window.location.search);
    const ghCode = searchParams.get("code");
    const ghState = searchParams.get("state");
    if (ghCode) {
      const expectedState = sessionStorage.getItem("github_oauth_state");
      sessionStorage.removeItem("github_oauth_state");
      window.history.replaceState(null, "", window.location.pathname);

      if (expectedState && ghState !== expectedState) {
        setError("GitHub sign-in state mismatch. Please try again.");
        return;
      }

      setLoading(true);
      publicApi
        .post("/api/auth/github/", {
          code: ghCode,
          redirect_uri: `${window.location.origin}/login`,
        })
        .then(async (res) => {
          const { access, refresh, is_staff, user_info } = res.data;
          localStorage.setItem("access_token", access);
          if (refresh) localStorage.setItem("refresh_token", refresh);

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
        })
        .catch((err) => {
          setError(getApiErrorMessage(err, "GitHub sign-in failed."));
        })
        .finally(() => setLoading(false));
      return;
    }

  }, [dispatch, navigate]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData({ ...formData, [name]: value });
  };

  const togglePasswordVisibility = () => {
    setShowPassword((prev) => !prev);
  };

  const handleLogin = async (formData) => {
    try {
      const email = formData.email.trim();
      const { password } = formData;
      const response = await publicApi.post(
        `/api/login/`,
        {
          email,
          password,
          ...(turnstileToken ? { cf_turnstile_response: turnstileToken } : {}),
        },
        { headers: { "Content-Type": "application/json" } }
      );

      const { access, refresh, is_staff } = response.data;

      localStorage.setItem("access_token", access);
      localStorage.setItem("refresh_token", refresh);

      let profileInfo = {};
      try {
        const profileRes = await axiosInstance.get("/api/profile/show/");
        profileInfo = profileRes.data?.user_info || {};
      } catch (profileErr) {
        console.warn("Could not fetch profile immediately after login:", profileErr);
      }

      const safeUser = {
        email,
        ...profileInfo,
        is_staff: Boolean(profileInfo.is_staff ?? is_staff),
      };

      dispatch(resetAllQuizzes());
      dispatch(
        login({
          user: safeUser,
          accessToken: access,
          refreshToken: refresh || null,
        })
      );

      return safeUser;
    } catch (error) {
      setLoading(false);
      setError(getApiErrorMessage(error, "Login failed. Please try again."));

      console.error("Login error:", {
        message: error.message,
        response: error.response,
      });
  
      return null;
    }
  };  
  

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
  
    const user = await handleLogin(formData);
  
    if (user) {
      try {
        if (user.is_staff) {
          navigate("/admin");
        } else {
          const testResponse = await axiosInstance.get("/api/passed-tests/", {
            headers: { "Content-Type": "application/json" },
          });
          const tests = testResponse.data.response;
          const allPassed = tests.every(Boolean);
  
          navigate(allPassed ? "/user" : "/onboarding");
        }
      } catch (testError) {
        console.error("Failed to fetch onboarding status:", testError);
        setError("Something went wrong checking your onboarding progress.");
      }
    }
  
    setLoading(false);
  };
  

  const labelClass = `block text-sm font-medium ${isDark ? "text-slate-200" : "text-slate-700"}`;
  const inputBaseClass = `block w-full rounded-xl border-0 px-4 py-3 text-base focus:outline-none focus:ring-0 focus:placeholder-transparent transition-colors ${
    isDark
      ? "bg-slate-800 text-white placeholder-gray-500"
      : "bg-white text-gray-900 placeholder-gray-400"
  }`;
  const inputClass = `mt-1 ${inputBaseClass}`;

  return (
    <section
      className={`flex min-h-screen flex-1 flex-col justify-start px-6 pt-24 pb-12 lg:px-8 ${
        isDark ? "bg-slate-900 text-slate-100" : "bg-white text-slate-900"
      }`}
    >
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <h2 className="text-center text-2xl font-normal">
          Log in or{" "}
          <Link to="/make" className="font-bold underline hover:opacity-80">
            Preview app
          </Link>
        </h2>
      </div>

      <div
        className={`auth-dot-card mt-5 sm:mx-auto sm:w-full sm:max-w-md rounded-2xl p-6 sm:p-8 ${
          isDark ? "bg-slate-950" : "bg-slate-100"
        }`}
      >
        <AuthCardBackground isDark={isDark} />
        <div className="space-y-5">
          {registrationNotice && (
            <p className="text-emerald-500 text-sm text-center" role="status">
              {registrationNotice}
            </p>
          )}
          <AnimatePresence>
            {error && (
              <motion.p
                key="login-error"
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.2, ease: "easeOut" }}
                className="text-red-500 text-sm text-center"
                role="alert"
              >
                {error}
              </motion.p>
            )}
          </AnimatePresence>

          {/* Social Auth Row at the beginning of the block */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <GoogleAuthButton
              label="Google"
              ariaLabel="Continue with Google"
              onError={setError}
              disabled
            />
            <GitHubAuthButton
              label="GitHub"
              ariaLabel="Continue with GitHub"
              onError={setError}
              disabled
            />
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">

          <div>
            <label htmlFor="email" className={labelClass}>
              Email
            </label>
            <input
              type="email"
              id="email"
              name="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={formData.email}
              onChange={handleChange}
              disabled={loading}
              required
              className={inputClass}
            />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label htmlFor="password" className={labelClass}>
                Password
              </label>
              <Link
                to="/forgot-password"
                className="text-xs font-semibold text-red-500 hover:text-red-400 transition-colors"
              >
                Forgot password?
              </Link>
            </div>
            <div className="relative mt-1">
              <input
                type={showPassword ? "text" : "password"}
                id="password"
                name="password"
                autoComplete="current-password"
                placeholder="Password"
                value={formData.password}
                onChange={handleChange}
                disabled={loading}
                required
                className={`${inputBaseClass} pr-11 ${showPassword ? "" : "password-mask-dots"}`}
              />
              <button
                type="button"
                onClick={togglePasswordVisibility}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className={`absolute right-3.5 top-1/2 -translate-y-1/2 flex items-center justify-center transition-colors ${
                  isDark ? "text-gray-500 hover:text-white" : "text-gray-400 hover:text-gray-700"
                }`}
              >
                {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
              </button>
            </div>
          </div>

          <TurnstileWidget onVerify={setTurnstileToken} />

          <div className="pt-2">
            <button
              type="submit"
              disabled={loading}
              className="hero-cta-primary w-full py-3.5 px-5 rounded-xl text-base font-semibold text-white transition-all duration-200 disabled:opacity-60"
            >
              <span>{loading ? "Logging in..." : "Log in"}</span>
            </button>
          </div>

          <p className={`!mt-3 text-center text-sm ${isDark ? "text-gray-400" : "text-gray-500"}`}>
            Don’t have an account?{" "}
            <Link to="/signup" className="font-semibold text-red-500 hover:text-red-400">
              Create
            </Link>
          </p>
          </form>
        </div>
      </div>
    </section>
  );
};

export default LogIn;


