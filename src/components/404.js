import React from "react";
import { Link } from "react-router-dom";
import { useTheme } from "../context/ThemeContext";

const NotFound = () => {
  const { theme } = useTheme();
  const isDark = theme === "dark";

  return (
    <section
      className={`min-h-screen flex flex-col items-center justify-center px-6 text-center ${
        isDark ? "bg-slate-950 text-white" : "bg-slate-50 text-slate-900"
      }`}
    >
      <div className="max-w-md space-y-4">
        <p className="text-sm font-bold uppercase tracking-widest text-red-500">404</p>
        <h1 className="text-3xl font-black tracking-tight">Page Not Found</h1>
        <p className={`text-sm ${isDark ? "text-gray-400" : "text-slate-600"}`}>
          The page you are looking for does not exist or has been moved.
        </p>
        <Link
          to="/"
          className="inline-flex items-center justify-center rounded-xl bg-red-600 hover:bg-red-500 px-5 py-2.5 text-sm font-semibold text-white transition"
        >
          Back to Home
        </Link>
      </div>
    </section>
  );
};

export default NotFound;
