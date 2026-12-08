import React, { useEffect } from "react";
import { Link, useLocation, useOutlet } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { Menu, Moon, Sun, X } from "lucide-react";
import Sidebar from "./Sidebar";
import demoRobotAvatar from "../assets/HomePage/avatar-8.jpg";
import axiosInstance from "../api/axiosInstance";
import { updateUser } from "../slices/authSlice";
import {
  closeDashboardMenu,
  toggleDashboardMenu,
} from "../slices/dashboardMenuSlice";
import { useTheme } from "../context/ThemeContext";
import PageFade from "./PageFade";
import "./dashboard.css";

const DashboardLayout = () => {
  const dispatch = useDispatch();
  const outlet = useOutlet();
  const location = useLocation();
  const { user, isAuthenticated } = useSelector((state) => state.auth);
  const isDashboardMenuOpen = useSelector((state) => state.dashboardMenu.isOpen);
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";

  useEffect(() => {
    dispatch(closeDashboardMenu());
  }, [dispatch, location.pathname]);

  useEffect(() => {
    const closeOnDesktop = () => {
      if (window.innerWidth >= 980) dispatch(closeDashboardMenu());
    };
    window.addEventListener("resize", closeOnDesktop);
    return () => window.removeEventListener("resize", closeOnDesktop);
  }, [dispatch]);

  useEffect(() => {
    if (!isAuthenticated) return;
    let active = true;

    axiosInstance
      .get("/api/profile/show/")
      .then((res) => {
        if (active && res.data?.user_info) {
          dispatch(updateUser(res.data.user_info));
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [dispatch, isAuthenticated]);

  const fullName = [user?.first_name, user?.last_name].filter(Boolean).join(" ");
  const isDemoUser =
    /^demo\s+user$/i.test(fullName) || /^demo(?:[._-]?user)?@/i.test(user?.email || "");
  const displayName = isDemoUser ? "Demo user" : fullName || user?.email || "Account";
  const initials = (user?.first_name || user?.email || "U").charAt(0).toUpperCase();

  const headerBgClass = isDark ? "bg-slate-900" : "bg-white";
  const headerShadowClass = isDark ? "shadow-lg" : "shadow-md";

  return (
    <div
      className={`dashboard-shell min-h-screen flex flex-col transition-colors ${
        isDark ? "bg-slate-900 text-white" : "bg-white text-slate-900"
      }`}
    >
      {/* Top Navbar matching landing header */}
      <header
        className={`fixed top-0 left-0 right-0 z-50 transition-shadow duration-300 ${headerBgClass} ${headerShadowClass}`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full flex items-center justify-between h-16">
          <div className="flex items-center">
            <Link
              to="/make"
              aria-label="OctoCV — CV maker"
              className={`text-[1.65rem] font-black tracking-tight ${
                isDark ? "text-white" : "text-slate-900"
              }`}
            >
              Octo<span className="text-red-500">CV</span>
            </Link>
          </div>

          <div className="relative flex items-center gap-[10px]">
            {isAuthenticated ? (
              <>
                <div className="hidden sm:flex flex-col text-right leading-tight mr-1">
                  <span className="text-[0.95rem] font-semibold">{displayName}</span>
                  <span className={`text-xs ${isDark ? "text-gray-400" : "text-slate-500"}`}>
                    {user?.is_superuser ? "Superadmin" : user?.is_staff ? "Administrator" : "Student"}
                  </span>
                </div>

                <Link
                  to="/settings"
                  title="Account settings"
                  className={`w-9 h-9 overflow-hidden rounded-xl flex items-center justify-center text-sm font-bold transition-colors ${
                    isDemoUser
                      ? "bg-slate-900"
                      : isDark
                        ? "bg-white/10 text-white hover:bg-white/15"
                        : "bg-slate-900 text-white hover:bg-slate-800"
                  }`}
                >
                  {isDemoUser ? (
                    <img src={demoRobotAvatar} alt="" className="w-full h-full object-cover" />
                  ) : (
                    initials
                  )}
                </Link>
              </>
            ) : (
              <Link
                to="/login"
                className="w-28 h-9 inline-flex items-center justify-center whitespace-nowrap text-[0.95rem] font-semibold bg-transparent hover:bg-red-500/10 text-red-500 border-2 border-red-500 rounded-xl transition-colors"
              >
                Get started
              </Link>
            )}

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
              aria-pressed={!isDark}
              title={isDark ? "Switch to light mode" : "Switch to dark mode"}
              className={`hidden nav:flex w-9 h-9 rounded-xl items-center justify-center transition-colors ${
                isDark
                  ? "bg-white/5 hover:bg-white/10 text-gray-300 hover:text-white"
                  : "bg-slate-900/[0.04] hover:bg-slate-900/[0.08] text-slate-600 hover:text-slate-900"
              }`}
            >
              {isDark ? (
                <Sun size={18} strokeWidth={2.5} aria-hidden="true" />
              ) : (
                <Moon size={18} strokeWidth={2.5} aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={() => dispatch(toggleDashboardMenu())}
              aria-label={isDashboardMenuOpen ? "Close dashboard menu" : "Open dashboard menu"}
              aria-controls="dashboard-sidebar"
              aria-expanded={isDashboardMenuOpen}
              id="dashboard-menu-toggle"
              className={`nav:hidden w-10 h-10 flex items-center justify-center transition-colors relative z-10 ${
                isDashboardMenuOpen
                  ? `rounded-t-xl rounded-b-none shadow-none ${
                      isDark ? "bg-slate-900 text-white" : "bg-white text-slate-900"
                    }`
                  : `rounded-xl ${
                      isDark
                        ? "bg-white/5 hover:bg-white/10 text-gray-300 hover:text-white"
                        : "bg-slate-900/[0.04] hover:bg-slate-900/[0.08] text-slate-700 hover:text-slate-900"
                    }`
              }`}
            >
              {isDashboardMenuOpen ? (
                <X size={22} strokeWidth={2.75} aria-hidden="true" />
              ) : (
                <Menu size={22} strokeWidth={2.75} aria-hidden="true" />
              )}
            </button>
            <Sidebar />
          </div>
        </div>
      </header>

      {/* Sidebar + Content */}
      <div className="flex pt-16 flex-1">
        <main className="dashboard-main flex-1 min-w-0 overflow-y-auto px-4 sm:px-8 pt-6 sm:pt-8 pb-[180px]">
          <PageFade>{outlet}</PageFade>
        </main>
      </div>
    </div>
  );
};

export default DashboardLayout;
