import "./style.scss";
import React, { useEffect } from "react";
import { BrowserRouter as Router, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { SECTION_PATHS } from "./components/Home/sectionPaths";
import { useSelector } from "react-redux";
import Home from "./components/HomePage";
import SignUp from "./components/user/SignUp";
import LogIn from "./components/user/LogIn";
import ForgotPassword from "./components/user/ForgotPassword";
import ResetPassword from "./components/user/ResetPassword";
import Authenticate from "./components/Authenticate";
import StaffRoute from "./components/routes/StaffRoute";
import ProtectedRoute from "./components/routes/ProtectedRoute";
import MakeCv from "./components/MakeCv";
import BlankPage from "./components/BlankPage";
import QuestionnaireIntro from "./components/Questionnaire/QuestionnaireIntro";
import QuestionnaireFlow from "./components/Questionnaire/QuestionnaireFlow";
import ProblemSolvingTest from "./components/Questionnaire/ProblemSolvingTest";
import MotivationalSurvey from "./components/Questionnaire/MotivationalSurvey";
import UserDashboard from "./components/user/UserDashboard";
import AdminDashboard from "./components/Admin/admin-dashboard";
import AdminToolsDashboard from "./components/Admin/AdminToolsDashboard";
import AdminUserDetail from "./components/Admin/AdminUserDetail";
import CareerPath from "./components/user/CareerPath";
import NotFound from "./components/404";
import ComputerLiteracyTest from "./components/Questionnaire/ComputerLiteracyTest";
import Settings from "./components/user/Settings";
import AppLayout from "./components/DashboardLayout";
import AuthLayout from "./components/AuthLayout";
import PrivacyPolicy from "./components/PrivacyPolicy";
import VerifyEmail from "./components/user/verify_emails/VerifyEmail";
import ResendVerification from "./components/user/verify_emails/ResendVerification";
import { selectDashboardPath, selectIsAuthenticated } from "./slices/authSlice";

const emailVerificationRequired =
  import.meta.env.REACT_APP_EMAIL_VERIFICATION_REQUIRED?.toLowerCase() === "true";

const HomeRoute = () => {
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const dashboardPath = useSelector(selectDashboardPath);
  const { pathname } = useLocation();

  if (isAuthenticated && pathname === "/") return <Navigate to={dashboardPath} replace />;
  return <Home />;
};

const LANDING_PATHS = new Set(Object.values(SECTION_PATHS));

const shellKey = (pathname) => {
  if (LANDING_PATHS.has(pathname)) return "landing";
  if (
    pathname === "/make" ||
    pathname === "/careerpath" ||
    pathname === "/blank" ||
    pathname === "/onboarding" ||
    pathname === "/user" ||
    pathname === "/questionnaire" ||
    pathname === "/problemsolvingtest" ||
    pathname === "/computerliteracytest" ||
    pathname === "/motivationalsurvey" ||
    pathname === "/settings" ||
    pathname.startsWith("/admin")
  ) {
    return "dashboard";
  }
  if (
    pathname === "/signup" ||
    pathname === "/login" ||
    pathname === "/forgot-password" ||
    pathname === "/verify-email" ||
    pathname === "/resend-verification" ||
    pathname === "/authenticate" ||
    pathname.startsWith("/reset-password")
  ) {
    return "auth";
  }
  return pathname;
};

const AppRoutes = () => {
  const location = useLocation();

  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={shellKey(location.pathname)}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.16, ease: "easeOut" }}
      >
        <AppRouteTable location={location} />
      </motion.div>
    </AnimatePresence>
  );
};

const App = () => {
  useEffect(() => {
    const updateScale = () => {
      if (window.innerWidth < 300) {
        document.documentElement.style.zoom = String(window.innerWidth / 300);
      } else {
        document.documentElement.style.zoom = "";
      }
    };
    updateScale();
    window.addEventListener("resize", updateScale);
    return () => {
      window.removeEventListener("resize", updateScale);
      document.documentElement.style.zoom = "";
    };
  }, []);

  return (
    <Router>
      <div className="app-shell">
        <AppRoutes />
      </div>
    </Router>
  );
};

const AppRouteTable = ({ location }) => (
        <Routes location={location}>
          {/* Public Routes */}
          <Route element={<HomeRoute />}>
            <Route path="/" />
            <Route path="/features" />
            <Route path="/how-it-works" />
            <Route path="/about" />
            <Route path="/faq" />
            <Route path="/project" />
          </Route>
          <Route path="/partnership" element={<Navigate to="/project" replace />} />
          <Route path="/privacy" element={<PrivacyPolicy />} />
          <Route path="/unauthorized" element={
            <div className="min-h-screen flex flex-col items-center justify-center bg-slate-950 text-white px-6 text-center gap-3">
              <p className="text-lg font-bold">Access Denied</p>
              <p className="text-sm text-gray-400">You are not authorized to view this page.</p>
            </div>
          } />
          <Route path="*" element={<NotFound />} />

          {/* Auth Routes with Persistent Top Bar */}
          <Route element={<AuthLayout />}>
            <Route path="/signup" element={<SignUp />} />
            <Route path="/login" element={<LogIn />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password/:uidb64/:token" element={<ResetPassword />} />
            <Route path="/verify-email" element={emailVerificationRequired ? <VerifyEmail /> : <Navigate to="/login" replace state={{ emailVerificationDisabled: true }} />} />
            <Route path="/resend-verification" element={emailVerificationRequired ? <ResendVerification /> : <Navigate to="/login" replace state={{ emailVerificationDisabled: true }} />} />
            <Route path="/authenticate" element={<Authenticate />} />
          </Route>

          {/* Public App Preview Routes (accessible with or without login) */}
          <Route element={<AppLayout />}>
            <Route path="/make" element={<MakeCv />} />
            <Route path="/careerpath" element={<CareerPath />} />
          </Route>

          {/* Protected Routes with Sidebar Layout */}
          <Route element={<ProtectedRoute><AppLayout /></ProtectedRoute>}>
            <Route path="/blank" element={<BlankPage />} />
            <Route path="/onboarding" element={<QuestionnaireIntro />} />
            <Route path="/user" element={<UserDashboard />} />
            <Route path="/questionnaire" element={<QuestionnaireFlow />} />
            <Route path="/problemsolvingtest" element={<ProblemSolvingTest />} />
            <Route path="/computerliteracytest" element={<ComputerLiteracyTest />} />
            <Route path="/motivationalsurvey" element={<MotivationalSurvey />} />
            <Route path="/settings" element={<Settings />} />

            {/* Staff-Only Routes */}
            <Route path="/admin" element={<StaffRoute><AdminDashboard /></StaffRoute>} />
            <Route path="/admin/tools" element={<StaffRoute><AdminToolsDashboard /></StaffRoute>} />
            <Route path="/admin/user/:id" element={<StaffRoute><AdminUserDetail /></StaffRoute>} />
          </Route>
        </Routes>
);

export default App;
