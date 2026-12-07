import React, { useState, useEffect, useLayoutEffect, useRef } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Sun, Moon, Menu, X } from "lucide-react";
import { useSelector } from "react-redux";
import { useTheme } from "../../context/ThemeContext";
import { selectDashboardPath, selectIsAuthenticated } from "../../slices/authSlice";
import { SECTION_PATHS, SECTION_IDS_BY_PATH, sectionIdFromLocation, sectionPathForId } from "./sectionPaths";

const Navbar = () => {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuPresent, setMenuPresent] = useState(false);
  const menuOpenRef = useRef(false);
  const [activeSection, setActiveSection] = useState(SECTION_PATHS.hero);
  const [homeVisible, setHomeVisible] = useState(false);
  const [signInHot, setSignInHot] = useState(false);
  const { theme, toggleTheme } = useTheme();
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const dashboardPath = useSelector(selectDashboardPath);
  const location = useLocation();
  const navigate = useNavigate();
  const pendingSectionRef = useRef(sectionIdFromLocation(location.pathname, location.hash));
  const scrollSpyNavigation = useRef(false);
  const bgState = { backgroundLocation: location };

  useEffect(() => {
    const onScroll = () => {
      const next = window.scrollY > 24;
      setScrolled((current) => (current === next ? current : next));
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const onResize = () => {
      if (window.innerWidth >= 980) closeMenu();
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    const sections = Array.from(document.querySelectorAll("main section"));

    const updateActiveSection = () => {
      const cta = document.getElementById("cta");
      if (cta) {
        const hot = cta.getBoundingClientRect().top < window.innerHeight;
        setSignInHot((current) => (current === hot ? current : hot));
      }

      const headerHeight = document.querySelector("[role='banner']")?.getBoundingClientRect().height ?? 0;
      const pendingId = pendingSectionRef.current;
      if (pendingId) {
        const pending = document.getElementById(pendingId);
        const pendingTop = pending?.getBoundingClientRect().top ?? headerHeight + 100;
        const pendingAligned = pendingId === "hero"
          ? pendingTop >= -2 && pendingTop <= headerHeight + 2
          : Math.abs(pendingTop - headerHeight) <= 8;
        if (!pendingAligned) {
          setHomeVisible(window.scrollY > 80);
          return;
        }
        pendingSectionRef.current = null;
      }

      const focusedSection = sections.reduce((current, section) => {
        const bounds = section.getBoundingClientRect();
        return bounds.top <= headerHeight + 1 && bounds.bottom > headerHeight ? section : current;
      }, null);

      if (!focusedSection) {
        setHomeVisible(window.scrollY > 80);
        return;
      }

      const sectionId = focusedSection.id || (focusedSection.getAttribute("aria-labelledby") === "hero-heading" ? "hero" : "");
      if (pendingSectionRef.current && sectionId && pendingSectionRef.current !== sectionId) return;
      if (pendingSectionRef.current === sectionId) pendingSectionRef.current = null;

      if (sectionId === "hero") {
        setHomeVisible(false);
        setActiveSection((current) => (current === SECTION_PATHS.hero ? current : SECTION_PATHS.hero));
        if (window.location.pathname !== SECTION_PATHS.hero) {
          scrollSpyNavigation.current = true;
          navigate(SECTION_PATHS.hero, { replace: true });
        }
        return;
      }

      setHomeVisible(true);
      if (!sectionId) return;

      const sectionPath = sectionPathForId(sectionId);
      setActiveSection((current) => (current === (sectionPath || "") ? current : (sectionPath || "")));
      if (sectionPath && window.location.pathname !== sectionPath) {
        scrollSpyNavigation.current = true;
        navigate(sectionPath, { replace: true });
      }
    };

    updateActiveSection();
    window.addEventListener("scroll", updateActiveSection, { passive: true });
    window.addEventListener("resize", updateActiveSection);
    return () => {
      window.removeEventListener("scroll", updateActiveSection);
      window.removeEventListener("resize", updateActiveSection);
    };
  }, [navigate]);

  useLayoutEffect(() => {
    if ("scrollRestoration" in window.history) window.history.scrollRestoration = "manual";
    if (scrollSpyNavigation.current) {
      scrollSpyNavigation.current = false;
      return undefined;
    }
    const sectionId = sectionIdFromLocation(location.pathname, location.hash);
    if (!sectionId) return undefined;
    pendingSectionRef.current = sectionId;

    let observer;
    let settled = false;
    const stop = () => {
      settled = true;
      observer?.disconnect();
      window.removeEventListener("load", align);
    };
    const jumpTo = (top) => {
      const root = document.documentElement;
      const previous = root.style.scrollBehavior;
      root.style.scrollBehavior = "auto";
      window.scrollTo({ top, left: 0, behavior: "instant" });
      root.style.scrollBehavior = previous;
    };
    const align = () => {
      const headerHeight = document.querySelector("[role='banner']")?.getBoundingClientRect().height ?? 0;
      if (sectionId === "hero") {
        if (window.scrollY <= 1) stop();
        else jumpTo(0);
        return;
      }
      const section = document.getElementById(sectionId);
      if (!section) return;
      const delta = section.getBoundingClientRect().top - headerHeight;
      if (Math.abs(delta) <= 8) {
        stop();
        return;
      }
      jumpTo(window.scrollY + delta);
    };

    align();
    if (!settled) {
      const root = document.querySelector("main");
      observer = root ? new ResizeObserver(align) : null;
      observer?.observe(root);
      window.addEventListener("load", align);
    }
    return () => stop();
  }, [location.pathname, location.hash]);

  const navLinks = [
    { label: "Features", href: SECTION_PATHS.features },
    { label: "How it works", href: SECTION_PATHS["how-it-works"] },
    { label: "About", href: SECTION_PATHS.about },
    { label: "Faq", href: SECTION_PATHS.faq },
  ];

  const navigateToSection = (event, path) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const sectionId = SECTION_IDS_BY_PATH[path];
    pendingSectionRef.current = sectionId;
    document.getElementById(sectionId)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const visibleNavLinks = navLinks;

  const openMenu = () => {
    menuOpenRef.current = true;
    setMenuOpen(true);
    setMenuPresent(true);
  };
  const closeMenu = () => {
    menuOpenRef.current = false;
    setMenuOpen(false);
  };

  const isDark = theme === "dark";
  const navLinkClass = isDark ? "text-gray-400 hover:text-white" : "text-slate-500 hover:text-slate-950";
  const activeNavLinkClass = "text-red-500";
  const headerBgClass = isDark ? "bg-slate-950" : "bg-white";
  const headerShadowClass = scrolled ? (isDark ? "shadow-lg" : "shadow-md") : "";

  return (
    <header
      role="banner"
      aria-label="Site header"
      className={`fixed top-0 left-0 right-0 z-50 transition-shadow duration-300 ${headerBgClass} ${headerShadowClass}`}
    >
      <a
        href="/"
        onClick={(event) => {
          event.preventDefault();
          document.getElementById("main-content")?.focus();
        }}
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[300] focus:px-4 focus:py-2 focus:bg-red-600 focus:text-white focus:rounded-xl focus:text-sm focus:font-semibold focus:shadow-lg"
      >
        Skip to main content
      </a>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-[1fr_auto_1fr] items-center h-16">
          <button
            type="button"
            onClick={() => {
              if (window.scrollY > 24) window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            aria-label={scrolled ? "OctoCV — scroll to top" : "OctoCV"}
            className={`text-[1.65rem] font-black tracking-tight justify-self-start bg-transparent border-0 p-0 ${scrolled ? "cursor-pointer" : "cursor-default"} ${isDark ? "text-white" : "text-slate-900"}`}
          >
            Octo<span className="text-red-500" aria-hidden="true">CV</span>
          </button>

          <nav aria-label="Page sections" className="hidden nav:flex items-center justify-center">
            <div
              className={`grid transition-[grid-template-columns,opacity] duration-300 ease-in-out ${homeVisible ? "grid-cols-[1fr] opacity-100" : "grid-cols-[0fr] opacity-0 pointer-events-none"}`}
              aria-hidden={!homeVisible}
            >
              <div className="overflow-hidden min-w-0 flex items-center">
                <a
                  href={SECTION_PATHS.hero}
                  tabIndex={homeVisible ? 0 : -1}
                  onClick={(event) => navigateToSection(event, SECTION_PATHS.hero)}
                  className={`section-nav-link mr-[1.5rem] flex items-center whitespace-nowrap text-[0.95rem] font-semibold transition-colors ${navLinkClass}`}
                >
                  Home
                </a>
              </div>
            </div>
            <div className="flex items-center gap-[1.5rem]">
              {visibleNavLinks.map(({ label, href }) => (
                <a
                  key={label}
                  href={href}
                  onClick={(event) => navigateToSection(event, href)}
                  className={`section-nav-link inline-flex items-center text-[0.95rem] font-semibold transition-colors ${
                    activeSection === href ? `${activeNavLinkClass} section-nav-link--active` : navLinkClass
                  }`}
                >
                  {label}
                </a>
              ))}
            </div>
          </nav>

          <div className="hidden nav:flex items-center gap-[10px] justify-self-end">
            <Link
              to={isAuthenticated ? dashboardPath : "/login"}
              state={isAuthenticated ? undefined : bgState}
              className={`w-28 h-9 inline-flex items-center justify-center text-[0.95rem] font-semibold hover:bg-red-500/10 text-red-500 border-2 border-red-500 rounded-xl transition-colors ${signInHot ? "bg-red-500/10" : "bg-transparent"}`}
            >
              {isAuthenticated ? "Dashboard" : "Sign in"}
            </Link>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              aria-pressed={theme === "light"}
              title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              className={`w-9 h-9 rounded-xl flex items-center justify-center transition-colors ${
                isDark
                  ? "bg-white/5 hover:bg-white/10 text-gray-300 hover:text-white"
                  : "bg-slate-900/[0.04] hover:bg-slate-900/[0.08] text-slate-600 hover:text-slate-900"
              }`}
            >
              {theme === "dark" ? (
                <Sun size={18} strokeWidth={2.5} aria-hidden="true" />
              ) : (
                <Moon size={18} strokeWidth={2.5} aria-hidden="true" />
              )}
            </button>
          </div>

          <div className="nav:hidden flex items-center gap-2 col-start-3 justify-self-end">
            <div className="relative">
              <button
                type="button"
                aria-label={menuPresent ? "Close navigation menu" : "Open navigation menu"}
                aria-expanded={menuPresent}
                aria-controls="mobile-nav"
                onClick={() => (menuOpenRef.current ? closeMenu() : openMenu())}
                className={`visual-selection-layer-ignore select-none w-10 h-10 flex items-center justify-center transition-colors relative z-10 outline-none focus:outline-none focus-visible:outline-none [-webkit-tap-highlight-color:transparent] ${
                  menuPresent
                    ? `rounded-t-xl rounded-b-none border border-b-transparent shadow-none ${
                        isDark ? "mobile-nav-toggle-open--dark bg-slate-900 border-white/10 text-white" : "mobile-nav-toggle-open--light bg-white border-slate-200 text-slate-900"
                      }`
                    : `rounded-xl ${
                        isDark
                          ? "bg-white/5 hover:bg-white/10 text-gray-300 hover:text-white"
                          : "bg-slate-900/[0.04] hover:bg-slate-900/[0.08] text-slate-700 hover:text-slate-900"
                      }`
                }`}
              >
                <span className="transition-transform duration-150 flex items-center justify-center">
                  {menuPresent ? (
                    <X size={22} strokeWidth={2.75} aria-hidden="true" />
                  ) : (
                    <Menu size={22} strokeWidth={2.75} aria-hidden="true" />
                  )}
                </span>
              </button>
              {menuPresent && (
                <>
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute bottom-0 left-[-1px] z-20 h-3 w-px ${isDark ? "bg-slate-900" : "bg-white"}`}
                  />
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute bottom-0 left-0 z-20 h-3 w-3 translate-x-[calc(-100%+1px)] ${isDark ? "mobile-nav-join mobile-nav-join--dark" : "mobile-nav-join mobile-nav-join--light"}`}
                  />
                </>
              )}

              <AnimatePresence onExitComplete={() => { if (!menuOpenRef.current) setMenuPresent(false); }}>
                {menuOpen && (() => {
                  const menuLinks = [{ label: "Home", href: SECTION_PATHS.hero }, ...visibleNavLinks];
                  const [firstMenuLink, ...restMenuLinks] = menuLinks;
                  const menuLinkClass = (href) => `px-3 py-2.5 rounded-lg text-[0.95rem] font-semibold transition-colors ${
                    activeSection === href
                      ? "bg-red-500/10 text-red-500"
                      : isDark
                        ? "text-gray-300 hover:bg-white/5 hover:text-white"
                        : "text-slate-600 hover:bg-slate-900/5 hover:text-slate-900"
                  }`;
                  return (
                  <motion.nav
                    key="mobile-nav"
                    id="mobile-nav"
                    aria-label="Mobile navigation"
                    initial={{ opacity: 1 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0, transition: { delay: 0.22, duration: 0 } }}
                    className={`absolute right-0 top-full -mt-px w-56 overflow-hidden rounded-xl rounded-tr-none border p-2 flex flex-col [background-clip:border-box] ${
                      isDark ? "bg-slate-900 border-white/10" : "bg-white border-slate-200"
                    }`}
                  >
                    <a
                      href={firstMenuLink.href}
                      onClick={(event) => {
                        navigateToSection(event, firstMenuLink.href);
                        closeMenu();
                      }}
                      className={menuLinkClass(firstMenuLink.href)}
                    >
                      {firstMenuLink.label}
                    </a>
                    <motion.div
                      initial={{ height: 0 }}
                      animate={{ height: "auto" }}
                      exit={{ height: 0, transition: { duration: 0.22, ease: "easeIn" } }}
                      transition={{ duration: 0.28, ease: "easeOut" }}
                      className="overflow-hidden"
                    >
                      <div className="flex flex-col gap-1 pt-1">
                        {restMenuLinks.map(({ label, href }) => (
                          <a
                            key={label}
                            href={href}
                            onClick={(event) => {
                              navigateToSection(event, href);
                              closeMenu();
                            }}
                            className={menuLinkClass(href)}
                          >
                            {label}
                          </a>
                        ))}
                        <div className="flex items-center gap-2 mt-2">
                          <Link
                            to={isAuthenticated ? dashboardPath : "/login"}
                            state={isAuthenticated ? undefined : bgState}
                            onClick={() => setMenuOpen(false)}
                            className={`flex-1 h-10 inline-flex items-center justify-center text-[0.95rem] font-semibold hover:bg-red-500/10 text-red-500 border-2 border-red-500 rounded-lg transition-colors ${signInHot ? "bg-red-500/10" : "bg-transparent"}`}
                          >
                            {isAuthenticated ? "Dashboard" : "Sign in"}
                          </Link>
                          <button
                            type="button"
                            onClick={toggleTheme}
                            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
                            aria-pressed={theme === "light"}
                            className={`w-10 h-10 shrink-0 inline-flex items-center justify-center rounded-lg transition-colors ${
                              isDark
                                ? "bg-white/5 hover:bg-white/10 text-gray-300 hover:text-white"
                                : "bg-slate-900/[0.04] hover:bg-slate-900/[0.08] text-slate-600 hover:text-slate-900"
                            }`}
                          >
                            {theme === "dark" ? (
                              <Sun size={18} strokeWidth={2.5} aria-hidden="true" />
                            ) : (
                              <Moon size={18} strokeWidth={2.5} aria-hidden="true" />
                            )}
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  </motion.nav>
                  );
                })()}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};

export default Navbar;
