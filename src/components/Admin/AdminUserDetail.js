import React, { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useSelector } from "react-redux";
import { ArrowLeft, ChevronDown, Plus } from "lucide-react";
import axiosInstance from "../../api/axiosInstance";
import DashboardDialog from "../DashboardDialog";
import { getApiErrorMessage } from "../../utils/apiError";

const recordTypes = {
  profile: {
    label: "CV profile",
    example: {
      full_name: "", email: "", occupation: "", profile_or_career_objective: "",
      new_profile: "", phone: "", address: "", LinkedIn: "", GitHub: "",
      personal_website_or_portfolio: "", spoken_languages: [], skills: [], new_skills: [],
    },
    heading: "full_name",
    single: true,
  },
  education: {
    label: "Education",
    example: { institution: "", degree: "", location: "", graduation_date: null },
    heading: "institution",
  },
  employment: {
    label: "Employment",
    example: { company: "", position: "", responsibilities: [], location: "", start_date: null, end_date: null },
    heading: "position",
  },
  projects: {
    label: "Projects",
    example: { title: "", description: "", features: [] },
    heading: "title",
  },
  certifications: { label: "Certifications", example: { info: "" }, heading: "info" },
  "pending-email": { label: "Pending email change", example: { new_email: "" }, heading: "new_email", single: true },
};

const identityFields = { first_name: "First name", last_name: "Last name", email: "Email" };
const gradeFields = {
  motivation_grade: "Motivation", computer_literacy_grade: "Computer literacy", problem_solving_grade: "Problem solving",
};
const accessFields = { is_active: "Active", is_email_verified: "Email verified" };
const dateFields = ["graduation_date", "start_date", "end_date"];
const skillFields = ["skills", "new_skills"];
const readonlyFields = ["id", "created_at"];
const labelFor = (field) => ({
  LinkedIn: "LinkedIn", GitHub: "GitHub", new_profile: "Tailored summary", new_skills: "Tailored skills",
})[field] || field.replaceAll("_", " ").replace(/^./, (letter) => letter.toUpperCase());

const card = "dashboard-card dashboard-surface min-w-0 p-5 sm:p-7";
const quietButton = "dashboard-button dashboard-quiet";

function needsJson(item) {
  return typeof item !== "string" || !item || item !== item.trim() || item.includes("\n");
}

function RecordEditor({ editor, setEditor, onSave, busy }) {
  const { values, arrays, jsonFields } = editor;

  return (
    <form onSubmit={onSave} className="dashboard-inset space-y-4 rounded-2xl p-4 sm:p-5">
      <h4 className="font-semibold">{editor.id ? "Edit record" : "New record"}</h4>
      <fieldset disabled={busy} className="grid gap-4 sm:grid-cols-2">
        {Object.entries(values).map(([field, value]) => {
          const isList = arrays.includes(field);
          const multiline = isList || ["description", "profile_or_career_objective", "new_profile"].includes(field);
          const change = (event) => setEditor({ ...editor, values: { ...values, [field]: event.target.value } });
          return (
            <label key={field} className={`block min-w-0 space-y-1.5 text-sm font-medium ${multiline ? "sm:col-span-2" : ""}`}>
              <span>{labelFor(field)}{dateFields.includes(field) ? " (date ID)" : ""}</span>
              {multiline ? (
                <>
                  <textarea className="dashboard-input block" rows={3} value={value} onChange={change} />
                  {isList && <span className="dashboard-muted block text-xs">
                    {jsonFields.includes(field) ? "Keep the existing JSON array format." : "Enter one item per line."}
                    {skillFields.includes(field) && " Use skill IDs."}
                  </span>}
                </>
              ) : (
                <input className="dashboard-input block" type={field.endsWith("email") ? "email" : "text"} value={value} onChange={change} />
              )}
            </label>
          );
        })}
      </fieldset>
      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" className={quietButton} disabled={busy} onClick={() => setEditor(null)}>Cancel</button>
        <button type="submit" className="dashboard-button dashboard-primary" disabled={busy}>{busy ? "Saving…" : "Save record"}</button>
      </div>
    </form>
  );
}

export default function AdminUserDetail() {
  const { id } = useParams();
  return <AccountPage key={id} id={id} />;
}

function AccountPage({ id }) {
  const navigate = useNavigate();
  const viewerId = useSelector((state) => state.auth.user?.id);
  const [user, setUser] = useState(null);
  const [accountDraft, setAccountDraft] = useState(null);
  const [records, setRecords] = useState({});
  const [openSections, setOpenSections] = useState({});
  const [editor, setEditor] = useState(null);
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const base = `/api/admin/users/${id}/`;

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    Promise.all([axiosInstance.get(base, { signal }), axiosInstance.get(`${base}records/`, { signal })])
      .then(([account, data]) => {
        if (signal.aborted) return;
        setUser(account.data);
        setAccountDraft(account.data);
        setRecords(data.data);
      })
      .catch((error) => {
        if (signal.aborted) return;
        setLoadFailed(true);
        setNotice({ type: "error", title: "Couldn’t open account", text: getApiErrorMessage(error, "Unable to load this account.") });
      });
    return () => controller.abort();
  }, [base, attempt]);

  const run = async (action, title, text, errorTitle) => {
    if (busy) return;
    setBusy(true);
    try {
      await action();
      if (title) setNotice({ type: "success", title, text });
    } catch (error) {
      setNotice({ type: "error", title: errorTitle, text: getApiErrorMessage(error, "Please try again.") });
    } finally {
      setBusy(false);
    }
  };

  const accountChanges = {};
  if (user && accountDraft) {
    const fields = [...Object.keys(identityFields), ...Object.keys(gradeFields), ...Object.keys(accessFields)];
    if (user.can_manage_roles) fields.push("is_staff");
    for (const field of fields) {
      const value = accountDraft[field];
      if (value !== user[field]) accountChanges[field] = value;
    }
  }
  const hasAccountChanges = Boolean(Object.keys(accountChanges).length);
  const updateAccountField = (field, value) => setAccountDraft((previous) => ({ ...previous, [field]: value }));

  const saveAccount = (event) => {
    event.preventDefault();
    if (!hasAccountChanges) return;
    run(async () => {
      const { data } = await axiosInstance.patch(base, accountChanges);
      setUser(data);
      setAccountDraft(data);
    }, "Account saved", "Your changes have been applied.", "Couldn’t save account");
  };

  const startEditing = (kind, record) => {
    const { example } = recordTypes[kind];
    const source = record || (kind === "profile" ? { ...example, full_name: user.full_name, email: user.email } : example);
    const fields = Object.entries(source).filter(([field]) => !readonlyFields.includes(field));
    const arrays = fields.filter(([field, value]) => Array.isArray(example[field]) || Array.isArray(value)).map(([field]) => field);
    const jsonFields = arrays.filter((field) => (
      !skillFields.includes(field) && Array.isArray(source[field]) && source[field].some(needsJson)
    ));
    const values = Object.fromEntries(fields.map(([field, value]) => {
      if (!Array.isArray(value)) return [field, value ?? ""];
      return [field, jsonFields.includes(field) ? JSON.stringify(value, null, 2) : value.join("\n")];
    }));
    setEditor({ kind, id: record?.id, arrays, jsonFields, values, initialValues: values });
  };

  const saveRecord = (event) => {
    event.preventDefault();
    run(async () => {
      const { kind, id: recordId, arrays, jsonFields, values, initialValues } = editor;
      const payload = {};
      for (const [field, value] of Object.entries(values)) {
        if (recordId && value === initialValues[field]) continue;
        if (!arrays.includes(field)) {
          payload[field] = value === "" && dateFields.includes(field) ? null : value;
          continue;
        }
        if (jsonFields.includes(field)) {
          try {
            payload[field] = JSON.parse(value);
            if (!Array.isArray(payload[field])) throw new Error();
          } catch {
            throw new Error(`${labelFor(field)} must be a valid JSON array.`);
          }
          continue;
        }
        payload[field] = String(value).split("\n").map((line) => line.trim()).filter(Boolean);
      }

      const path = `${base}records/${kind}/`;
      const { data } = recordId
        ? await axiosInstance.patch(`${path}${recordId}/`, payload)
        : await axiosInstance.post(path, payload);
      setRecords((previous) => ({
        ...previous,
        [kind]: recordId ? previous[kind].map((record) => record.id === recordId ? data : record) : [...(previous[kind] || []), data],
      }));
      setEditor(null);
    }, "Record saved", "The account data has been updated.", "Couldn’t save record");
  };

  const confirmDeleteRecord = (kind, record) => setNotice({
    type: "danger",
    title: "Delete this record?",
    text: `“${record[recordTypes[kind].heading] || recordTypes[kind].label}” will be permanently removed from this account.`,
    actionLabel: "Delete record",
    onAction: () => run(async () => {
      await axiosInstance.delete(`${base}records/${kind}/${record.id}/`);
      setRecords((previous) => ({ ...previous, [kind]: previous[kind].filter((item) => item.id !== record.id) }));
      setEditor((current) => current?.kind === kind && current.id === record.id ? null : current);
    }, "Record deleted", "The record was removed from this account.", "Couldn’t delete record"),
  });

  const confirmDeleteAccount = () => setNotice({
    type: "danger",
    title: "Delete this account?",
    text: `This permanently deletes ${user.full_name} and their account data.`,
    actionLabel: "Delete account",
    onAction: () => run(async () => {
      await axiosInstance.delete(base);
      navigate("/admin", { replace: true, state: { deletedAccount: user.full_name } });
    }, null, null, "Couldn’t delete account"),
  });

  return (
    <div className="mx-auto max-w-5xl space-y-5 sm:space-y-6">
      <Link to="/admin" className="dashboard-muted inline-flex min-h-10 items-center gap-2 rounded-lg text-sm font-semibold hover:underline">
        <ArrowLeft size={16} aria-hidden="true" /> Back to accounts
      </Link>
      <DashboardDialog notice={notice} onClose={() => setNotice(null)} />

      {!user ? (
        <section className={`${card} space-y-4`}>
          <h1 className="text-xl font-bold">{loadFailed ? "Account unavailable" : "Loading account…"}</h1>
          {loadFailed && <button type="button" className={quietButton} onClick={() => {
            setLoadFailed(false);
            setAttempt((previous) => previous + 1);
          }}>Try again</button>}
        </section>
      ) : (
        <>
          <header className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <h1 className="dashboard-heading min-w-0 break-words text-3xl font-black sm:text-4xl">{user.full_name}</h1>
            <span className="dashboard-quiet rounded-full px-3 py-1 text-xs font-semibold">
              {user.is_superuser ? "Superadmin" : user.is_staff ? "Administrator" : "User"}
            </span>
          </header>

          <form className={`${card} space-y-5`} onSubmit={saveAccount}>
            <h2 className="text-xl font-bold">Account details</h2>
            <fieldset disabled={busy} className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-3">
                {Object.entries(identityFields).map(([field, label]) => (
                  <label key={field} className="block min-w-0 space-y-1.5 text-sm font-medium">
                    <span>{label}</span>
                    <input className="dashboard-input block" type={field === "email" ? "email" : "text"} value={accountDraft[field] ?? ""} onChange={(event) => updateAccountField(field, event.target.value)} />
                  </label>
                ))}
              </div>

              <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm font-medium">
                {Object.entries(accessFields).map(([field, label]) => (
                  <label key={field} className="inline-flex min-h-10 items-center gap-2">
                    <input type="checkbox" className="size-4 accent-[#b6333b]" checked={accountDraft[field]} disabled={field === "is_active" && viewerId === user.id} onChange={(event) => updateAccountField(field, event.target.checked)} />
                    {label}
                  </label>
                ))}
                {user.can_manage_roles && (
                  <label className="inline-flex min-h-10 items-center gap-2">
                    <input type="checkbox" className="size-4 accent-[#b6333b]" checked={accountDraft.is_staff} onChange={(event) => updateAccountField("is_staff", event.target.checked)} />
                    Administrator access
                  </label>
                )}
              </div>

              <details className="dashboard-inset group rounded-xl px-4">
                <summary className="dashboard-summary flex min-h-12 cursor-pointer items-center justify-between gap-3 rounded-xl text-sm font-semibold">
                  Assessment grades <ChevronDown size={16} aria-hidden="true" className="group-open:rotate-180" />
                </summary>
                <div className="grid gap-4 pb-4 sm:grid-cols-3">
                  {Object.entries(gradeFields).map(([field, label]) => (
                    <label key={field} className="block min-w-0 space-y-1.5 text-sm font-medium">
                      <span>{label}</span>
                      <input
                        className="dashboard-input block"
                        type="number"
                        min="0"
                        value={accountDraft[field] ?? ""}
                        onChange={(event) => updateAccountField(field, event.target.value === "" ? null : event.target.valueAsNumber)}
                        onInvalid={(event) => { event.currentTarget.closest("details").open = true; }}
                      />
                    </label>
                  ))}
                </div>
              </details>
            </fieldset>
            <button type="submit" className="dashboard-button dashboard-primary" disabled={busy || !hasAccountChanges}>{busy ? "Please wait…" : "Save account"}</button>
          </form>

          <section className={`${card} space-y-3`}>
            <h2 className="pb-1 text-xl font-bold">Account data</h2>
            {Object.entries(recordTypes).map(([kind, info]) => {
              const items = records[kind] || [];
              const isOpen = Boolean(openSections[kind]);
              return (
                <section key={kind} className="dashboard-inset rounded-2xl">
                  <h3>
                    <button type="button" aria-expanded={isOpen} aria-controls={`account-data-${kind}`} onClick={() => setOpenSections({ ...openSections, [kind]: !isOpen })} className="flex min-h-14 w-full items-center justify-between gap-3 rounded-2xl px-4 py-3 text-left text-sm font-semibold sm:px-5">
                      {info.label}
                      <span className="dashboard-muted flex items-center gap-3">
                        {items.length ? <span className="tabular-nums">{items.length}</span> : null}
                        <ChevronDown size={16} aria-hidden="true" className={isOpen ? "rotate-180" : ""} />
                      </span>
                    </button>
                  </h3>
                  <div id={`account-data-${kind}`} hidden={!isOpen} className="space-y-3 px-4 pb-4 sm:px-5">
                    {isOpen && items.map((record) => {
                      if (editor?.kind === kind && editor.id === record.id) {
                        return <RecordEditor key={record.id} editor={editor} setEditor={setEditor} onSave={saveRecord} busy={busy} />;
                      }
                      return (
                        <article key={record.id} className="dashboard-surface space-y-3 rounded-xl p-4">
                          <h4 className="break-words text-sm font-semibold">{record[info.heading] || "Record"}</h4>
                          <dl className="grid gap-3 text-sm sm:grid-cols-2">
                            {Object.entries(record).filter(([field, value]) => (
                              field !== "id" && field !== info.heading && value != null && value !== "" && (!Array.isArray(value) || value.length > 0)
                            )).map(([field, value]) => (
                              <div key={field} className="min-w-0">
                                <dt className="dashboard-muted text-xs">{labelFor(field)}</dt>
                                <dd className="break-words">{Array.isArray(value) ? value.join(", ") : String(value)}</dd>
                              </div>
                            ))}
                          </dl>
                          <div className="flex flex-wrap gap-2">
                            <button type="button" className={quietButton} disabled={busy} onClick={() => startEditing(kind, record)}>Edit</button>
                            <button type="button" className="dashboard-button dashboard-danger" disabled={busy} onClick={() => confirmDeleteRecord(kind, record)}>Delete</button>
                          </div>
                        </article>
                      );
                    })}
                    {isOpen && editor?.kind === kind && !editor.id && <RecordEditor editor={editor} setEditor={setEditor} onSave={saveRecord} busy={busy} />}
                    {isOpen && !items.length && editor?.kind !== kind && <p className="dashboard-muted text-sm">No records yet.</p>}
                    {isOpen && !(info.single && items.length) && editor?.kind !== kind && (
                      <button type="button" className={quietButton} disabled={busy} onClick={() => startEditing(kind)}><Plus size={16} aria-hidden="true" /> Add record</button>
                    )}
                  </div>
                </section>
              );
            })}
          </section>

          {viewerId !== user.id && (
            <section className={`${card} flex flex-wrap items-center justify-between gap-3`}>
              <h2 className="text-base font-semibold">Delete account and data</h2>
              <button type="button" className="dashboard-button dashboard-danger dashboard-quiet" disabled={busy} onClick={confirmDeleteAccount}>Delete account</button>
            </section>
          )}
        </>
      )}
    </div>
  );
}
