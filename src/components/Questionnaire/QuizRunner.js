import React, { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { motion, AnimatePresence } from "framer-motion";
import { CheckCircle2 } from "lucide-react";
import DashboardDialog from "../DashboardDialog";
import { answerQuestion } from "../../slices/questionnaireSlice";
import axiosInstance from "../../api/axiosInstance";
import { useTheme } from "../../context/ThemeContext";
import { getApiErrorMessage } from "../../utils/apiError";

const fadeIn = {
  initial: { opacity: 0, y: 16 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -16 },
  transition: { duration: 0.25 },
};

const QuizRunner = ({ quizId, title, endpoint, formatResponses, onComplete }) => {
  const dispatch = useDispatch();
  const { theme } = useTheme();
  const isDark = theme === "dark";

  const quiz = useSelector((state) => state.questionnaire.quizzes[quizId]);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");

  if (!quiz || !quiz.questions || quiz.questions.length === 0) {
    return (
      <div className={`text-center py-10 text-sm ${isDark ? "text-gray-400" : "text-slate-600"}`}>
        Loading {title.toLowerCase()}...
      </div>
    );
  }

  const { questions, currentQuestionIndex, completed, answers } = quiz;
  const currentQuestion = questions[currentQuestionIndex];
  const progressPct = completed
    ? 100
    : Math.round((currentQuestionIndex / questions.length) * 100);

  const handleAnswerClick = (optionKey) => {
    if (completed || !currentQuestion) return;
    const answerIndex = currentQuestion.options.indexOf(optionKey);
    if (answerIndex === -1) return;
    setError("");
    dispatch(answerQuestion({ quizId, answer: answerIndex }));
  };

  const handleSubmit = async () => {
    if (submitting || submitted || !completed) return;
    setError("");
    setSubmitting(true);

    try {
      const responses = formatResponses(answers, questions);
      await axiosInstance.post(endpoint, { responses });
      setSubmitted(true);
      if (onComplete) onComplete();
    } catch (err) {
      if (err.response?.status === 403) {
        setSubmitted(true);
        if (onComplete) onComplete();
        return;
      }
      setError(getApiErrorMessage(err, "Could not submit your answers. Please try again."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className={`w-full max-w-xl rounded-2xl p-6 sm:p-8 ${
        isDark
          ? "bg-slate-950"
          : "bg-slate-100"
      }`}
    >
      <div className="mb-6">
        <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider mb-2">
          <span className={isDark ? "text-gray-400" : "text-slate-500"}>{title}</span>
          <span className={isDark ? "text-gray-400" : "text-slate-500"}>
            {completed
              ? `${questions.length} / ${questions.length}`
              : `${currentQuestionIndex + 1} / ${questions.length}`}
          </span>
        </div>
        <div className={`h-1.5 w-full rounded-full overflow-hidden ${isDark ? "bg-white/10" : "bg-slate-100"}`}>
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              isDark ? "bg-white" : "bg-slate-900"
            }`}
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      <AnimatePresence mode="wait">
        {!completed && currentQuestion ? (
          <motion.div key={currentQuestionIndex} {...fadeIn} className="space-y-6">
            <h2 className="text-lg font-bold leading-snug">{currentQuestion.text}</h2>

            <div className="space-y-3">
              {currentQuestion.options.map((optionKey) => {
                const optionText = currentQuestion.optionMap?.[optionKey] ?? optionKey;
                const isSelected =
                  answers[currentQuestionIndex]?.answer ===
                  currentQuestion.options.indexOf(optionKey);

                return (
                  <motion.button
                    key={optionKey}
                    type="button"
                    whileHover={{ scale: 1.01 }}
                    whileTap={{ scale: 0.99 }}
                    onClick={() => handleAnswerClick(optionKey)}
                    className={`w-full text-left py-3 px-4 border rounded-xl text-sm font-medium transition ${
                      isSelected
                        ? isDark
                          ? "bg-white/15 border-white/40 text-white"
                          : "bg-slate-900 border-slate-900 text-white"
                        : isDark
                          ? "bg-white/[0.03] border-white/10 text-gray-200 hover:bg-white/10 hover:border-white/25"
                          : "bg-slate-50 border-slate-200 text-slate-800 hover:bg-slate-100 hover:border-slate-300"
                    }`}
                  >
                    {optionText}
                  </motion.button>
                );
              })}
            </div>
          </motion.div>
        ) : (
          <motion.div key="completed" {...fadeIn} className="space-y-5 text-center py-2">
            <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
            <div>
              <h2 className="text-xl font-bold mb-1">
                {title} Complete
              </h2>
              <p className={`text-sm ${isDark ? "text-gray-400" : "text-slate-600"}`}>
                Submit your responses to continue to the next step.
              </p>
            </div>

            <DashboardDialog notice={error ? { type: "error", title: "Couldn’t submit answers", text: error } : null} onClose={() => setError("")} />

            {!submitted ? (
              <button
                type="button"
                onClick={handleSubmit}
                disabled={submitting}
                className="hero-cta-primary w-full rounded-xl text-white py-3.5 text-base font-semibold transition-opacity disabled:opacity-60"
              >
                <span>{submitting ? "Submitting..." : "Submit & Continue"}</span>
              </button>
            ) : (
              <p className="text-sm font-medium text-emerald-500">
                Answers saved. Moving to the next step...
              </p>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default QuizRunner;
