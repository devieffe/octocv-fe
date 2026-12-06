import React, { useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, CheckCircle, Sparkles } from "lucide-react";
import { useTheme } from "../../context/ThemeContext";

const CareerModal = ({ step, onClose }) => {
  const { theme } = useTheme();
  const isDark = theme === "dark";

  useEffect(() => {
    if (!step) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [step, onClose]);

  return (
    <AnimatePresence>
      {step && (
        <motion.div
          className="fixed inset-0 !mt-0 z-50 bg-black/60 backdrop-blur-sm flex justify-center items-center p-4 sm:p-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          aria-modal="true"
          role="dialog"
          aria-labelledby="career-modal-title"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.2 }}
            onClick={(e) => e.stopPropagation()}
            className={`relative w-full max-w-3xl max-h-[88vh] overflow-hidden rounded-2xl shadow-2xl flex flex-col ${
              isDark
                ? "bg-slate-900 text-white"
                : "bg-white text-slate-900"
            }`}
          >
            <header
              className={`sticky top-0 z-10 px-6 py-4 flex items-center justify-between ${
                isDark ? "bg-slate-900" : "bg-white"
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <Sparkles className={`w-5 h-5 shrink-0 ${isDark ? "text-gray-300" : "text-slate-700"}`} />
                <h2 id="career-modal-title" className="text-lg font-bold truncate">
                  {step.stage_title}
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                className={`p-1.5 rounded-lg transition ${
                  isDark ? "text-gray-400 hover:text-white hover:bg-white/10" : "text-slate-400 hover:text-slate-900 hover:bg-slate-100"
                }`}
                aria-label="Close modal"
              >
                <X size={20} />
              </button>
            </header>

            <div className="px-6 py-6 overflow-y-auto text-sm space-y-8 flex-1">
              <section
                className={`rounded-xl p-4 ${
                  isDark ? "bg-red-500/10" : "bg-red-50"
                }`}
              >
                <h3 className={`text-xs font-semibold uppercase tracking-wider mb-1.5 ${isDark ? "text-red-400" : "text-red-600"}`}>
                  Mission Goal
                </h3>
                <p className={`leading-relaxed ${isDark ? "text-gray-200" : "text-slate-700"}`}>
                  {step.goal}
                </p>
              </section>

              {step.skills?.length > 0 && (
                <section>
                  <h4 className={`text-xs font-semibold uppercase tracking-wider mb-2.5 ${isDark ? "text-gray-400" : "text-slate-500"}`}>
                    Skills to Master
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {step.skills.map((skill, i) => (
                      <span
                        key={i}
                        className={`text-xs font-medium px-3 py-1 rounded-full border ${
                          isDark
                            ? "bg-white/5 border-white/10 text-gray-200"
                            : "bg-slate-100 border-slate-200 text-slate-700"
                        }`}
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                </section>
              )}

              <section className="grid sm:grid-cols-2 gap-4">
                <StatCard title="Capabilities" items={step.capabilities} isDark={isDark} />
                <StatCard title="Job Titles" items={step.job_titles} isDark={isDark} />
              </section>

              {step.learning_paths?.length > 0 && (
                <section>
                  <h4 className={`text-xs font-semibold uppercase tracking-wider mb-2.5 ${isDark ? "text-gray-400" : "text-slate-500"}`}>
                    Suggested Learning Paths
                  </h4>
                  <ul className="space-y-2">
                    {step.learning_paths.map((path, i) => (
                      <li key={i} className={`flex items-center gap-2 text-sm ${isDark ? "text-gray-300" : "text-slate-700"}`}>
                        <CheckCircle className="text-emerald-500 w-4 h-4 shrink-0" />
                        <span>{path}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {step.recommended_projects?.length > 0 && (
                <section>
                  <h4 className={`text-xs font-semibold uppercase tracking-wider mb-2.5 ${isDark ? "text-gray-400" : "text-slate-500"}`}>
                    Recommended Projects
                  </h4>
                  <ul className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {step.recommended_projects.map((proj, i) => (
                      <li
                        key={i}
                        title={proj}
                        className={`px-4 py-2.5 rounded-xl text-sm whitespace-nowrap truncate text-center ${
                          isDark
                            ? "bg-white/5 text-gray-300"
                            : "bg-slate-50 text-slate-700"
                        }`}
                      >
                        {proj}
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

const StatCard = ({ title, items, isDark }) => {
  if (!items || items.length === 0) return null;
  return (
    <section
      className={`rounded-xl p-4 ${
        isDark ? "bg-white/5" : "bg-slate-50"
      }`}
    >
      <h4 className={`text-xs font-semibold uppercase tracking-wider mb-2 ${isDark ? "text-gray-400" : "text-slate-500"}`}>
        {title}
      </h4>
      <ul className={`space-y-1 text-sm list-disc list-inside ${isDark ? "text-gray-300" : "text-slate-700"}`}>
        {items.map((item, i) => (
          <li key={i}>{item}</li>
        ))}
      </ul>
    </section>
  );
};

export default CareerModal;
