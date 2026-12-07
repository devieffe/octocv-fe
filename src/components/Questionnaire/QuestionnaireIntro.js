import React from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, ClipboardCheck } from "lucide-react";
import { useTheme } from "../../context/ThemeContext";

const QuestionnaireIntro = () => {
  const navigate = useNavigate();
  const { theme } = useTheme();
  const isDark = theme === "dark";

  return (
    <div className="min-h-[calc(100vh-8rem)] flex items-center justify-center px-4">
      <div
        className={`max-w-lg w-full rounded-2xl p-8 text-center space-y-6 ${
          isDark
            ? "bg-slate-950"
            : "bg-slate-100"
        }`}
      >
        <div
          className={`w-12 h-12 rounded-2xl border mx-auto flex items-center justify-center ${
            isDark
              ? "bg-white/5 border-white/10 text-gray-200"
              : "bg-slate-100 border-slate-200 text-slate-700"
          }`}
        >
          <ClipboardCheck className="w-6 h-6" />
        </div>

        <div className="space-y-2">
          <h1 className="text-2xl font-black tracking-tight">Welcome to OctoCV</h1>
          <p className={`text-sm leading-relaxed ${isDark ? "text-gray-400" : "text-slate-600"}`}>
            Answer three short assessments covering motivation, computer literacy, and
            problem-solving to unlock your tailored CV generator.
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate("/questionnaire")}
          className="hero-cta-primary w-full inline-flex items-center justify-center gap-2 rounded-xl text-white py-3.5 text-base font-semibold transition-opacity"
        >
          <span>Start Assessments</span>
          <ArrowRight className="w-7 h-7" />
        </button>
      </div>
    </div>
  );
};

export default QuestionnaireIntro;
