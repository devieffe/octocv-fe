import React from "react";
import { Monitor, ArrowUpRight } from "lucide-react";
import { useTheme } from "../../context/ThemeContext";

const CareerStepCard = ({ step, onClick }) => {
  const { theme } = useTheme();
  const isDark = theme === "dark";

  return (
    <button
      type="button"
      onClick={onClick}
      className={`text-left group rounded-2xl p-6 transition-all hover:-translate-y-0.5 ${
        isDark
          ? "bg-slate-950 hover:bg-slate-950/80"
          : "bg-slate-100 hover:bg-slate-200/70"
      }`}
    >
      <div className="flex items-start justify-between gap-3 mb-4">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${
              isDark
                ? "bg-red-500/15 text-red-400"
                : "bg-red-500/10 text-red-500"
            }`}
          >
            <Monitor className="w-7 h-7" />
          </div>
          <div className="min-w-0">
            <h3 className="text-base font-bold truncate">{step.stage_title}</h3>
            <span
              className={`inline-block text-xs font-medium mt-0.5 ${
                isDark ? "text-gray-400" : "text-slate-500"
              }`}
            >
              {step.years_from}–{step.years_to} yrs experience
            </span>
          </div>
        </div>
        <ArrowUpRight
          className={`w-4 h-4 shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 ${
            isDark ? "text-gray-500 group-hover:text-white" : "text-slate-400 group-hover:text-slate-900"
          }`}
        />
      </div>

      <p className={`text-sm leading-relaxed line-clamp-3 ${isDark ? "text-gray-400" : "text-slate-600"}`}>
        {step.goal}
      </p>
    </button>
  );
};

export default CareerStepCard;
