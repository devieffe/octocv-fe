import React from "react";
import { Dialog, DialogBackdrop, DialogDescription, DialogPanel, DialogTitle } from "@headlessui/react";
import { CircleAlert, CircleCheck, Info, X } from "lucide-react";
import AuthCardBackground from "./AuthCardBackground";
import { useTheme } from "../context/ThemeContext";

export default function DashboardDialog({ notice, onClose }) {
  const { theme } = useTheme();
  if (!notice) return null;

  const isDark = theme === "dark";
  const { type, title, text, actionLabel, onAction } = notice;
  const isError = type === "error";
  const isSuccess = type === "success";
  const Icon = isError || type === "danger" ? CircleAlert : isSuccess ? CircleCheck : Info;

  return (
    <Dialog open onClose={onClose} className="dashboard-dialog relative z-[100]">
      <DialogBackdrop className="fixed inset-0 bg-slate-950/60 backdrop-blur-[2px]" />
      <div className="fixed inset-0 overflow-y-auto overscroll-contain">
        <div className="flex min-h-full items-center justify-center p-4 sm:p-6">
          <DialogPanel className={`w-full max-w-sm rounded-2xl shadow-2xl ${isDark ? "bg-slate-950 text-slate-100" : "bg-slate-100 text-slate-900"}`}>
            <div className="auth-dot-card rounded-2xl p-5 sm:p-6">
              <AuthCardBackground isDark={isDark} />
              <div>
                <div className="mb-4 flex items-start justify-between gap-3">
                  <span className={`grid size-10 place-items-center rounded-xl ${
                    isSuccess
                      ? `bg-emerald-500/15 ${isDark ? "text-emerald-300" : "text-emerald-800"}`
                      : `bg-red-500/10 ${isDark ? "text-red-300" : "text-red-800"}`
                  }`}>
                    <Icon size={21} aria-hidden="true" />
                  </span>
                  <button type="button" aria-label="Close dialog" onClick={onClose} className="dashboard-quiet grid size-10 place-items-center rounded-xl">
                    <X size={18} aria-hidden="true" />
                  </button>
                </div>
                <DialogTitle className="text-xl font-bold leading-tight">
                  {title || (isError ? "Something went wrong" : "Done")}
                </DialogTitle>
                <DialogDescription className="dashboard-muted mt-2 whitespace-pre-line break-words text-sm leading-relaxed">
                  {text}
                </DialogDescription>
                <div className="mt-6 flex flex-wrap justify-end gap-2">
                  <button
                    type="button"
                    data-autofocus
                    onClick={onClose}
                    className={onAction ? "dashboard-button dashboard-quiet" : "dashboard-button dashboard-primary"}
                  >
                    {onAction ? "Cancel" : "OK"}
                  </button>
                  {onAction && (
                    <button type="button" className="dashboard-button dashboard-primary" onClick={() => {
                      onClose();
                      onAction();
                    }}>
                      {actionLabel}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </DialogPanel>
        </div>
      </div>
    </Dialog>
  );
}
