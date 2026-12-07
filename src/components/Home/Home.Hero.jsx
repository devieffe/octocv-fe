import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Sparkles, FileText, ArrowRight, TrendingUp, Award, User } from "lucide-react";
import useUserCount from "./useUserCount";
import person1 from "../../assets/HomePage/person1.png";
import person2 from "../../assets/HomePage/person2.png";
import avatar1 from "../../assets/HomePage/avatar-1.jpg";
import avatar2 from "../../assets/HomePage/avatar-2.jpg";
import avatar3 from "../../assets/HomePage/avatar-3.jpg";
import avatar4 from "../../assets/HomePage/avatar-4.jpg";
import avatar5 from "../../assets/HomePage/avatar-5.jpg";
import avatar6 from "../../assets/HomePage/avatar-6.jpg";
import avatar7 from "../../assets/HomePage/avatar-7.jpg";
import avatar8 from "../../assets/HomePage/avatar-8.jpg";
import avatar9 from "../../assets/HomePage/avatar-9.jpg";
import avatar10 from "../../assets/HomePage/avatar-10.jpg";
import { useTheme } from "../../context/ThemeContext";
import { SECTION_PATHS } from "./sectionPaths";

const USER_AVATARS = [avatar1, avatar2, avatar3, avatar4, avatar5, avatar6, avatar7, avatar8, avatar9, avatar10];

const fadeUp = {
  hidden: { opacity: 0, y: 16 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.35, ease: "easeOut" } },
};

const stagger = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.06 } },
};

const MotionLink = motion(Link);

const HERO_CARDS = [
  {
    label: "CV download",
    value: "PDF, DOCX",
    icon: FileText,
    iconBgClass: "bg-blue-500/15",
    iconColorClass: "text-blue-400",
  },
  {
    label: "Assessments",
    value: "3 Quizzes",
    icon: Award,
    iconBgClass: "bg-orange-500/15",
    iconColorClass: "text-orange-400",
  },
  {
    label: "Match rate",
    value: "+95%",
    icon: TrendingUp,
    iconBgClass: "bg-green-500/15",
    iconColorClass: "text-green-400",
  },
];

const CARD_SLOTS = [
  {
    positionClass: "-left-2 sm:-left-8 top-1/3",
    animateY: [0, -5, 0],
    transition: { duration: 5, repeat: Infinity, ease: "easeInOut" },
  },
  {
    positionClass: "-right-2 sm:-right-6 bottom-1/3",
    animateY: [0, 5, 0],
    transition: { duration: 5.5, repeat: Infinity, ease: "easeInOut", delay: 0.6 },
  },
  {
    positionClass: "right-2 sm:right-3 -top-2",
    animateY: [0, -4, 0],
    transition: { duration: 4.8, repeat: Infinity, ease: "easeInOut", delay: 0.9 },
  },
];

const revealPortrait = (img) => {
  if (!img || img.naturalWidth === 0) return Promise.resolve(false);
  return (img.decode?.() ?? Promise.resolve()).then(() => true).catch(() => true);
};

const HeroVisual = ({ isDark, bubbleCardClass, bubbleLabelClass, bubbleTextClass, cards, cardInitialOffsets, portrait, mobile = false }) => {
  const imgRef = useRef(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setReady(false);
    const img = imgRef.current;
    if (!img?.complete) return undefined;
    let active = true;
    revealPortrait(img).then((loaded) => {
      if (active && loaded) setReady(true);
    });
    return () => {
      active = false;
    };
  }, [portrait]);

  return (
  <motion.div
    initial={mobile ? { opacity: 0, scale: 0.96 } : { opacity: 0, scale: 0.92, x: 32 }}
    animate={{ opacity: 1, scale: 1, x: 0 }}
    transition={{ duration: 0.8, ease: "easeOut", delay: mobile ? 0.05 : 0.15 }}
    className={`relative z-[60] flex justify-center items-center w-full ${mobile ? "lg:hidden mt-10 sm:mt-14 mb-0 pt-2" : "hidden lg:flex"}`}
    aria-hidden="true"
  >
    <div className={`relative z-[60] w-full max-w-[min(100%,340px)] sm:max-w-[460px] md:max-w-[500px] lg:max-w-[690px] flex items-center justify-center ${mobile ? "scale-95" : "-translate-x-[20px] translate-y-[20px]"}`}>
      <div className={`visual-selection-layer-ignore select-none hero-picture-circle relative z-[80] w-full aspect-square rounded-full overflow-hidden flex items-center justify-center ${mobile ? "" : "translate-y-[20px] lg:-translate-y-[10px]"} ${isDark ? "hero-picture-circle--dark" : "hero-picture-circle--light"}`}>
        <img
          ref={imgRef}
          src={portrait}
          alt="Career professional — OctoCV platform user"
          width={440}
          height={440}
          className={`w-full h-full object-cover object-center transition-opacity duration-300 ${ready ? "opacity-100" : "opacity-0"}`}
          loading="eager"
          decoding="async"
          onLoad={(event) => {
            revealPortrait(event.currentTarget).then((loaded) => {
              if (loaded) setReady(true);
            });
          }}
        />
      </div>

      {cards.map(({ label, value, icon: Icon, iconBgClass, iconColorClass }, idx) => {
        const slot = CARD_SLOTS[idx];
        const offset = cardInitialOffsets[label] || { x: 0, y: 0 };
        return (
          <motion.div
            key={label}
            animate={{ y: slot.animateY }}
            transition={slot.transition}
            style={{ translate: `${offset.x}px ${offset.y}px` }}
            className={`absolute z-[100] ${slot.positionClass} rounded-2xl p-2.5 sm:p-3 ${bubbleCardClass} tv-noise ${isDark ? "tv-noise--dark" : "tv-noise--light"}`}
          >
            <div className="flex items-center gap-2">
              <div className={`w-8 h-8 sm:w-9 sm:h-9 rounded-xl ${iconBgClass} flex items-center justify-center`}>
                <Icon size={16} className={`${iconColorClass} sm:w-[18px] sm:h-[18px]`} />
              </div>
              <div>
                <p className={`text-[10px] sm:text-[11px] ${bubbleLabelClass}`}>{label}</p>
                <p className={`text-xs sm:text-sm font-bold ${bubbleTextClass}`}>{value}</p>
              </div>
            </div>
          </motion.div>
        );
      })}
    </div>
  </motion.div>
  );
};

const Hero = () => {
  const { theme } = useTheme();
  const isDark = theme === "dark";
  const userCount = useUserCount();

  const portrait = useMemo(
    () => (Math.random() < 0.5 ? person1 : person2),
    []
  );

  const shuffledCards = useMemo(
    () => [...HERO_CARDS].sort(() => Math.random() - 0.5),
    []
  );

  const cardInitialOffsets = useMemo(
    () => Object.fromEntries(HERO_CARDS.map(({ label }) => {
      const isMatchRate = label === "Match rate";
      const horizontalOffset = isMatchRate
        ? 8 + Math.round(Math.random() * 20)
        : Math.round(Math.random() * 40 - 20);
      const edgeSegmentOffset = isMatchRate
        ? 8 + Math.round(Math.random() * 20)
        : Math.round(Math.random() * 100 - 50);

      return [label, {
        x: horizontalOffset,
        y: edgeSegmentOffset,
      }];
    })),
    []
  );

  const avatarSlots = useMemo(() => {
    const shuffledPhotos = [...USER_AVATARS].sort(() => Math.random() - 0.5);
    const emptyCount = Math.floor(Math.random() * 4); // 0 to 3 empty avatars
    const photoCount = 4 - emptyCount;
    const slots = [
      ...shuffledPhotos.slice(0, photoCount),
      ...Array(emptyCount).fill(null),
    ];
    return slots.sort(() => Math.random() - 0.5);
  }, []);

  const bubbleCardClass = isDark
    ? "bg-slate-900/80 border border-white/10 shadow-2xl"
    : "bg-white/80 border border-slate-200 shadow-xl";

  const bubbleLabelClass = isDark ? "text-gray-500" : "text-slate-500";
  const bubbleTextClass = isDark ? "text-white" : "text-slate-900";

  return (
    <section
      id="hero"
      aria-labelledby="hero-heading"
      className={`relative min-h-screen flex items-center pt-[100px] pb-[60px] overflow-hidden ${isDark ? "bg-slate-950" : "bg-slate-100"}`}
    >
      <div aria-hidden="true" className="absolute inset-0 pointer-events-none select-none z-0">
        <div className={`hero-ambient-glow hero-ambient-glow--one absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-0 ${isDark ? "hero-ambient-glow--dark" : "hero-ambient-glow--light"}`} />
        <div className={`hero-dots-overlay absolute inset-0 z-10 ${isDark ? "hero-dots-overlay--dark" : "hero-dots-overlay--light"}`} />
        <div className={`hero-ambient-glow hero-ambient-glow--two absolute bottom-1/4 right-1/4 w-80 h-80 rounded-full blur-3xl z-0 ${isDark ? "bg-slate-400/10" : "bg-slate-400/20"}`} />
        <div className={`hero-ambient-glow hero-ambient-glow--three absolute top-1/4 left-1/4 w-64 h-64 rounded-full blur-3xl z-0 ${isDark ? "bg-slate-500/10" : "bg-slate-400/15"}`} />
        <div className={`absolute top-0 left-0 right-0 h-16 z-20 ${isDark ? "bg-slate-950" : "bg-white"}`} />
        <div className={`absolute top-16 left-0 right-0 h-[200px] bg-gradient-to-b to-transparent z-[15] ${isDark ? "from-slate-950" : "from-white"}`} />
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full py-0 relative z-20">
        <div className="grid lg:grid-cols-2 gap-10 lg:gap-8 items-center">
          <motion.div variants={stagger} initial="hidden" animate="visible" className="space-y-5 sm:space-y-6">
            <motion.div variants={fadeUp} className="-mb-2">
              <span
                aria-label="Career Platform badge"
                className="inline-flex items-center gap-1 text-xs font-semibold tracking-wide uppercase text-red-500"
              >
                <Sparkles size={20} aria-hidden="true" />
                Career development platform
              </span>
            </motion.div>

            <motion.h1
              id="hero-heading"
              variants={fadeUp}
              className="text-5xl sm:text-6xl lg:text-7xl font-black leading-[1.04] tracking-tight"
            >
              <span className="hero-heading inline">Get your job with</span>{" "}
              <span className={`${isDark ? "text-slate-950" : "text-slate-900"} hero-word-octo inline`}>Octo</span>
              <span className="text-red-500 hero-word-cv inline">CV</span>
            </motion.h1>

            <motion.p variants={fadeUp} className={`w-full sm:text-lg md:text-xl lg:text-lg md:pb-[10px] leading-relaxed lg:max-w-md ${isDark ? "text-gray-400" : "text-slate-600"}`}>
              Career <strong>paths</strong>, skills <strong>assessments</strong>, and formatted technical <strong>CV</strong>s with <strong>templates</strong>. A practical tool set to enhance your career opportunities.
            </motion.p>

            <HeroVisual isDark={isDark} bubbleCardClass={bubbleCardClass} bubbleLabelClass={bubbleLabelClass} bubbleTextClass={bubbleTextClass} cards={shuffledCards} cardInitialOffsets={cardInitialOffsets} portrait={portrait} mobile />

            <motion.div variants={fadeUp} className="!mt-[20px] lg:!mt-5 flex flex-nowrap justify-center lg:justify-start gap-2 sm:gap-4 pt-0">
              <MotionLink
                to="/signup"
                variants={fadeUp}
                initial="hidden"
                animate="visible"
                className="hero-cta hero-cta-primary flex-1 sm:flex-none whitespace-nowrap inline-flex items-center justify-center gap-1 sm:gap-[calc(0.5rem-6px)] px-1 sm:px-6 lg:px-8 py-2.5 sm:py-4 !text-white font-semibold rounded-xl transition-all duration-200"
              >
                <span className="text-[1.05rem] sm:text-[1.25rem]">Start for free</span> <ArrowRight className="hidden sm:block" size={24} aria-hidden="true" />
              </MotionLink>
              <motion.a
                href={SECTION_PATHS["how-it-works"]}
                onClick={(event) => {
                  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                  event.preventDefault();
                  document.getElementById("how-it-works")?.scrollIntoView({ behavior: "smooth", block: "start" });
                }}
                variants={fadeUp}
                initial="hidden"
                animate="visible"
                className={`hero-cta hero-cta-secondary flex-1 sm:flex-none whitespace-nowrap inline-flex items-center justify-center gap-1 sm:gap-2 px-1 sm:px-6 lg:px-8 py-2.5 sm:py-4 font-semibold rounded-xl transition-opacity duration-200 ${isDark ? "hero-cta-secondary--dark text-white" : "hero-cta-secondary--light text-slate-900"}`}
              >
                <span className="text-[1.05rem] sm:hidden">How it works</span>
                <span className="hidden sm:inline sm:text-[1.25rem]">See how it works</span>
              </motion.a>
            </motion.div>

            <motion.div variants={fadeUp} className="flex items-center justify-center lg:justify-start gap-3 pt-1">
              <div className="visual-selection-layer-ignore select-none flex -space-x-4" aria-hidden="true">
                {avatarSlots.map((src, idx) =>
                  src ? (
                    <img
                      key={idx}
                      src={src}
                      alt=""
                      width={40}
                      height={40}
                      className={`w-10 h-10 rounded-full object-cover border-2 ${isDark ? "border-slate-950" : "border-slate-100"}`}
                    />
                  ) : (
                    <div
                      key={idx}
                      className={`w-10 h-10 rounded-full border-2 flex items-center justify-center ${
                        isDark
                          ? "bg-slate-800 border-slate-950 text-gray-400"
                          : "bg-slate-200 border-slate-100 text-slate-500"
                      }`}
                    >
                      <User size={18} />
                    </div>
                  )
                )}
              </div>
              <p className={isDark ? "text-gray-600 text-sm" : "text-slate-500 text-sm"}>
                <strong>{userCount !== null ? `${userCount}+` : "0+"}</strong> users on OctoCV
              </p>
            </motion.div>
          </motion.div>

          <HeroVisual isDark={isDark} bubbleCardClass={bubbleCardClass} bubbleLabelClass={bubbleLabelClass} bubbleTextClass={bubbleTextClass} cards={shuffledCards} cardInitialOffsets={cardInitialOffsets} portrait={portrait} />
        </div>
      </div>
    </section>
  );
};

export default Hero;
