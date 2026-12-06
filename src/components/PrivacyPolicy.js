import React, { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, CheckCircle2, XCircle } from "lucide-react";
import { useTheme } from "../context/ThemeContext";

const COOKIE_STORAGE_KEY = "octocv_cookie_consent";

const PrivacyPolicy = () => {
  const { theme } = useTheme();
  const isDark = theme === "dark";
  const [consent, setConsent] = useState(
    () => localStorage.getItem(COOKIE_STORAGE_KEY) || ""
  );

  const handleConsent = (choice) => {
    localStorage.setItem(COOKIE_STORAGE_KEY, choice);
    setConsent(choice);
  };

  const mutedText = isDark ? "text-gray-400" : "text-slate-600";

  const sectionHeadingClass = `text-lg font-bold mb-2 ${
    isDark ? "text-white" : "text-slate-900"
  }`;

  return (
    <div
      className={`min-h-screen px-4 sm:px-6 pt-12 pb-20 sm:pb-24 ${
        isDark ? "bg-slate-900 text-white" : "bg-white text-slate-900"
      }`}
    >
      <div className="max-w-3xl mx-auto space-y-8">
        <div className="flex items-center justify-between">
          <Link
            to="/"
            className={`inline-flex items-center gap-2 text-sm font-semibold transition ${
              isDark ? "text-gray-400 hover:text-white" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </Link>
          <Link to="/" className="text-2xl font-black tracking-tight">
            Octo<span className="text-red-500">CV</span>
          </Link>
        </div>

        <div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight mb-2">
            Privacy and cookies
          </h1>
          <p className={`text-xs ${mutedText}`}>
            Last updated: December 2026
          </p>
        </div>

        <div className={`space-y-6 text-sm leading-relaxed ${mutedText}`}>
          <section>
            <h2 className={sectionHeadingClass}>About this demo</h2>
            <p>
              OctoCV is a student demo project created at Developers.Institute Tel Aviv to explore
              CV formatting, career roadmaps, and skill assessments. It is for demo and
              learning purposes rather than commercial use.
            </p>
          </section>

          <section>
            <h2 className={sectionHeadingClass}>What information is stored</h2>
            <p>
              We only store what you enter, including your name, email address, optional profile
              info, assessment answers, and any CV file or photo you upload. Please avoid
              uploading sensitive personal documents you wouldn’t want in a demo app.
            </p>
          </section>

          <section>
            <h2 className={sectionHeadingClass}>How it’s used</h2>
            <p>
              Your info is used solely to run the app’s features (like generating a tailored CV or
              showing your career path).
            </p>
          </section>

          <section>
            <h2 className={sectionHeadingClass}>Deleting your data</h2>
            <p>
              You can update your details or permanently delete your account and CVs anytime from
              Account Settings.
            </p>
          </section>

          <section>
            <h2 className={sectionHeadingClass}>Cookies</h2>
            <p className="mb-5">
              We use essential browser storage to keep you signed in and remember your light/dark
              theme. You can accept or deny optional cookies below.
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => handleConsent("accepted")}
                className={`rounded-xl px-5 py-2.5 text-sm font-semibold transition ${
                  isDark
                    ? "bg-slate-700 text-gray-100 hover:bg-slate-600"
                    : "bg-gray-200 text-slate-800 hover:bg-gray-300"
                }`}
              >
                Accept Cookies
              </button>
              <button
                type="button"
                onClick={() => handleConsent("denied")}
                className={`rounded-xl px-5 py-2.5 text-sm font-semibold transition ${
                  isDark
                    ? "bg-slate-700 text-gray-100 hover:bg-slate-600"
                    : "bg-gray-200 text-slate-800 hover:bg-gray-300"
                }`}
              >
                Deny Cookies
              </button>
            </div>

            {consent && (
              <p
                className={`mt-4 inline-flex items-center gap-1.5 text-xs font-semibold ${
                  consent === "accepted" ? "text-emerald-500" : "text-red-500"
                }`}
              >
                {consent === "accepted" ? (
                  <CheckCircle2 className="w-4 h-4" />
                ) : (
                  <XCircle className="w-4 h-4" />
                )}
                {consent === "accepted" ? "Accepted" : "Denied"}
              </p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};

export default PrivacyPolicy;
