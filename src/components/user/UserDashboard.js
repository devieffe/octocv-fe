import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Compass,
  ArrowLeft,
  ArrowRight,
  FileText,
  Settings,
  CheckCircle2,
  ClipboardCheck,
} from "lucide-react";
import { Link } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import axiosInstance from "../../api/axiosInstance";
import { updateUser } from "../../slices/authSlice";
import { useTheme } from "../../context/ThemeContext";

const variants = {
  enter: (direction) => ({
    x: direction > 0 ? 60 : -60,
    opacity: 0,
    position: "absolute",
  }),
  center: {
    x: 0,
    opacity: 1,
    position: "relative",
    transition: { duration: 0.35, ease: "easeOut" },
  },
  exit: (direction) => ({
    x: direction > 0 ? -60 : 60,
    opacity: 0,
    position: "absolute",
    transition: { duration: 0.25, ease: "easeIn" },
  }),
};

export default function UserDashboard() {
  const dispatch = useDispatch();
  const user = useSelector((state) => state.auth.user);
  const { theme } = useTheme();
  const isDark = theme === "dark";

  const [careerTitles, setCareerTitles] = useState([]);
  const [selectedJob, setSelectedJob] = useState("Full Stack Developer");
  const [careerStages, setCareerStages] = useState([]);
  const [currentStage, setCurrentStage] = useState(0);
  const [direction, setDirection] = useState(0);
  const [isAnimating, setIsAnimating] = useState(false);
  const [passedTests, setPassedTests] = useState(null);

  useEffect(() => {
    let active = true;

    axiosInstance
      .get("/api/profile/show/")
      .then((res) => {
        if (active && res.data?.user_info) {
          dispatch(updateUser(res.data.user_info));
        }
      })
      .catch(() => {});

    axiosInstance
      .get("/api/passed-tests/")
      .then((res) => {
        if (active && Array.isArray(res.data?.response)) {
          setPassedTests(res.data.response);
        }
      })
      .catch(() => {});

    axiosInstance
      .get("/api/career/")
      .then((res) => {
        if (active && Array.isArray(res.data) && res.data.length > 0) {
          const titles = res.data.map((c) => c.job_title);
          setCareerTitles(titles);
          setSelectedJob((prev) => (titles.includes(prev) ? prev : titles[0]));
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [dispatch]);

  useEffect(() => {
    if (!selectedJob) return;
    let active = true;
    axiosInstance
      .post("/api/career-map/", { job_title: selectedJob })
      .then((res) => {
        if (active) {
          setCareerStages(res.data || []);
          setCurrentStage(0);
        }
      })
      .catch(() => {
        if (active) setCareerStages([]);
      });
    return () => {
      active = false;
    };
  }, [selectedJob]);

  const goPrev = () => {
    if (isAnimating || careerStages.length === 0) return;
    setDirection(-1);
    setIsAnimating(true);
    setCurrentStage((prev) => (prev === 0 ? careerStages.length - 1 : prev - 1));
  };

  const goNext = () => {
    if (isAnimating || careerStages.length === 0) return;
    setDirection(1);
    setIsAnimating(true);
    setCurrentStage((prev) => (prev === careerStages.length - 1 ? 0 : prev + 1));
  };

  const assessmentStatus = passedTests || [
    user?.motivation_grade, user?.computer_literacy_grade, user?.problem_solving_grade,
  ].map((grade) => grade != null);
  const completedCount = assessmentStatus.filter(Boolean).length;
  const allPassed = completedCount === 3;

  const cardClass = isDark
    ? "dashboard-card bg-slate-950"
    : "dashboard-card bg-slate-100";
  const mutedText = isDark ? "text-gray-400" : "text-slate-600";
  const secondaryBtn = isDark
    ? "bg-white/10 hover:bg-white/15 text-gray-200"
    : "bg-white hover:bg-slate-200 text-slate-800";

  return (
    <div className="max-w-5xl mx-auto space-y-6 sm:space-y-8">
      <div className="dashboard-card flex flex-col sm:flex-row sm:items-end sm:justify-between gap-6 bg-red-500/10 p-6 sm:p-8">
        <div className="min-w-0">
          <h1 className="dashboard-heading break-words text-3xl sm:text-4xl font-black">
            Welcome back,{" "}
            <span>{user?.first_name || user?.email || "there"}</span>
          </h1>
          <p className="dashboard-muted mt-3 max-w-xl text-sm leading-relaxed">
            {allPassed ? "Build a CV tailored to your next role." : "Complete your assessments to unlock tailored CVs."}
          </p>
        </div>

        <Link
          to={allPassed ? "/make" : "/onboarding"}
          className="dashboard-button dashboard-primary shrink-0"
        >
          {allPassed ? <FileText size={16} aria-hidden="true" /> : <ClipboardCheck size={16} aria-hidden="true" />}
          {allPassed ? "Create a CV" : "Continue assessments"}
        </Link>
      </div>

      {/* Career Journey */}
      <section className={`relative p-6 sm:p-8 overflow-hidden ${cardClass}`}>
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-3">
            <div
              className={`w-9 h-9 rounded-xl border flex items-center justify-center ${
                isDark
                  ? "bg-white/5 border-white/10 text-slate-200"
                  : "bg-white text-slate-700"
              }`}
            >
              <Compass className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-xl font-bold">Your career journey</h2>
            </div>
          </div>

          {careerTitles.length > 0 && (
            <select
              value={selectedJob}
              onChange={(e) => setSelectedJob(e.target.value)}
              aria-label="Select career path"
              className={`max-w-full rounded-xl px-4 py-2 text-sm font-medium ${
                isDark
                  ? "bg-white/10 text-gray-200"
                  : "bg-white text-slate-700"
              }`}
            >
              {careerTitles.map((title) => (
                <option key={title} value={title}>
                  {title}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="relative min-h-[150px] px-10 flex items-center justify-center">
          <AnimatePresence
            initial={false}
            custom={direction}
            onExitComplete={() => setIsAnimating(false)}
          >
            {careerStages.length > 0 ? (
              <motion.div
                key={`${selectedJob}-${careerStages[currentStage].stage_number}`}
                custom={direction}
                variants={variants}
                initial="enter"
                animate="center"
                exit="exit"
                className="text-center w-full"
              >
                <span
                  className={`inline-block text-xs font-semibold px-3 py-1 rounded-full mb-3 ${
                    isDark
                      ? "bg-white/5 text-gray-300 border border-white/10"
                      : "bg-white text-slate-600"
                  }`}
                >
                  Stage {careerStages[currentStage].stage_number} •{" "}
                  {careerStages[currentStage].years_from}–
                  {careerStages[currentStage].years_to} yrs
                </span>
                <h3 className="text-lg font-bold mb-1.5">
                  {careerStages[currentStage].stage_title}
                </h3>
                <p className={`text-sm mb-4 max-w-xl mx-auto ${mutedText}`}>
                  {careerStages[currentStage].goal}
                </p>
                <div className="flex justify-center flex-wrap gap-2">
                  {(careerStages[currentStage].skills || [])
                    .slice(0, 5)
                    .map((skill, idx) => (
                      <span
                        key={idx}
                        className={`text-xs font-medium px-3 py-1 rounded-full border ${
                          isDark
                            ? "bg-white/5 border-white/10 text-gray-300"
                            : "bg-slate-50 border-slate-200 text-slate-700"
                        }`}
                      >
                        {skill}
                      </span>
                    ))}
                </div>
              </motion.div>
            ) : (
              <p className={`text-sm ${mutedText}`}>
                No career stages loaded for this track yet.
              </p>
            )}
          </AnimatePresence>

          <button
            type="button"
            onClick={goPrev}
            disabled={isAnimating || careerStages.length <= 1}
            aria-label="Previous stage"
            className={`absolute left-0 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full border flex items-center justify-center transition disabled:opacity-30 ${secondaryBtn}`}
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={goNext}
            disabled={isAnimating || careerStages.length <= 1}
            aria-label="Next stage"
            className={`absolute right-0 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full border flex items-center justify-center transition disabled:opacity-30 ${secondaryBtn}`}
          >
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {careerStages.length > 1 && (
          <div className="flex justify-center gap-1.5 mt-5">
            {careerStages.map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  if (isAnimating || idx === currentStage) return;
                  setDirection(idx > currentStage ? 1 : -1);
                  setIsAnimating(true);
                  setCurrentStage(idx);
                }}
                className={`h-1.5 rounded-full transition-all ${
                  currentStage === idx
                    ? isDark
                      ? "w-6 bg-white"
                      : "w-6 bg-slate-900"
                    : isDark
                      ? "w-1.5 bg-white/20"
                      : "w-1.5 bg-slate-300"
                }`}
                aria-label={`Stage ${idx + 1}`}
              />
            ))}
          </div>
        )}
      </section>

      <div className="grid gap-5 sm:grid-cols-2">
        <section className={`${cardClass} space-y-4 p-5 sm:p-6`}>
          <h2 className="text-lg font-bold">Assessments</h2>
          <ul className="space-y-2">
            {["Motivation", "Computer literacy", "Problem solving"].map((label, index) => (
              <li key={label} className="dashboard-inset flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-sm">
                <span>{label}</span>
                <span className="dashboard-muted flex items-center gap-1.5 text-xs">
                  {assessmentStatus[index] && <CheckCircle2 size={14} aria-hidden="true" />}
                  {assessmentStatus[index] ? "Complete" : "Pending"}
                </span>
              </li>
            ))}
          </ul>
        </section>
        <section className={`${cardClass} space-y-4 p-5 sm:p-6`}>
          <h2 className="text-lg font-bold">Quick links</h2>
          <div className="grid gap-2">
            <Link to="/careerpath" className="dashboard-button dashboard-quiet !justify-start">
              <Compass size={16} aria-hidden="true" /> Career paths
            </Link>
            <Link to="/settings" className="dashboard-button dashboard-quiet !justify-start">
              <Settings size={16} aria-hidden="true" /> Account settings
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
