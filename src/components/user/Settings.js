import React, { useEffect, useState } from "react";
import axiosInstance from "../../api/axiosInstance";
import { useSelector, useDispatch } from "react-redux";
import { useNavigate } from "react-router-dom";
import { logout, updateUser } from "../../slices/authSlice";
import { resetAllQuizzes } from "../../slices/questionnaireSlice";
import { getApiErrorMessage } from "../../utils/apiError";
import { ChevronDown, RotateCcw, Wand2, Eye, EyeOff } from "lucide-react";
import DashboardDialog from "../DashboardDialog";
import {
  validateFullName,
  splitFullName,
  validatePasswordLength,
  generateStrongPassword,
} from "../../utils/validation";

const Settings = () => {
  const user = useSelector((state) => state.auth?.user || {});
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    full_name: [user?.first_name, user?.last_name].filter(Boolean).join(" "),
    occupation: user?.general_info?.occupation || "",
    phone: user?.general_info?.phone || "",
    address: user?.general_info?.address || "",
    LinkedIn: user?.general_info?.LinkedIn || "",
    GitHub: user?.general_info?.GitHub || "",
    personal_website_or_portfolio: user?.general_info?.personal_website_or_portfolio || "",
    new_email: "",
    old_password: "",
    new_password: "",
    confirm_password: "",
    delete_password: "",
  });

  const [loadingSection, setLoadingSection] = useState("");
  const [feedback, setFeedback] = useState(null);
  const [emailVerifyUrl, setEmailVerifyUrl] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const emailVerificationRequired =
    import.meta.env.REACT_APP_EMAIL_VERIFICATION_REQUIRED?.toLowerCase() === "true";

  useEffect(() => {
    let active = true;
    axiosInstance
      .get("/api/profile/show/")
      .then((res) => {
        const info = res.data?.user_info;
        if (!active || !info) return;
        dispatch(updateUser(info));
        setFormData((prev) => ({
          ...prev,
          full_name: [info.first_name, info.last_name].filter(Boolean).join(" "),
          occupation: info.general_info?.occupation || "",
          phone: info.general_info?.phone || "",
          address: info.general_info?.address || "",
          LinkedIn: info.general_info?.LinkedIn || "",
          GitHub: info.general_info?.GitHub || "",
          personal_website_or_portfolio:
            info.general_info?.personal_website_or_portfolio || "",
        }));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [dispatch]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleGenerateNewPassword = () => {
    const generated = generateStrongPassword(14);
    setFormData((prev) => ({
      ...prev,
      new_password: generated,
      confirm_password: generated,
    }));
    setShowNewPassword(true);
  };

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    setFeedback(null);

    const nameCheck = validateFullName(formData.full_name);
    if (nameCheck !== true) {
      setFeedback({ type: "error", text: nameCheck });
      return;
    }

    const { first_name, last_name } = splitFullName(formData.full_name);
    setLoadingSection("profile");
    try {
      const payload = {
        first_name,
        last_name,
        occupation: formData.occupation.trim(),
        phone: formData.phone.trim(),
        address: formData.address.trim(),
        LinkedIn: formData.LinkedIn.trim(),
        GitHub: formData.GitHub.trim(),
        personal_website_or_portfolio: formData.personal_website_or_portfolio.trim(),
      };
      const res = await axiosInstance.put("/api/profile/update/", payload);
      if (res.data?.user_info) {
        dispatch(updateUser(res.data.user_info));
      } else {
        dispatch(updateUser({ first_name, last_name }));
      }
      setFeedback({ type: "success", title: "Profile saved", text: "Your profile details are up to date." });
    } catch (error) {
      setFeedback({
        type: "error",
        text: getApiErrorMessage(error, "Profile update failed."),
      });
    } finally {
      setLoadingSection("");
    }
  };

  const handleRequestEmailChange = async (e) => {
    e.preventDefault();
    setFeedback(null);
    if (!formData.new_email.trim()) {
      setFeedback({ type: "error", text: "Please enter a new email address." });
      return;
    }
    setLoadingSection("email");
    try {
      const res = await axiosInstance.post("/api/email/request-change/", {
        new_email: formData.new_email.trim(),
      });
      if (res.data?.verify_email_url) {
        setEmailVerifyUrl(res.data.verify_email_url);
        setFeedback({ type: "success", title: "Check your email", text: res.data?.message || "Use the confirmation link to update your email address." });
      } else {
        const updatedEmail = res.data?.email || formData.new_email.trim();
        dispatch(updateUser({ email: updatedEmail, is_email_verified: true }));
        setFormData((prev) => ({ ...prev, new_email: "" }));
        setFeedback({ type: "success", title: "Email updated", text: "Use your new email address the next time you sign in." });
      }
    } catch (error) {
      setFeedback({
        type: "error",
        text: getApiErrorMessage(error, "Failed to request email change."),
      });
    } finally {
      setLoadingSection("");
    }
  };

  const handleConfirmEmailLocal = async () => {
    if (!emailVerifyUrl) return;
    setLoadingSection("email");
    try {
      const token = new URL(emailVerifyUrl).searchParams.get("token");
      const res = await axiosInstance.get(`/api/email/confirm-change/?token=${encodeURIComponent(token)}`);
      dispatch(updateUser({ email: formData.new_email.trim(), is_email_verified: true }));
      setFormData((prev) => ({ ...prev, new_email: "" }));
      setEmailVerifyUrl("");
      setFeedback({ type: "success", title: "Email updated", text: res.data?.message || "Use your new email address the next time you sign in." });
    } catch (error) {
      setFeedback({ type: "error", text: getApiErrorMessage(error, "Could not confirm email change.") });
    } finally {
      setLoadingSection("");
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setFeedback(null);
    if (!formData.old_password || !formData.new_password) {
      setFeedback({ type: "error", text: "Please fill in both old and new passwords." });
      return;
    }
    const pwdCheck = validatePasswordLength(formData.new_password);
    if (pwdCheck !== true) {
      setFeedback({ type: "error", text: pwdCheck });
      return;
    }
    if (formData.new_password !== formData.confirm_password) {
      setFeedback({ type: "error", text: "New passwords do not match." });
      return;
    }
    if (formData.old_password === formData.new_password) {
      setFeedback({ type: "error", text: "New password must differ from current password." });
      return;
    }

    setLoadingSection("password");
    try {
      await axiosInstance.post("/api/password/change/", {
        old_password: formData.old_password,
        new_password: formData.new_password,
      });
      setFormData((prev) => ({
        ...prev,
        old_password: "",
        new_password: "",
        confirm_password: "",
      }));
      setFeedback({ type: "success", title: "Password changed", text: "Use your new password the next time you sign in." });
    } catch (error) {
      setFeedback({
        type: "error",
        text: getApiErrorMessage(error, "Password change failed."),
      });
    } finally {
      setLoadingSection("");
    }
  };

  const handleRetakeAssessments = async () => {
    setLoadingSection("tests");
    setFeedback(null);
    try {
      await axiosInstance.post("/api/clear-tests/");
      dispatch(resetAllQuizzes());
      dispatch(
        updateUser({
          motivation_grade: null,
          computer_literacy_grade: null,
          problem_solving_grade: null,
        })
      );
      navigate("/onboarding");
    } catch (error) {
      setFeedback({
        type: "error",
        text: getApiErrorMessage(error, "Failed to reset assessments."),
      });
    } finally {
      setLoadingSection("");
    }
  };

  const handleDeleteAccount = (e) => {
    e.preventDefault();
    if (!formData.delete_password) {
      setFeedback({ type: "error", text: "Enter your password to confirm account deletion." });
      return;
    }
    setFeedback({
      type: "danger",
      title: "Delete your account?",
      text: "Your profile, CVs, and assessment history will be permanently deleted.",
      actionLabel: "Delete account",
      onAction: deleteAccount,
    });
  };

  const deleteAccount = async () => {
    setLoadingSection("delete");
    setFeedback(null);
    try {
      await axiosInstance.delete("/api/profile/delete/", {
        data: { password: formData.delete_password },
      });
      dispatch(resetAllQuizzes());
      dispatch(logout());
      navigate("/login");
    } catch (error) {
      setFeedback({
        type: "error",
        text: getApiErrorMessage(error, "Account deletion failed."),
      });
    } finally {
      setLoadingSection("");
    }
  };

  const cardClass = "dashboard-card dashboard-surface min-w-0 p-5 sm:p-7";
  const labelClass = "mb-1.5 block text-sm font-medium";
  const inputClass = "dashboard-input block";
  const primaryBtn = "dashboard-button dashboard-primary";
  const saving = Boolean(loadingSection);

  return (
    <div className="max-w-4xl mx-auto space-y-6 sm:space-y-8">
      <h1 className="dashboard-heading text-3xl sm:text-4xl font-black">Settings</h1>

      <DashboardDialog notice={feedback} onClose={() => setFeedback(null)} />

      {/* Profile */}
      <form
        onSubmit={handleUpdateProfile}
        className={cardClass}
      >
        <div className="mb-5">
          <h2 className="text-xl font-bold">Profile details</h2>
        </div>

        <fieldset disabled={saving} className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className={labelClass} htmlFor="full_name">Full name</label>
            <input id="full_name" name="full_name" placeholder="e.g. Alex Cohen" value={formData.full_name} onChange={handleChange} className={inputClass} required />
          </div>
          <div>
            <label className={labelClass} htmlFor="occupation">Occupation</label>
            <input id="occupation" name="occupation" placeholder="e.g. Full Stack Developer" value={formData.occupation} onChange={handleChange} className={inputClass} />
          </div>
          <div>
            <label className={labelClass} htmlFor="phone">Phone</label>
            <input id="phone" name="phone" placeholder="+1 555 000 0000" value={formData.phone} onChange={handleChange} className={inputClass} />
          </div>
          <div>
            <label className={labelClass} htmlFor="address">Location</label>
            <input id="address" name="address" placeholder="City, Country" value={formData.address} onChange={handleChange} className={inputClass} />
          </div>
          <div>
            <label className={labelClass} htmlFor="LinkedIn">LinkedIn URL</label>
            <input id="LinkedIn" name="LinkedIn" placeholder="https://linkedin.com/in/..." value={formData.LinkedIn} onChange={handleChange} className={inputClass} />
          </div>
          <div>
            <label className={labelClass} htmlFor="GitHub">GitHub URL</label>
            <input id="GitHub" name="GitHub" placeholder="https://github.com/..." value={formData.GitHub} onChange={handleChange} className={inputClass} />
          </div>
          <div>
            <label className={labelClass} htmlFor="personal_website_or_portfolio">Portfolio URL</label>
            <input id="personal_website_or_portfolio" name="personal_website_or_portfolio" placeholder="https://..." value={formData.personal_website_or_portfolio} onChange={handleChange} className={inputClass} />
          </div>
        </fieldset>

        <div className="mt-5">
          <button type="submit" disabled={saving} className={primaryBtn}>
            {loadingSection === "profile" ? "Saving..." : "Save profile"}
          </button>
        </div>
      </form>

      <section aria-label="Sign-in details" className="grid grid-cols-1 gap-5 md:grid-cols-2 sm:gap-6">
        <form onSubmit={handleRequestEmailChange} className={cardClass}>
          <h2 className="mb-1 text-xl font-bold">Change email</h2>
          <p className="dashboard-muted mb-4 break-words text-sm">Current email: {user?.email || "—"}</p>
          <fieldset disabled={saving} className="min-w-0 space-y-3">
            <label className="block">
              <span className={labelClass}>New email address</span>
              <input
                type="email"
                name="new_email"
                autoComplete="email"
                placeholder="you@example.com"
                value={formData.new_email}
                onChange={handleChange}
                className={inputClass}
              />
            </label>
            <button type="submit" className={primaryBtn}>
              {loadingSection === "email" ? "Please wait…" : emailVerificationRequired ? "Request change" : "Update email"}
            </button>
          </fieldset>
          {emailVerifyUrl && (
            <button type="button" onClick={handleConfirmEmailLocal} disabled={saving} className="dashboard-button dashboard-quiet mt-3">
              Confirm email change
            </button>
          )}
        </form>

        <form
          onSubmit={handlePasswordChange}
          className={cardClass}
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xl font-bold">Change password</h2>
            <button
              type="button"
              onClick={handleGenerateNewPassword}
              disabled={saving}
              className="dashboard-button dashboard-quiet"
            >
              <Wand2 size={12} />
              Generate
            </button>
          </div>
          <fieldset disabled={saving} className="min-w-0 space-y-3">
            <label className="block">
              <span className={labelClass}>Current password</span>
              <input type="password" name="old_password" autoComplete="current-password" value={formData.old_password} onChange={handleChange} className={inputClass} />
            </label>
            <div>
              <label className={labelClass} htmlFor="settings-new-password">New password</label>
              <div className="relative">
                <input
                  type={showNewPassword ? "text" : "password"}
                  id="settings-new-password"
                  name="new_password"
                  autoComplete="new-password"
                  placeholder="Minimum 6 chars"
                  value={formData.new_password}
                  onChange={handleChange}
                  className={`${inputClass} dashboard-input-with-action`}
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword((prev) => !prev)}
                  aria-label={showNewPassword ? "Hide new passwords" : "Show new passwords"}
                  className="dashboard-muted absolute inset-y-0 right-0 grid w-11 place-items-center rounded-xl"
                >
                  {showNewPassword ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
                </button>
              </div>
            </div>
            <label className="block">
              <span className={labelClass}>Confirm new password</span>
              <input
                type={showNewPassword ? "text" : "password"}
                name="confirm_password"
                autoComplete="new-password"
                value={formData.confirm_password}
                onChange={handleChange}
                className={inputClass}
              />
            </label>
            <button type="submit" className={primaryBtn}>
              {loadingSection === "password" ? "Updating..." : "Update password"}
            </button>
          </fieldset>
        </form>
      </section>

      <section className={`${cardClass} flex flex-wrap items-center justify-between gap-4`}>
        <div>
          <h2 className="text-xl font-bold">Assessments</h2>
          <p className="dashboard-muted mt-1 text-sm">Reset your grades to retake the onboarding quizzes.</p>
        </div>
        <button
          type="button"
          onClick={() => setFeedback({
            type: "confirm",
            title: "Retake assessments?",
            text: "This clears your current grades and restarts the onboarding quizzes.",
            actionLabel: "Reset grades",
            onAction: handleRetakeAssessments,
          })}
          disabled={saving}
          className="dashboard-button dashboard-quiet"
        >
          <RotateCcw size={16} aria-hidden="true" />
          {loadingSection === "tests" ? "Resetting…" : "Retake assessments"}
        </button>
      </section>

      {/* Danger Zone */}
      <details className={`${cardClass} group`}>
        <summary className="dashboard-summary dashboard-danger flex cursor-pointer items-center justify-between gap-3 rounded-lg font-semibold">
          Delete account <ChevronDown size={16} aria-hidden="true" className="group-open:rotate-180" />
        </summary>
        <p className="dashboard-muted mb-4 mt-2 text-sm">
          This permanently deletes your profile, CVs, and test history.
        </p>
        <form onSubmit={handleDeleteAccount} className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <label className="block min-w-0 flex-1">
            <span className={labelClass}>Current password</span>
            <input
              type="password"
              name="delete_password"
              autoComplete="current-password"
              value={formData.delete_password}
              onChange={handleChange}
              className={inputClass}
              disabled={saving}
            />
          </label>
          <button
            type="submit"
            disabled={saving}
            className={`${primaryBtn} shrink-0`}
          >
            {loadingSection === "delete" ? "Deleting..." : "Delete account"}
          </button>
        </form>
      </details>
    </div>
  );
};

export default Settings;
