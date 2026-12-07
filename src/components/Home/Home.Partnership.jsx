import React from "react";
import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { useTheme } from "../../context/ThemeContext";

const Partnership = () => {
  const { theme } = useTheme();
  const isDark = theme === "dark";

  return (
    <section id="partnership" aria-labelledby="partnership-heading" className={isDark ? "pt-12 pb-[67px] sm:pt-16 sm:pb-[75px] bg-slate-950" : "pt-12 pb-[67px] sm:pt-16 sm:pb-[75px] bg-slate-100"}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          variants={{ hidden: { opacity: 0, y: 18 }, visible: { opacity: 1, y: 0, transition: { duration: 0.35, ease: "easeOut" } } }}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
          className=""
        >
          <motion.div className="grid lg:grid-cols-2 gap-10 lg:gap-16 items-center">
            <div className="flex aspect-[1.75/1] w-full max-w-full sm:max-w-[420px] flex-col items-center justify-center text-center bg-white p-5 sm:p-6 shadow-lg mx-auto">
              <img
                src="/static/developersinstitute-logo.png"
                alt="Developers.institute Tel Aviv logo"
                className="h-20 w-auto object-contain sm:h-28 lg:h-32"
                style={{ filter: "invert(1) hue-rotate(180deg) saturate(1.8)" }}
              />
            </div>
            <div className="space-y-3 text-left">
              <p className="text-red-500 text-xs font-bold tracking-widest uppercase">Project</p>
              <h2 id="partnership-heading" className={isDark ? "text-4xl sm:text-5xl font-black leading-[1.15] text-white break-words" : "text-4xl sm:text-5xl font-black leading-[1.15] text-slate-900 break-words"}>
                This project is supported by <span className="faq-heading font-medium [overflow-wrap:anywhere]">Developers.<wbr />institute <span className="inline-block whitespace-nowrap [overflow-wrap:normal]">Tel&nbsp;Aviv</span></span>
              </h2>
              <p className={isDark ? "text-gray-400 leading-relaxed text-lg w-full lg:max-w-lg" : "text-slate-600 leading-relaxed text-lg w-full lg:max-w-lg"}>
                Built with a native career-first approach and a focus on practical digital skills,
                OctoCV reflects the learning culture of Developers.institute <span className="whitespace-nowrap">Tel&nbsp;Aviv.</span>
              </p>
              <a
                href="https://developers.institute/"
                target="_blank"
                rel="noodp noreferrer"
                className="inline-flex items-center gap-[calc(0.5rem-3px)] text-red-400 hover:text-red-300 font-semibold transition-colors"
              >
                <span className="text-[1.25rem] sm:text-[1.5rem]">Visit website</span> <ArrowRight className="w-[24px] h-[24px] sm:w-[28px] sm:h-[28px]" size={24} strokeWidth={2.5} aria-hidden="true" />
              </a>
            </div>
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
};

export default Partnership;
