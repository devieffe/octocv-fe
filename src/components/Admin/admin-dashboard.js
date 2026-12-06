import React, { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import axiosInstance from "../../api/axiosInstance";
import { Search, Download, ArrowUpRight } from "lucide-react";
import { useTheme } from "../../context/ThemeContext";
import { getApiErrorMessage } from "../../utils/apiError";
import { createRealtimeClient } from "@neon/realtime/client";
import DashboardDialog from "../DashboardDialog";

export default function AdminDashboard() {
  const { theme } = useTheme();
  const isDark = theme === "dark";
  const navigate = useNavigate();
  const location = useLocation();

  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState("");
  const [ordering, setOrdering] = useState("date_joined");
  const [page, setPage] = useState(1);
  const [next, setNext] = useState(null);
  const [previous, setPrevious] = useState(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [notice, setNotice] = useState(() => location.state?.deletedAccount ? {
    type: "success", title: "Account deleted", text: `${location.state.deletedAccount} was removed.`,
  } : null);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    if (location.state?.deletedAccount) {
      navigate(`${location.pathname}${location.search}`, { replace: true, state: null });
    }
  }, [location.pathname, location.search, location.state, navigate]);

  useEffect(() => {
    let active = true;
    let client, subscription, timer;
    const fetchQuery = () => axiosInstance.post("/api/admin/live-accounts/").then((response) => response.data);
    fetchQuery().then(({ url, query }) => {
      if (!active) return;
      client = createRealtimeClient({ url });
      subscription = client.subscribe(query);
      subscription.onUpdate((update) => {
        if (active && update.type === "changes") setRevision((value) => value + 1);
      });
      timer = setInterval(() => {
        fetchQuery().then(({ query: next }) => { if (active) subscription.renew(next); }).catch(() => {});
      }, 45000);
    }).catch(() => {}); // The normal account list remains usable if Realtime is unavailable.
    return () => { active = false; clearInterval(timer); subscription?.unsubscribe(); client?.close(); };
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadFailed(false);
    const params = new URLSearchParams({ search, ordering, page });
    axiosInstance
      .get(`/api/admin/users/?${params}`)
      .then((res) => {
        if (!active) return;
        setUsers(res.data.results || []);
        setNext(res.data.next);
        setPrevious(res.data.previous);
      })
      .catch((err) => {
        if (!active) return;
        setUsers([]);
        setLoadFailed(true);
        setNotice((previous) => previous || {
          type: "error", title: "Couldn’t load accounts", text: getApiErrorMessage(err, "Please try again."),
        });
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [search, ordering, page, revision]);

  const handleExportExcel = async () => {
    setExporting(true);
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
      setNotice({ type: "error", title: "Couldn’t export students", text: getApiErrorMessage(err, "Please try again.") });
    } finally {
      setExporting(false);
    }
  };

  const controlClass = `rounded-xl text-sm transition-colors ${
    isDark
      ? "bg-slate-950 text-white placeholder-gray-500"
      : "bg-slate-100 text-slate-900 placeholder-slate-400"
  }`;

  return (
    <div className="max-w-6xl mx-auto space-y-6 sm:space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="dashboard-heading text-3xl sm:text-4xl font-black">Accounts</h1>
        </div>

        <button
          type="button"
          onClick={handleExportExcel}
          disabled={exporting}
          className={`inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold transition disabled:opacity-50 ${
            isDark
              ? "bg-white/10 hover:bg-white/15 text-white"
              : "bg-slate-100 hover:bg-slate-200 text-slate-900"
          }`}
        >
          <Download className="w-4 h-4" />
          {exporting ? "Exporting…" : "Export students"}
        </button>
      </div>

      {/* Controls */}
      <section className="flex flex-wrap items-center gap-3">
        <div className="relative w-full max-w-sm flex-grow sm:basis-52">
          <Search
            className={`absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none ${
              isDark ? "text-gray-500" : "text-slate-400"
            }`}
            size={17}
            aria-hidden="true"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Search by name or email..."
            aria-label="Search users by name or email"
            className={`w-full pl-10 pr-4 py-2.5 ${controlClass}`}
          />
        </div>

        <select
          value={ordering}
          onChange={(e) => {
            setPage(1);
            setOrdering(e.target.value);
          }}
          className={`px-4 py-2.5 ${controlClass}`}
          aria-label="Sort users"
        >
          <option value="full_name">Name (A–Z)</option>
          <option value="-full_name">Name (Z–A)</option>
          <option value="email">Email (A–Z)</option>
          <option value="-email">Email (Z–A)</option>
          <option value="date_joined">Date Joined (Oldest)</option>
          <option value="-date_joined">Date Joined (Newest)</option>
        </select>
      </section>

      <DashboardDialog notice={notice} onClose={() => setNotice(null)} />

      {/* User List */}
      {loading ? (
        <section className="grid gap-4">
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              className={`h-24 animate-pulse rounded-2xl ${
                isDark ? "bg-slate-950" : "bg-slate-100"
              }`}
            />
          ))}
        </section>
      ) : loadFailed ? (
        <section className="dashboard-card dashboard-surface space-y-4 p-6 text-center">
          <p className="dashboard-muted text-sm">Accounts are unavailable.</p>
          <button type="button" className="dashboard-button dashboard-quiet" onClick={() => setRevision((value) => value + 1)}>Try again</button>
        </section>
      ) : users.length === 0 ? (
        <div
          className={`rounded-2xl p-10 text-center text-sm ${
            isDark
              ? "bg-slate-950 text-gray-400"
              : "bg-slate-100 text-slate-500"
          }`}
        >
          <p>{search ? "No accounts match your search." : "No accounts found."}</p>
          {search && <button type="button" className="dashboard-button dashboard-quiet mt-3" onClick={() => { setSearch(""); setPage(1); }}>Clear search</button>}
        </div>
      ) : (
        <section className="grid gap-3">
          {users.map((u) => (
            <Link
              key={u.id}
              to={`/admin/user/${u.id}`}
              className={`dashboard-card flex items-center justify-between gap-4 p-5 transition-colors sm:p-6 ${
                isDark
                  ? "bg-slate-950 hover:bg-slate-950/80"
                  : "bg-slate-100 hover:bg-slate-200/70"
              }`}
            >
              <div className="min-w-0">
                <h3 className="font-bold text-base truncate">
                  {u.full_name}
                </h3>
                <p className={`text-sm truncate ${isDark ? "text-gray-400" : "text-slate-600"}`}>
                  {u.email}
                </p>
                <p className={`text-xs mt-1 ${isDark ? "text-gray-500" : "text-slate-400"}`}>
                  Joined {new Date(u.date_joined).toLocaleDateString()}
                </p>
                {(u.is_superuser || u.is_staff) && <span className={`inline-flex mt-2 rounded-full px-2 py-0.5 text-xs font-semibold ${isDark ? "bg-red-400/10 text-red-300" : "bg-red-500/10 text-red-700"}`}>
                  {u.is_superuser ? "Superadmin" : "Administrator"}
                </span>}
              </div>

              <ArrowUpRight size={20} className="dashboard-muted shrink-0" aria-hidden="true" />
            </Link>
          ))}
        </section>
      )}

      {/* Pagination */}
      {!loading && users.length > 0 && (next || previous) && (
        <nav className="flex justify-center items-center gap-4 pt-2" aria-label="Pagination Navigation">
          <button
            type="button"
            onClick={() => previous && setPage((p) => p - 1)}
            disabled={!previous}
            className={`px-4 py-2 rounded-xl text-sm font-semibold disabled:opacity-40 transition ${
              isDark
                ? "bg-white/5 text-gray-200 hover:bg-white/10"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            Previous
          </button>
          <span className={`text-xs font-semibold ${isDark ? "text-gray-400" : "text-slate-600"}`}>
            Page {page}
          </span>
          <button
            type="button"
            onClick={() => next && setPage((p) => p + 1)}
            disabled={!next}
            className={`px-4 py-2 rounded-xl text-sm font-semibold disabled:opacity-40 transition ${
              isDark
                ? "bg-white/5 text-gray-200 hover:bg-white/10"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            Next
          </button>
        </nav>
      )}
    </div>
  );
}
