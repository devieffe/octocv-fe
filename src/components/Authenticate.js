import React from "react";
import { useNavigate } from "react-router-dom";
import { useTheme } from "../context/ThemeContext";
import AuthCardBackground from "./AuthCardBackground";

const Authenticate = () => {
  const navigate = useNavigate();
  const { theme } = useTheme();
  const isDark = theme === "dark";

  return (
    <section
      className={`min-h-screen flex flex-col items-center justify-center px-6 pt-24 pb-12 text-center ${
        isDark ? "bg-slate-900 text-white" : "bg-white text-slate-900"
      }`}
    >
      <div
        className={`auth-dot-card max-w-md w-full rounded-2xl p-8 space-y-5 ${
          isDark ? "bg-slate-950" : "bg-slate-100"
        }`}
      >
        <AuthCardBackground isDark={isDark} />
        <h1 className="text-2xl font-bold">Please Sign In</h1>
        <p className={`text-sm ${isDark ? "text-gray-400" : "text-slate-600"}`}>
          Sign in to your account to access your dashboard, assessments, and CV Maker.
        </p>
        <button
          type="button"
          onClick={() => navigate("/login")}
          className="w-full rounded-xl bg-red-600 hover:bg-red-500 text-white py-2.5 text-sm font-semibold transition"
        >
          Go to Login
        </button>
      </div>
    </section>
  );
};

export default Authenticate;
