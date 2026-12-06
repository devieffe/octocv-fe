import React, { useState } from "react";
import { useForm } from "react-hook-form";
import { publicApi } from "../../api/axiosInstance";
import { useNavigate, Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Eye, EyeOff, Wand2, Copy, Check } from "lucide-react";
import { useTheme } from "../../context/ThemeContext";
import AuthCardBackground from "../AuthCardBackground";
import GoogleAuthButton from "./GoogleAuthButton";
import GitHubAuthButton from "./GitHubAuthButton";
import TurnstileWidget from "../TurnstileWidget";
import {
  validateFullName,
  splitFullName,
  validatePasswordLength,
  generateStrongPassword,
} from "../../utils/validation";

const SignUp = () => {
  const navigate = useNavigate();
  const { theme } = useTheme();
  const isDark = theme === "dark";
  const [showPassword, setShowPassword] = useState(false);
  const [copied, setCopied] = useState(false);
  const [googleError, setGoogleError] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");

  const {
    register,
    handleSubmit,
    setError,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm({ mode: "onSubmit", reValidateMode: "onChange" });

  const passwordValue = watch("password", "");

  const handleGeneratePassword = () => {
    const generated = generateStrongPassword(14);
    setValue("password", generated, { shouldValidate: true, shouldDirty: true });
    setShowPassword(true);
    setCopied(false);
  };

  const handleCopyPassword = async () => {
    if (!passwordValue) return;
    try {
      await navigator.clipboard.writeText(passwordValue);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API unavailable
    }
  };

  const onSubmit = async (data) => {
    setGoogleError("");
    const { first_name, last_name } = splitFullName(data.full_name);

    try {
      const email = data.email.trim();
      const response = await publicApi.post(
        "/api/register/",
        {
          first_name,
          last_name,
          email,
          password: data.password,
          ...(turnstileToken ? { cf_turnstile_response: turnstileToken } : {}),
        },
        { headers: { "Content-Type": "application/json" } }
      );

      if (response.data?.email_confirmation_required) {
        navigate("/verify-email", {
          state: { email, emailSent: response.data?.email_sent !== false },
        });
        return;
      }

      navigate("/login", {
        state: { email, registrationSuccess: true },
      });
    } catch (error) {
      const errData = error?.response?.data;

      if (errData && typeof errData === "object") {
        for (const [field, messages] of Object.entries(errData)) {
          const msg = Array.isArray(messages) ? messages[0] : String(messages);
          if (field === "first_name" || field === "last_name") {
            setError("full_name", { type: "server", message: msg });
          } else {
            setError(field, { type: "server", message: msg });
          }
        }
      } else {
        setError("root", { message: "Sign up failed. Please try again." });
      }
    }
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
          Sign up or{" "}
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
          <AnimatePresence>
            {(errors.root || googleError) && (
              <motion.p
                key="signup-error"
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.2, ease: "easeOut" }}
                className="text-red-500 text-sm text-center"
                role="alert"
              >
                {errors.root?.message || googleError}
              </motion.p>
            )}
          </AnimatePresence>

          {/* Social Auth Row at the beginning of the block */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <GoogleAuthButton
              label="Google"
              ariaLabel="Sign up with Google"
              onError={setGoogleError}
              disabled
            />
            <GitHubAuthButton
              label="GitHub"
              ariaLabel="Sign up with GitHub"
              onError={setGoogleError}
              disabled
            />
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>

          {/* Merged Full name */}
          <div>
            <label htmlFor="full_name" className={labelClass}>
              Full name
            </label>
            <input
              id="full_name"
              {...register("full_name", {
                required: "Full name is required",
                validate: validateFullName,
              })}
              autoComplete="name"
              className={inputClass}
              placeholder="e.g. Alex Cohen"
            />
            {errors.full_name && (
              <p className="text-red-500 text-xs mt-1.5" role="alert">
                {errors.full_name.message}
              </p>
            )}
          </div>

          {/* Email */}
          <div>
            <label htmlFor="email" className={labelClass}>
              Email
            </label>
            <input
              id="email"
              {...register("email", {
                required: "Email is required",
                pattern: {
                  value: /^\S+@\S+\.\S+$/,
                  message: "Invalid email format",
                },
              })}
              type="email"
              autoComplete="email"
              className={inputClass}
              placeholder="you@example.com"
            />
            {errors.email && (
              <p className="text-red-500 text-xs mt-1.5" role="alert">
                {errors.email.message}
              </p>
            )}
          </div>

          {/* Password + Generate */}
          <div>
            <div className="flex items-center justify-between">
              <label htmlFor="password" className={labelClass}>
                Password
              </label>
              <div className="flex items-center gap-2">
                {passwordValue && (
                  <button
                    type="button"
                    onClick={handleCopyPassword}
                    className={`inline-flex items-center gap-1 text-xs font-medium transition-colors ${
                      isDark ? "text-gray-400 hover:text-white" : "text-slate-500 hover:text-slate-900"
                    }`}
                  >
                    {copied ? <Check size={13} className="text-emerald-500" /> : <Copy size={13} />}
                    {copied ? "Copied" : "Copy"}
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleGeneratePassword}
                  className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-lg transition-colors ${
                    isDark
                      ? "bg-white/5 text-gray-300 hover:text-white"
                      : "bg-slate-100 text-slate-700"
                  }`}
                >
                  <Wand2 size={12} />
                  Generate
                </button>
              </div>
            </div>

            <div className="relative mt-1">
              <input
                id="password"
                {...register("password", {
                  required: "Password is required",
                  minLength: { value: 6, message: "Password must be at least 6 characters" },
                  validate: validatePasswordLength,
                })}
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                className={`${inputBaseClass} pr-11 ${showPassword ? "" : "password-mask-dots"}`}
                placeholder="Minimum 6 chars"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className={`absolute right-3.5 top-1/2 -translate-y-1/2 flex items-center justify-center transition-colors ${
                  isDark ? "text-gray-500 hover:text-white" : "text-gray-400 hover:text-gray-700"
                }`}
              >
                {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
              </button>
            </div>

            {errors.password ? (
              <p className="text-red-500 text-xs mt-1.5" role="alert">
                {errors.password.message}
              </p>
            ) : passwordValue.length > 0 && passwordValue.length < 6 ? (
              <p className="text-amber-500 text-xs mt-1.5">
                {6 - passwordValue.length} more character{6 - passwordValue.length === 1 ? "" : "s"} needed
              </p>
            ) : null}
          </div>

          <TurnstileWidget onVerify={setTurnstileToken} />

          {/* Submit */}
          <div className="pt-2">
            <button
              type="submit"
              disabled={isSubmitting}
              className="hero-cta-primary w-full py-3.5 px-5 rounded-xl text-base font-semibold text-white transition-all duration-200 disabled:opacity-60"
            >
              <span>{isSubmitting ? "Signing up..." : "Create account"}</span>
            </button>
          </div>

          {/* Login link */}
          <p className={`!mt-3 text-center text-sm ${isDark ? "text-gray-400" : "text-gray-500"}`}>
            Already have an account?{" "}
            <Link to="/login" className="font-semibold text-red-500 hover:text-red-400">
              Log in
            </Link>
          </p>
          </form>
        </div>
      </div>
    </section>
  );
};

export default SignUp;
