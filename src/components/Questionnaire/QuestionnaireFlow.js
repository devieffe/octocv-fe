import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import axiosInstance from "../../api/axiosInstance";
import MotivationSurvey from "./MotivationalSurvey";
import ComputerLiteracyTest from "./ComputerLiteracyTest";
import ProblemSolvingTest from "./ProblemSolvingTest";
import { useTheme } from "../../context/ThemeContext";
import { Check } from "lucide-react";

const STEPS = ["Motivation", "Computer Literacy", "Problem Solving"];

const QuestionnaireFlow = () => {
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const { theme } = useTheme();
  const isDark = theme === "dark";

  useEffect(() => {
    let active = true;
    axiosInstance
      .get("/api/passed-tests/")
      .then((res) => {
        if (!active) return;
        const nextStatus = res.data?.response || [];
        setStatus(nextStatus);
        if (nextStatus.length > 0 && nextStatus.every(Boolean)) {
          navigate("/user", { replace: true });
        }
      })
      .catch(() => {
        if (active) setStatus([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [navigate]);

  const updateStatus = async () => {
    try {
      const res = await axiosInstance.get("/api/passed-tests/");
      const newStatus = res.data?.response || [];
      setStatus(newStatus);
      if (newStatus.length > 0 && newStatus.every(Boolean)) {
        navigate("/user");
      }
    } catch (err) {
      console.error("Error refreshing status", err);
    }
  };

  if (loading) {
    return (
      <div className={`text-center py-16 text-sm ${isDark ? "text-gray-400" : "text-slate-600"}`}>
        Loading assessments...
      </div>
    );
  }

  if (!Array.isArray(status) || status.length === 0) {
    return (
      <div className={`text-center py-16 text-sm ${isDark ? "text-red-400" : "text-red-600"}`}>
        Unable to load assessments right now.
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-8rem)] flex flex-col items-center justify-center gap-6 py-4">
      {/* Step Indicators */}
      <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-4">
        {STEPS.map((label, idx) => {
          const done = Boolean(status[idx]);
          const active = !done && status.slice(0, idx).every(Boolean);
          return (
            <div
              key={label}
              className={`flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold ${
                done
                  ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-500"
                  : active
                    ? isDark
                      ? "bg-white text-slate-950 border-white"
                      : "bg-slate-900 text-white border-slate-900"
                    : isDark
                      ? "bg-white/5 border-white/10 text-gray-400"
                      : "bg-white border-slate-200 text-slate-500"
              }`}
            >
              {done ? <Check className="w-3.5 h-3.5" /> : <span>{idx + 1}.</span>}
              <span>{label}</span>
            </div>
          );
        })}
      </div>

      {!status[0] && <MotivationSurvey onComplete={updateStatus} />}
      {status[0] && !status[1] && <ComputerLiteracyTest onComplete={updateStatus} />}
      {status[0] && status[1] && !status[2] && <ProblemSolvingTest onComplete={updateStatus} />}
    </div>
  );
};

export default QuestionnaireFlow;
