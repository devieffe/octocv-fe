import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { useSelector } from "react-redux";
import { publicApi } from "../../api/axiosInstance";
import CareerStepCard from "./CareerStepCard";
import CareerModal from "./CareerModal";
import DashboardDialog from "../DashboardDialog";
import { useTheme } from "../../context/ThemeContext";
import { getApiErrorMessage } from "../../utils/apiError";

const CareerPath = () => {
  const isAuthenticated = useSelector((state) => state.auth.isAuthenticated);
  const { theme } = useTheme();
  const isDark = theme === "dark";

  const [careerTitles, setCareerTitles] = useState([]);
  const [selectedPath, setSelectedPath] = useState("");
  const [careerSteps, setCareerSteps] = useState([]);
  const [selectedStep, setSelectedStep] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    publicApi
      .get("/api/career/")
      .then((res) => {
        if (!active) return;
        const paths = (res.data || []).map((item) => item.job_title);
        setCareerTitles(paths);
        if (paths.length > 0) setSelectedPath(paths[0]);
      })
      .catch((err) => {
        if (active) setError(getApiErrorMessage(err, "Could not load career paths."));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedPath) return;
    let active = true;
    setError("");
    publicApi
      .post("/api/career-map/", { job_title: selectedPath })
      .then((res) => {
        if (!active) return;
        setCareerSteps(
          (res.data || []).map((step) => ({
            stage_number: step.stage_number,
            stage_title: step.stage_title,
            years_from: step.years_from,
            years_to: step.years_to,
            goal: step.goal,
            skills: step.skills,
            capabilities: step.capabilities,
            job_titles: step.job_titles,
            learning_paths: step.learning_paths,
            recommended_projects: step.recommended_projects,
          }))
        );
      })
      .catch((err) => {
        if (active) {
          setCareerSteps([]);
          setError(getApiErrorMessage(err, "Failed to load career map data."));
        }
      });
    return () => {
      active = false;
    };
  }, [selectedPath]);

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div>
        <h1 className="text-3xl font-black tracking-tight">Career paths</h1>
      </div>

      <section className="flex flex-wrap gap-2 pb-3">
        {careerTitles.map((title) => {
          const active = title === selectedPath;
          return (
            <button
              key={title}
              type="button"
              aria-pressed={active}
              onClick={() => setSelectedPath(title)}
              className={`cv-choice rounded-full px-3.5 py-1.5 text-sm font-semibold transition-colors ${
                active
                  ? "bg-red-500 text-white"
                  : isDark
                    ? "bg-transparent text-gray-200 hover:bg-white/10"
                    : "bg-white text-slate-800 hover:bg-slate-50"
              }`}
            >
              {title}
            </button>
          );
        })}
      </section>

      <DashboardDialog notice={error ? { type: "error", title: "Couldn’t load career paths", text: error } : null} onClose={() => setError("")} />

      {loading ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((n) => (
            <div
              key={n}
              className={`h-40 rounded-2xl animate-pulse ${
                isDark ? "bg-slate-950" : "bg-slate-100"
              }`}
            />
          ))}
        </div>
      ) : (
        <section className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {careerSteps.map((step, idx) => (
            <CareerStepCard
              key={step.stage_number ?? idx}
              step={step}
              index={idx}
              onClick={() => setSelectedStep(step)}
            />
          ))}
        </section>
      )}

      <CareerModal step={selectedStep} onClose={() => setSelectedStep(null)} />

      <section
        className={`!mt-10 rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 ${
          isDark
            ? "bg-red-500/10"
            : "bg-red-50"
        }`}
      >
        <div>
          <h2 className="text-xl font-bold">Ready to build your CV for this path?</h2>
          <p className={`text-sm mt-0.5 ${isDark ? "text-gray-400" : "text-slate-600"}`}>
            {isAuthenticated
              ? "Head to CV Maker to create a formatted DOCX or PDF CV for this role."
              : "Create a free account or log in to build a formatted DOCX or PDF CV."}
          </p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          {isAuthenticated ? (
            <Link
              to="/make"
              className="rounded-xl bg-red-600 hover:bg-red-500 px-4 py-2 text-sm font-semibold text-white transition"
            >
              Open CV Maker
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
                  isDark
                    ? "bg-white/10 text-gray-200 hover:bg-white/15"
                    : "bg-white text-slate-700 hover:bg-slate-200/70"
                }`}
              >
                Log in
              </Link>
              <Link
                to="/signup"
                className="rounded-xl bg-red-600 hover:bg-red-500 px-4 py-2 text-sm font-semibold text-white transition"
              >
                Sign up
              </Link>
            </>
          )}
        </div>
      </section>
    </div>
  );
};

export default CareerPath;
