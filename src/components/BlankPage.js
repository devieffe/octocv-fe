import React from "react";
import { useTheme } from "../context/ThemeContext";

const BlankPage = () => {
  const { theme } = useTheme();
  const isDark = theme === "dark";

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div
        className={`rounded-2xl p-8 ${
          isDark ? "bg-slate-950" : "bg-slate-100"
        }`}
      >
        <h1 className="text-xl font-bold mb-2">Workspace</h1>
        <p className={`text-sm ${isDark ? "text-gray-400" : "text-slate-600"}`}>
          Select a section from the sidebar to get started.
        </p>
      </div>
    </div>
  );
};

export default BlankPage;
