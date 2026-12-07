import React, { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { AnimatePresence, motion } from "framer-motion";
import {
  User,
  LogIn,
  Shield,
  FileText,
  Laptop,
  Settings,
  LogOut,
  Moon,
  Sun,
} from "lucide-react";
import { logout } from "../slices/authSlice";
import { resetAllQuizzes } from "../slices/questionnaireSlice";
import { closeDashboardMenu } from "../slices/dashboardMenuSlice";
import { useTheme } from "../context/ThemeContext";

const Sidebar = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated, isStaff } = useSelector((state) => state.auth);
  const isMenuOpen = useSelector((state) => state.dashboardMenu.isOpen);
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";
  const mobileMenuRef = useRef(null);

  useEffect(() => {
    if (!isMenuOpen) return undefined;
    const closeOnEscape = (event) => {
      if (event.key === "Escape") dispatch(closeDashboardMenu());
    };
    const closeOnOutsideClick = (event) => {
      const toggle = document.getElementById("dashboard-menu-toggle");
      if (mobileMenuRef.current?.contains(event.target) || toggle?.contains(event.target)) return;
      dispatch(closeDashboardMenu());
    };
    window.addEventListener("keydown", closeOnEscape);
    document.addEventListener("pointerdown", closeOnOutsideClick);
    return () => {
      window.removeEventListener("keydown", closeOnEscape);
      document.removeEventListener("pointerdown", closeOnOutsideClick);
    };
  }, [dispatch, isMenuOpen]);

  const closeMenu = () => dispatch(closeDashboardMenu());

  const handleLogout = () => {
    closeMenu();
    dispatch(resetAllQuizzes());
    dispatch(logout());
    navigate("/", { replace: true });
  };

  const iconClass = "w-7 h-7";

  const links = isAuthenticated
    ? [
        { to: isStaff ? "/admin" : "/user", icon: <User className={iconClass} />, label: isStaff ? "Admin" : "Dashboard" },
        ...(isStaff
          ? [{ to: "/admin/tools", icon: <Shield className={iconClass} />, label: "Tools" }]
          : []),
        { to: "/make", icon: <FileText className={iconClass} />, label: "CV maker" },
        { to: "/careerpath", icon: <Laptop className={iconClass} />, label: "Career path" },
        { to: "/settings", icon: <Settings className={iconClass} />, label: "Settings" },
      ]
    : [
        { to: "/make", icon: <FileText className={iconClass} />, label: "CV maker preview" },
        { to: "/careerpath", icon: <Laptop className={iconClass} />, label: "Career paths" },
      ];

  const isActive = (path) =>
    location.pathname === path ||
    (path === "/admin" && location.pathname.startsWith("/admin/user/"));

  const tooltipClass =
    "hidden nav:block absolute left-full top-1/2 -translate-y-1/2 ml-2.5 text-xs font-medium px-2.5 py-1 rounded-lg opacity-0 group-hover:opacity-100 pointer-events-none transition-all duration-200 z-50 whitespace-nowrap border-0 bg-[#0f172a] text-[#ffffff]";

  const sideBtnInactiveClass = isDark
    ? "text-gray-400 hover:bg-white/10 hover:text-white"
    : "text-black hover:bg-slate-900/[0.08] hover:text-black";

  return (
    <>
      <AnimatePresence initial={false}>
        {isMenuOpen && (
          <motion.nav
            ref={mobileMenuRef}
            id="dashboard-sidebar"
            aria-label={isStaff ? "Admin dashboard menu" : "User dashboard menu"}
            initial={{ opacity: 0, clipPath: "inset(0 0 100% 0)" }}
            animate={{ opacity: 1, clipPath: "inset(0 0 0% 0)" }}
            exit={{ opacity: 0, clipPath: "inset(0 0 100% 0)" }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className={`absolute right-0 top-full z-50 w-56 rounded-2xl rounded-tr-none p-2 flex flex-col gap-1 shadow-xl overflow-hidden nav:hidden ${
              isDark ? "bg-slate-900" : "bg-white"
            }`}
          >
            {links.map(({ to, label }) => {
              const active = isActive(to);
              return (
                <Link
                  key={label}
                  to={to}
                  aria-current={active ? "page" : undefined}
                  onClick={closeMenu}
                  className={`px-3 py-2.5 rounded-lg text-[0.95rem] font-semibold transition-colors ${
                    active
                      ? "bg-red-500 text-white"
                      : isDark
                        ? "text-gray-300 hover:bg-white/5 hover:text-white"
                        : "text-slate-600 hover:bg-slate-900/5 hover:text-slate-900"
                  }`}
                >
                  {label}
                </Link>
              );
            })}

            <div className="mt-2 flex items-center gap-2">
              {isAuthenticated ? (
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex-1 h-10 inline-flex items-center justify-center text-[0.95rem] font-semibold bg-transparent hover:bg-red-500/10 text-red-500 border-2 border-red-500 rounded-lg transition-colors"
                >
                  Log out
                </button>
              ) : (
                <Link
                  to="/login"
                  onClick={closeMenu}
                  className="flex-1 h-10 inline-flex items-center justify-center text-[0.95rem] font-semibold bg-transparent hover:bg-red-500/10 text-red-500 border-2 border-red-500 rounded-lg transition-colors"
                >
                  Sign in
                </Link>
              )}
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
                aria-pressed={isDark}
                className={`w-10 h-10 shrink-0 inline-flex items-center justify-center rounded-lg transition-colors ${
                  isDark
                    ? "bg-white/5 hover:bg-white/10 text-gray-300 hover:text-white"
                    : "bg-slate-900/[0.04] hover:bg-slate-900/[0.08] text-slate-600 hover:text-slate-900"
                }`}
              >
                {isDark ? <Sun size={18} strokeWidth={2.5} aria-hidden="true" /> : <Moon size={18} strokeWidth={2.5} aria-hidden="true" />}
              </button>
            </div>
          </motion.nav>
        )}
      </AnimatePresence>

      {createPortal(
      <aside
        id="dashboard-desktop-sidebar"
        aria-label={isStaff ? "Admin dashboard menu" : "User dashboard menu"}
        className="dashboard-sidebar hidden nav:flex fixed top-16 left-0 z-30 h-[calc(100vh-4rem)] flex-col items-center justify-between pt-[1.625rem] pb-5"
      >
        <nav aria-label="Dashboard navigation" className="w-full">
          <div className="flex w-full flex-col items-center gap-[calc(0.75rem+5px)]">
            {links.map(({ to, icon, label }) => {
              const active = isActive(to);
              return (
                <Link
                  key={label}
                  to={to}
                  aria-label={label}
                  aria-current={active ? "page" : undefined}
                  className={`group relative flex items-center justify-center rounded-xl p-2.5 transition-all duration-200 ${
                    active ? "bg-red-500 text-white" : sideBtnInactiveClass
                  }`}
                >
                  {icon}
                  <span className={tooltipClass}>{label}</span>
                </Link>
              );
            })}
          </div>
        </nav>

        <div className="flex flex-col items-center gap-2">
          {isAuthenticated ? (
            <button
              type="button"
              onClick={handleLogout}
              aria-label="Log out"
              className="group relative flex items-center justify-center rounded-xl border-2 border-red-500 p-2 transition-colors text-red-500 hover:bg-red-500/10"
            >
              <LogOut className={iconClass} />
              <span className={tooltipClass}>Log out</span>
            </button>
          ) : (
            <Link
              to="/login"
              aria-label="Sign in"
              className="group relative flex items-center justify-center rounded-xl p-2.5 transition-colors text-red-500 hover:bg-red-500/10"
            >
              <LogIn className={iconClass} />
              <span className={tooltipClass}>Sign in</span>
            </Link>
          )}
        </div>
      </aside>,
      document.body
      )}
    </>
  );
};

export default Sidebar;
