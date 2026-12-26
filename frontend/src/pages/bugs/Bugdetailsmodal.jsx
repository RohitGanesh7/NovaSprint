import React, { useState, useEffect } from 'react';
import { X, Bug, Paperclip, MessageSquare, User, Calendar, Loader, MapPin, ListTree, ExternalLink } from 'lucide-react';
import { bugsAPI, resolveBackendAssetUrl } from '../../services/api';
import toast from 'react-hot-toast';
import TicketPanel from '../../components/tickets/TicketPanel';

function attachmentIsVideo(url, name) {
  const ref = `${url || ''} ${name || ''}`;
  return /\.(mp4|webm|mov|m4v)(\?|$)/i.test(ref);
}

const BugDetailsModal = ({ bug, onClose }) => {
  const [comments, setComments] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (bug?.original_id) {
      fetchComments();
    }
  }, [bug]);

  const fetchComments = async () => {
    try {
      setLoading(true);
      const response = await bugsAPI.getComments(bug.original_id);
      setComments(response.data);
    } catch (error) {
      console.error('Error fetching bug details:', error);
      toast.error('Failed to load bug details');
    } finally {
      setLoading(false);
    }
  };

  if (!bug) return null;

  const priorityColors = {
    low: 'bg-slate-100 text-slate-700 border-slate-300',
    medium: 'bg-yellow-100 text-yellow-700 border-yellow-300',
    high: 'bg-orange-100 text-orange-700 border-orange-300',
    critical: 'bg-red-100 text-red-700 border-red-300',
  };

  const statusColors = {
    open: 'bg-blue-100 text-blue-700',
    in_progress: 'bg-purple-100 text-purple-700',
    resolved: 'bg-green-100 text-green-700',
    closed: 'bg-slate-100 text-slate-700',
    fixed: 'bg-emerald-100 text-emerald-800',
    verified: 'bg-teal-100 text-teal-800',
    reopen: 'bg-rose-100 text-rose-800',
  };

  const displayTitle = comments?.bug_title || bug.title;
  const boardLabel = bug.status?.replace(/_/g, ' ') || '';
  const workflowLabel = (comments?.status || bug.bug_workflow_status || '').replace(/_/g, ' ');
  const primaryAttachment = comments?.attachment_url || (comments?.attachment_urls && comments.attachment_urls[0]);
  const absAttach = primaryAttachment ? resolveBackendAssetUrl(primaryAttachment) : null;

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-3xl w-full max-w-5xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
          <div className="border-b border-slate-200 p-5 shrink-0">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="p-2 bg-red-50 rounded shrink-0">
                  <Bug className="h-5 w-5 text-red-600" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <span className="text-xs font-mono font-bold text-slate-500">{bug.key || `#${bug.original_id}`}</span>
                    {boardLabel && (
                      <span className="px-2 py-0.5 rounded text-xs font-bold bg-slate-100 text-slate-700 capitalize">
                        Board: {boardLabel}
                      </span>
                    )}
                    {workflowLabel && (
                      <span className={`px-2 py-0.5 rounded text-xs font-bold ${statusColors[comments?.status] || statusColors.open || 'bg-slate-100 text-slate-700'}`}>
                        {workflowLabel.toUpperCase()}
                      </span>
                    )}
                    <span className={`px-2 py-0.5 rounded text-xs font-bold border border-white/40 ${priorityColors[comments?.priority || bug.priority] || priorityColors.medium}`}>
                      {(comments?.priority || bug.priority || 'medium').toUpperCase()}
                    </span>
                    {comments?.severity && (
                      <span className="px-2 py-0.5 rounded text-xs font-bold bg-slate-100 text-slate-700">
                        SEV: {String(comments.severity).toUpperCase()}
                      </span>
                    )}
                  </div>
                  <h2 className="text-xl sm:text-2xl font-bold text-slate-900 leading-tight">Bug details</h2>
                  <p className="text-sm text-slate-700 font-medium mt-1 line-clamp-2">{displayTitle}</p>
                  {comments?.project_name && (
                    <p className="text-xs text-slate-500 mt-1">Project: {comments.project_name}</p>
                  )}
                </div>
              </div>
              <button type="button" onClick={onClose} className="p-2 hover:bg-slate-100 rounded-lg transition-colors shrink-0">
                <X className="h-5 w-5 text-slate-500" />
              </button>
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto p-6">
            {loading ? (
              <div className="flex items-center justify-center gap-2 py-12 text-slate-600">
                <Loader className="h-6 w-6 animate-spin text-red-500" />
                <span className="text-sm font-medium">Loading full bug details…</span>
              </div>
            ) : (
              <div
                className={
                  primaryAttachment
                    ? 'grid grid-cols-1 lg:grid-cols-2 gap-6 items-start'
                    : 'space-y-5'
                }
              >
                <div className="space-y-5 min-w-0">
                {comments?.module_name && (
                  <div className="flex items-start gap-2 rounded-xl p-3 border border-slate-200 bg-slate-50">
                    <MapPin className="h-4 w-4 text-slate-500 shrink-0 mt-0.5" />
                    <div>
                      <h3 className="text-xs font-bold text-slate-500 ">Module</h3>
                      <p className="text-sm font-semibold text-slate-800">{comments.module_name}</p>
                    </div>
                  </div>
                )}

                {comments?.steps_to_reproduce && (
                  <div className="rounded-xl p-4 border border-amber-200 bg-amber-50/80">
                    <div className="flex items-center gap-2 mb-2">
                      <ListTree className="h-4 w-4 text-amber-700" />
                      <h3 className="text-sm font-bold text-amber-900">Steps to reproduce</h3>
                    </div>
                    <p className="text-sm text-amber-950 whitespace-pre-wrap">{comments.steps_to_reproduce}</p>
                  </div>
                )}

                {comments?.expected_result && (
                  <div className="rounded-xl p-4 border border-green-200 bg-green-50">
                    <h3 className="text-sm font-bold text-green-900 mb-2">Expected result</h3>
                    <p className="text-sm text-green-900 whitespace-pre-wrap">{comments.expected_result}</p>
                  </div>
                )}

                {comments?.actual_result && (
                  <div className="rounded-xl p-4 border border-blue-200 bg-blue-50">
                    <h3 className="text-sm font-bold text-blue-900 mb-2">Actual result</h3>
                    <p className="text-sm text-blue-900 whitespace-pre-wrap">{comments.actual_result}</p>
                  </div>
                )}

                {comments?.dev_comments && (
                  <div className="rounded-xl p-4 border border-amber-200 bg-amber-50">
                    <div className="flex items-center gap-2 mb-2">
                      <MessageSquare className="h-4 w-4 text-amber-700" />
                      <h3 className="text-sm font-bold text-amber-900">Developer comments</h3>
                    </div>
                    <p className="text-sm text-amber-900 whitespace-pre-wrap">{comments.dev_comments}</p>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {(comments?.reported_by_name || bug.reported_by_name) && (
                    <div className="bg-brand-50 rounded-xl p-4 border border-brand-200">
                      <div className="flex items-center gap-2 mb-1">
                        <User className="h-4 w-4 text-brand-600" />
                        <h3 className="text-xs font-bold text-brand-900">Reported by</h3>
                      </div>
                      <p className="text-sm text-brand-800 font-medium">{comments?.reported_by_name || bug.reported_by_name}</p>
                    </div>
                  )}

                  {bug.assigned_to_name && (
                    <div className="bg-brand-50 rounded-xl p-4 border border-brand-200">
                      <div className="flex items-center gap-2 mb-1">
                        <User className="h-4 w-4 text-brand-600" />
                        <h3 className="text-xs font-bold text-brand-900">Assigned (dev)</h3>
                      </div>
                      <p className="text-sm text-brand-800 font-medium">{bug.assigned_to_name}</p>
                    </div>
                  )}

                  {comments?.created_at && (
                    <div className="bg-slate-50 rounded-xl p-4 border border-slate-200 sm:col-span-2">
                      <div className="flex items-center gap-2 mb-1">
                        <Calendar className="h-4 w-4 text-slate-600" />
                        <h3 className="text-xs font-bold text-slate-700">Last updated</h3>
                      </div>
                      <p className="text-sm text-slate-600 font-medium">
                        {new Date(comments.updated_at || comments.created_at).toLocaleString(undefined, {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        })}
                      </p>
                    </div>
                  )}
                </div>
                </div>

                {primaryAttachment && absAttach && (
                  <div className="min-w-0 lg:sticky lg:top-0 space-y-2">
                    <div className="rounded-xl p-4 border border-purple-200 bg-purple-50/50">
                      <div className="flex items-center gap-2 mb-2">
                        <Paperclip className="h-4 w-4 text-purple-600" />
                        <h3 className="text-sm font-bold text-purple-900">Screenshot / attachment</h3>
                      </div>
                      <p className="text-xs text-purple-800/80 mb-3">
                        Bug details are on the left. <span className="font-semibold">Open in new tab</span> for the full-size file.
                      </p>
                      <div className="rounded-lg border border-purple-200 bg-white overflow-hidden">
                        {attachmentIsVideo(primaryAttachment, comments?.attachment_name) ? (
                          <video src={absAttach} controls className="w-full max-h-[min(70vh,36rem)] bg-black">
                            Your browser does not support video.
                          </video>
                        ) : (
                          <img
                            src={absAttach}
                            alt={comments?.attachment_name || 'Attachment'}
                            className="w-full max-h-[min(70vh,36rem)] object-contain bg-slate-50"
                          />
                        )}
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 mt-3">
                        <span className="text-xs text-purple-800 truncate max-w-[55%]">
                          {comments?.attachment_name || primaryAttachment.split('/').pop()}
                        </span>
                        <a
                          href={absAttach}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-bold text-purple-700 hover:text-purple-900"
                        >
                          <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                          Open in new tab
                        </a>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
            {bug.key && <div className="mt-4"><TicketPanel ticketKey={bug.key} /></div>}
          </div>

          <div className="border-t border-slate-200 p-4 bg-slate-50 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="w-full px-6 py-3 bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold rounded-xl transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      </div>
  );
};

export default BugDetailsModal;
