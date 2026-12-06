import React, { useState, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { useSelector } from "react-redux";
import { Sun, Moon } from "lucide-react";
import { useTheme } from "../context/ThemeContext";
import { selectDashboardPath, selectIsAuthenticated } from "../slices/authSlice";

const AuthTopBar = () => {
  const [scrolled, setScrolled] = useState(false);
  const { theme, toggleTheme } = useTheme();
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const dashboardPath = useSelector(selectDashboardPath);
  const isDark = theme === "dark";
  const { pathname } = useLocation();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const headerBgClass = isDark ? "bg-slate-900" : "bg-white";
  const headerShadowClass = scrolled ? (isDark ? "shadow-lg" : "shadow-md") : "";

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-40 transition-shadow duration-300 ${headerBgClass} ${headerShadowClass}`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full flex items-center justify-between h-16">
        <Link
          to="/"
          aria-label="OctoCV — home"
          className={`text-[1.65rem] font-black tracking-tight ${
            isDark ? "text-white" : "text-slate-900"
          }`}
        >
          Octo<span className="text-red-500">CV</span>
        </Link>

        <div className="flex items-center gap-[10px]">
          {isAuthenticated ? (
            <Link
              to={dashboardPath}
              className="w-28 h-9 inline-flex items-center justify-center text-[0.95rem] font-semibold bg-transparent hover:bg-red-500/10 text-red-500 border-2 border-red-500 rounded-xl transition-colors"
            >
              Dashboard
            </Link>
          ) : pathname === "/login" ? (
            <Link
              to="/signup"
              className="w-28 h-9 inline-flex items-center justify-center text-[0.95rem] font-semibold bg-transparent hover:bg-red-500/10 text-red-500 border-2 border-red-500 rounded-xl transition-colors"
            >
              Sign up
            </Link>
          ) : (
            <Link
              to="/login"
              className="w-28 h-9 inline-flex items-center justify-center text-[0.95rem] font-semibold bg-transparent hover:bg-red-500/10 text-red-500 border-2 border-red-500 rounded-xl transition-colors"
            >
              Sign in
            </Link>
          )}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
            className={`w-9 h-9 rounded-xl flex items-center justify-center transition-colors ${
              isDark
                ? "bg-white/5 hover:bg-white/10 text-gray-300 hover:text-white"
                : "bg-slate-900/[0.04] hover:bg-slate-900/[0.08] text-slate-600 hover:text-slate-900"
            }`}
          >
            {isDark ? (
              <Sun size={18} strokeWidth={2.5} aria-hidden="true" />
            ) : (
              <Moon size={18} strokeWidth={2.5} aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
};

export default AuthTopBar;
