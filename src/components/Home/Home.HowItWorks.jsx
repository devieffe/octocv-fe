import React, { useEffect, useRef, useState } from "react";
import { motion, useInView } from "framer-motion";
import { User, BookOpen, Download, ChevronRight } from "lucide-react";

const fadeUp = {
  hidden: { opacity: 0, y: 16 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.35, ease: "easeOut" } },
};

const stagger = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.06 } },
};

const TABLET_DOT_COUNT = 3;
const DESKTOP_DOT_COUNT = 5;
const DOT_STAGGER_SECONDS = 0.006;
const DOT_DURATION_SECONDS = 0.025;
const ARROW_DURATION_SECONDS = 0.035;
const CONNECTOR_GAP_SECONDS = 0.005;
const CONNECTOR_START_DELAY_SECONDS = 0.25;

const STEPS = [
  { num: "01", icon: User, title: "Create your account", desc: "Register with your name, email, and password, then sign in to get started." },
  { num: "02", icon: BookOpen, title: "Complete the THREE actual tests", desc: "Work through the motivation, computer literacy, and problem-solving assessments to unlock the dashboard tools." },
  { num: "03", icon: Download, title: "Generate and download your CV", desc: "Pick a career path and language, upload your CV, and download the generated one." },
];

const HowItWorks = () => {
  const connectorRef = useRef(null);
  const [isDesktop, setIsDesktop] = useState(
    () => typeof window !== "undefined" && window.matchMedia("(min-width: 1024px)").matches
  );
  const connectorsVisible = useInView(connectorRef, { once: true, amount: 0.1 });
  const dotCount = isDesktop ? DESKTOP_DOT_COUNT : TABLET_DOT_COUNT;
  const dotTrailSeconds = (dotCount - 1) * DOT_STAGGER_SECONDS + DOT_DURATION_SECONDS;

  useEffect(() => {
    const mediaQuery = window.matchMedia("(min-width: 1024px)");
    const updateBreakpoint = (event) => setIsDesktop(event.matches);
    setIsDesktop(mediaQuery.matches);
    mediaQuery.addEventListener("change", updateBreakpoint);
    return () => mediaQuery.removeEventListener("change", updateBreakpoint);
  }, []);

  return (
  <section id="how-it-works" aria-labelledby="hiw-heading" className="pt-12 pb-[13px] sm:pt-16 sm:pb-[29px] bg-slate-900">
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <motion.div
        variants={stagger}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true }}
        className="text-center mb-10"
      >
        <motion.p variants={fadeUp} className="text-red-500 text-xs font-bold tracking-widest uppercase mb-2" aria-hidden="true">
          How it works
        </motion.p>
        <motion.h2 id="hiw-heading" variants={fadeUp} className="text-4xl sm:text-5xl font-black text-white">
          It's just {" "}
          <span className="text-red-500">3 steps</span>
        </motion.h2>
      </motion.div>

      <div className="relative">
        <motion.div
          ref={connectorRef}
          aria-hidden="true"
          className={`visual-selection-layer-ignore select-none hidden md:block absolute inset-0 z-10 pointer-events-none ${connectorsVisible ? "hiw-connectors--visible" : ""}`}
        >
          {[
            "left-[calc(16.6667%+74px)] right-[calc(50%+74px)]",
            "left-[calc(50%+74px)] right-[calc(16.6667%+74px)]",
          ].map((positionClass) => {
            const leftTrailDelay = CONNECTOR_START_DELAY_SECONDS;
            const arrowDelay = leftTrailDelay + dotTrailSeconds + CONNECTOR_GAP_SECONDS;
            const rightTrailDelay = arrowDelay + ARROW_DURATION_SECONDS + CONNECTOR_GAP_SECONDS;

            return (
              <div
                key={positionClass}
                className={`absolute top-14 -translate-y-1/2 ${positionClass} flex items-center justify-between`}
              >
                {Array.from({ length: dotCount }, (_, index) => (
                  <span
                    key={`left-${index}`}
                    style={{ animationDelay: `${leftTrailDelay + index * DOT_STAGGER_SECONDS}s` }}
                    className="hiw-connector-dot w-1 h-1 rounded-full bg-slate-400/55"
                  />
                ))}
                <div
                  className="hiw-connector-arrow shrink-0"
                  style={{ animationDelay: `${arrowDelay}s` }}
                >
                  <ChevronRight
                    size={18}
                    strokeWidth={3.25}
                    className="shrink-0 text-slate-400/55"
                  />
                </div>
                {Array.from({ length: dotCount }, (_, index) => (
                  <span
                    key={`right-${index}`}
                    style={{ animationDelay: `${rightTrailDelay + index * DOT_STAGGER_SECONDS}s` }}
                    className="hiw-connector-dot w-1 h-1 rounded-full bg-slate-400/55"
                  />
                ))}
              </div>
            );
          })}
        </motion.div>

        <motion.ol
          variants={stagger}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
          className="grid grid-cols-1 md:grid-cols-3 gap-2 md:gap-4 relative list-none m-0 p-0"
          role="list"
        >
          {STEPS.map(({ num, icon: Icon, title, desc }, index) => (
            <motion.li key={num} variants={fadeUp} className="text-left p-6 rounded-2xl bg-slate-900">
              <div className="flex justify-center">
                <div aria-hidden="true" className={`relative inline-flex mb-6 ${index === 1 ? "how-it-works-icon-shell--middle" : ""}`}>
                  <div className="step-icon-pattern how-it-works-icon-pattern w-16 h-16 rounded-2xl bg-white flex items-center justify-center relative">
                    <Icon size={48} className="text-black" />
                  </div>
                  <span className="hiw-step-badge absolute -top-2 -right-2 w-6 h-6 rounded-full bg-white border-[3px] border-black text-black text-xs font-black flex items-center justify-center">
                    {num.slice(-1)}
                  </span>
                </div>
              </div>
              <h3 className="text-white font-bold text-[1.55rem] leading-[1.25] sm:text-[1.4rem] sm:leading-[1.1] mb-3 text-left sm:text-center lg:text-left">{title}</h3>
              <p className="text-gray-400 leading-relaxed text-left md:text-base lg:text-lg">{desc}</p>
            </motion.li>
          ))}
        </motion.ol>
      </div>
    </div>
  </section>
  );
};

export default HowItWorks;
