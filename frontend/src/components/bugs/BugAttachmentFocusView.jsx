import React from "react";
import { X, ExternalLink } from "lucide-react";
import { resolveBackendAssetUrl } from "../../services/api";

function refIsVideo(url, name) {
  const ref = `${url || ""} ${name || ""}`;
  return /\.(mp4|webm|mov|m4v)(\?|$)/i.test(ref);
}

/**
 * Full-screen overlay: bug summary + large attachment + open-in-tab.
 * Used from the developer bugs table (eye icon): one overlay with summary + attachment.
 * Bug detail modals use a single split layout instead of stacking this on top.
 */
export function BugAttachmentFocusView({ bug, onClose }) {
  if (!bug?.attachment_url) return null;

  const absUrl = resolveBackendAssetUrl(bug.attachment_url);
  const video = refIsVideo(bug.attachment_url, bug.attachment_name);
  const title = bug.bug_title || bug.title || "Bug";

  return (
    <div
      className="fixed inset-0 z-[80] bg-black/55 flex items-center justify-center p-4 overflow-y-auto"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="bug-attach-focus-title"
        className="bg-white rounded-2xl shadow-2xl w-full max-w-5xl max-h-[min(92vh,48rem)] my-auto flex flex-col border border-slate-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 flex items-start justify-between gap-3 px-5 py-4 border-b border-slate-100 bg-slate-50/90">
          <div className="min-w-0">
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">
              Bug #{bug.id}
              {bug.project_name ? ` · ${bug.project_name}` : ""}
            </p>
            <h2 id="bug-attach-focus-title" className="text-lg font-black text-slate-900 leading-snug">
              {title}
            </h2>
            <div className="flex flex-wrap gap-2 mt-2 text-[11px] font-bold">
              {bug.status != null && (
                <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200 capitalize">
                  {bug.status}
                </span>
              )}
              {bug.priority != null && (
                <span className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200">
                  {bug.priority}
                </span>
              )}
              {bug.severity != null && (
                <span className="px-2 py-0.5 rounded-md bg-rose-50 text-rose-800 border border-rose-200">
                  {bug.severity}
                </span>
              )}
              {bug.module_name && (
                <span className="px-2 py-0.5 rounded-md bg-purple-50 text-purple-800 border border-purple-100">
                  {bug.module_name}
                </span>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 p-2 rounded-lg text-slate-500 hover:bg-slate-200"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto grid grid-cols-1 lg:grid-cols-2 gap-0 lg:divide-x divide-slate-200">
          <div className="p-5 space-y-4 text-sm order-2 lg:order-1 border-t lg:border-t-0 border-slate-100">
            {[
              ["Steps to reproduce", bug.steps_to_reproduce],
              ["Expected result", bug.expected_result],
              ["Actual result", bug.actual_result],
              ["Dev comments", bug.dev_comments],
            ].map(([label, val]) => (
              <div key={label}>
                <h3 className="text-[11px] font-bold text-slate-400  tracking-wider mb-1">{label}</h3>
                <p className="text-slate-700 whitespace-pre-wrap rounded-xl bg-slate-50 border border-slate-100 px-3 py-2">
                  {val || "—"}
                </p>
              </div>
            ))}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-600">
              {bug.reported_by_name && (
                <p>
                  <span className="font-semibold text-slate-500">Reported by:</span> {bug.reported_by_name}
                </p>
              )}
              {bug.resolved_by_name && (
                <p>
                  <span className="font-semibold text-slate-500">Resolved by:</span> {bug.resolved_by_name}
                </p>
              )}
              {bug.in_progress_by_name && (
                <p>
                  <span className="font-semibold text-slate-500">Assignee:</span> {bug.in_progress_by_name}
                </p>
              )}
            </div>
          </div>

          <div className="p-5 flex flex-col gap-3 bg-slate-50/50 order-1 lg:order-2">
            <div className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-sm">
              {video ? (
                <video src={absUrl} controls className="w-full max-h-[min(55vh,24rem)] bg-black">
                  Your browser does not support the video tag.
                </video>
              ) : (
                <img
                  src={absUrl}
                  alt={bug.attachment_name || "Attachment"}
                  className="w-full max-h-[min(55vh,24rem)] object-contain bg-slate-100"
                />
              )}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-slate-500 truncate max-w-[60%]">
                {bug.attachment_name || "Attachment"}
              </span>
              <a
                href={absUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-600 hover:text-brand-800"
              >
                <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                Open original in new tab
              </a>
            </div>
          </div>
        </div>

        <div className="shrink-0 px-5 py-3 border-t border-slate-100 bg-white flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-semibold text-slate-700 border border-slate-200 rounded-xl hover:bg-slate-50"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
