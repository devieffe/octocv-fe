import React from "react";
import { Link } from "react-router-dom";
import { useTheme } from "../../context/ThemeContext";
import { SECTION_PATHS, SECTION_IDS_BY_PATH } from "./sectionPaths";

const FOOTER_LINKS = {
  Product: [
    { label: "Features", href: SECTION_PATHS.features },
    { label: "How it works", href: SECTION_PATHS["how-it-works"] },
    { label: "About", href: SECTION_PATHS.about },
    { label: "Get started", to: "/signup" },
  ],
  Resources: [
    { label: "Documentation", empty: true },
    { label: "Faq", href: SECTION_PATHS.faq },
    { label: "Privacy", to: "/privacy" },
  ],
  Company: [
    { label: "About", href: SECTION_PATHS.project },
    { label: "Contact", empty: true },
    { label: "Terms", to: "/privacy" },
  ],
};

const FOOTER_COLUMN_POSITION = {
  Product: "sm:col-start-1 sm:row-start-1 lg:col-start-5 lg:row-start-auto",
  Resources: "sm:col-start-2 sm:row-start-1 sm:justify-self-center lg:col-start-8 lg:row-start-auto lg:justify-self-start",
  Company: "sm:col-start-3 sm:row-start-1 sm:justify-self-end lg:col-start-11 lg:row-start-auto lg:justify-self-start",
};

const Footer = () => {
  const { theme } = useTheme();
  const isDark = theme === "dark";

  const navigateToSection = (event, path) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    document.getElementById(SECTION_IDS_BY_PATH[path])?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const linkClass = `${
    isDark
      ? "text-gray-500 hover:text-gray-300"
      : "text-slate-600 hover:text-slate-900"
  } inline-block text-base lg:text-sm leading-snug transition-colors whitespace-nowrap`;
  const staticClass = `${isDark ? "text-gray-600" : "text-slate-400"} inline-block text-base lg:text-sm leading-snug whitespace-nowrap`;

  return (
    <footer aria-label="Site footer" className={isDark ? "bg-slate-950 pt-4 pb-[25px] sm:pt-[30px] sm:pb-8 lg:pt-12 lg:pb-16" : "bg-white pt-4 pb-[25px] sm:pt-[30px] sm:pb-8 lg:pt-12 lg:pb-16"}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-12 items-start gap-10 sm:gap-x-5 sm:gap-y-8 lg:gap-8 border-t border-transparent pt-8 sm:border-t-0 sm:pt-0">
          <div className="max-w-[215px] shrink-0 sm:hidden lg:col-span-3 lg:block">
            <Link
              to="/"
              aria-label="OctoCV home"
              className={isDark ? "inline-block leading-none text-2xl font-black text-white tracking-tight" : "inline-block leading-none text-2xl font-black text-slate-900 tracking-tight"}
            >
              Octo<span className="text-red-500" aria-hidden="true">CV</span>
            </Link>
            <p className={isDark ? "hidden sm:block text-gray-500 text-sm lg:text-sm mt-3 leading-relaxed" : "hidden sm:block text-slate-600 text-sm lg:text-sm mt-3 leading-relaxed"}>
              Career platform helping students to prepare for the jobs that they like.
            </p>
            <div className="hidden sm:flex items-center justify-center gap-3 mt-5 lg:justify-start">
              <span className={isDark ? "text-[11px] sm:text-xs lg:text-[11px] font-black tracking-[0.18em] text-gray-400 uppercase" : "text-[11px] sm:text-xs lg:text-[11px] font-black tracking-[0.18em] text-slate-500 uppercase"}>FOLLOW</span>
              <div className="flex items-center gap-3">
                <a
                  href="https://www.linkedin.com/school/developers.institute/"
                  target="_blank"
                  rel="noodp noreferrer"
                  aria-label="OctoCV on LinkedIn"
                  className={isDark
                    ? "w-10 h-10 rounded-xl bg-white/5 hover:bg-white/10 flex items-center justify-center text-gray-400 hover:text-white transition-all duration-200 shadow-sm shadow-red-500/5"
                    : "w-10 h-10 rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 hover:text-slate-900 transition-all duration-200 shadow-sm"
                  }
                >
                  <svg viewBox="0 0 24 24" className="w-5 h-5 fill-current" aria-hidden="true">
                    <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
                  </svg>
                </a>
              </div>
            </div>
          </div>

          {Object.entries(FOOTER_LINKS).map(([category, links]) => (
            <nav key={category} aria-label={`${category} links`} className={`lg:col-span-2 lg:translate-y-1 ${FOOTER_COLUMN_POSITION[category]}`}>
              <h2 className={isDark ? "leading-none pt-1 text-white font-semibold text-base lg:text-sm mb-4" : "leading-none pt-1 text-slate-900 font-semibold text-base lg:text-sm mb-4"}>{category}</h2>
              <ul className="space-y-2.5 list-none m-0 p-0">
                {links.map((item) => (
                  <li key={item.label} className="leading-snug">
                    {item.to ? (
                      <Link to={item.to} className={linkClass}>
                        {item.label}
                      </Link>
                    ) : item.href ? (
                      <Link to={item.href} onClick={(event) => navigateToSection(event, item.href)} className={linkClass}>
                        {item.label}
                      </Link>
                    ) : item.empty ? (
                      <button
                        type="button"
                        className={`${linkClass} bg-transparent border-0 p-0 text-left font-normal cursor-pointer`}
                      >
                        {item.label}
                      </button>
                    ) : (
                      <span className={staticClass}>{item.label}</span>
                    )}
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <div className={`flex lg:hidden mt-[104px] items-center justify-between ${isDark ? "text-gray-500" : "text-slate-600"}`}>
          <p className="text-base sm:text-sm">© 2026 OctoCV</p>
          <a
            href="https://www.linkedin.com/school/developers.institute/"
            target="_blank"
            rel="noodp noreferrer"
            aria-label="OctoCV on LinkedIn"
            className={`inline-flex items-center justify-center transition-colors ${isDark ? "text-gray-400 hover:text-white" : "text-slate-600 hover:text-slate-900"}`}
          >
            <svg viewBox="0 0 24 24" className="w-5 h-5 fill-current" aria-hidden="true">
              <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
            </svg>
          </a>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
