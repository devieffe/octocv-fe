import React, { useState } from "react";
import { FileText, Compass, Users, Settings, Download, ArrowUpRight } from "lucide-react";
import { useNavigate } from "react-router-dom";
import axiosInstance from "../../api/axiosInstance";
import { useTheme } from "../../context/ThemeContext";
import { getApiErrorMessage } from "../../utils/apiError";
import DashboardDialog from "../DashboardDialog";

const AdminToolsDashboard = () => {
  const navigate = useNavigate();
  const { theme } = useTheme();
  const isDark = theme === "dark";
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");

  const handleExport = async () => {
    setExporting(true);
    setError("");
    try {
      const res = await axiosInstance.get("/admin/export-students/", {
        responseType: "blob",
      });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", "students_export.xlsx");
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setError(getApiErrorMessage(err, "Export failed."));
    } finally {
      setExporting(false);
    }
  };

  const tools = [
    {
      title: "Accounts",
      description: "Browse, search, and manage accounts and their data.",
      icon: <Users className="w-5 h-5" />,
      action: () => navigate("/admin"),
    },
    {
      title: "Export students",
      description: "Download an .xlsx spreadsheet of all verified students and grades.",
      icon: <Download className="w-5 h-5" />,
      action: handleExport,
      busy: exporting,
    },
    {
      title: "Career paths",
      description: "Inspect career stages, required skills, and recommended projects.",
      icon: <Compass className="w-5 h-5" />,
      action: () => navigate("/careerpath"),
    },
    {
      title: "CV Maker",
      description: "Run the local CV reader and builder across languages and roles.",
      icon: <FileText className="w-5 h-5" />,
      action: () => navigate("/make"),
    },
    {
      title: "Account settings",
      description: "Update your staff profile, password, and security preferences.",
      icon: <Settings className="w-5 h-5" />,
      action: () => navigate("/settings"),
    },
  ];

  return (
    <div className="max-w-5xl mx-auto space-y-6 sm:space-y-8">
      <div>
        <h1 className="dashboard-heading text-3xl sm:text-4xl font-black">Admin tools</h1>
      </div>

      <DashboardDialog notice={error ? { type: "error", title: "Couldn’t export students", text: error } : null} onClose={() => setError("")} />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {tools.map((tool) => (
          <button
            key={tool.title}
            type="button"
            disabled={tool.busy}
            onClick={tool.action}
            className={`dashboard-card dashboard-interactive text-left group p-6 sm:p-7 disabled:opacity-60 ${
              isDark
                ? "bg-slate-950 hover:bg-slate-950/80"
                : "bg-slate-100 hover:bg-slate-200/70"
            }`}
          >
            <div className="flex items-start justify-between gap-3 mb-3">
              <div className="flex items-center gap-3">
                <div
                  className={`w-11 h-11 rounded-xl flex items-center justify-center ${
                    isDark
                      ? "bg-red-500/10 text-red-400"
                      : "bg-red-500/10 text-red-700"
                  }`}
                >
                  {tool.icon}
                </div>
                <h2 className="text-lg font-bold">
                  {tool.busy ? "Exporting..." : tool.title}
                </h2>
              </div>
              <ArrowUpRight
                className={`w-4 h-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 ${
                  isDark ? "text-gray-500 group-hover:text-white" : "text-slate-400 group-hover:text-slate-900"
                }`}
              />
            </div>
            <p className={`text-sm ${isDark ? "text-gray-400" : "text-slate-600"}`}>
              {tool.description}
            </p>
          </button>
        ))}
      </div>
    </div>
  );
};

export default AdminToolsDashboard;
