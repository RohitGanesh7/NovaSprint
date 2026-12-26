import React, { useCallback, useEffect, useState } from 'react';
import { Send, Trash2 } from 'lucide-react';
import Avatar from '../tickets/Avatar';
import toast from 'react-hot-toast';
import { tasksAPI } from '../../services/api';

/** The server stores UTC times without a zone marker. */
const formatTime = (value) => {
  const utc = /(Z|[+-]\d\d:\d\d)$/.test(value) ? value : `${value}Z`;
  return new Date(utc).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
};

const TaskComments = ({ taskId, user }) => {
  const [comments, setComments] = useState([]);
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    try {
      const { data } = await tasksAPI.getComments(taskId);
      setComments(data);
      setFailed(false);
    } catch (err) {
      setFailed(true);
    }
  }, [taskId]);

  useEffect(() => { load(); }, [load]);

  const submit = async (e) => {
    e.preventDefault();
    const content = draft.trim();
    if (!content || saving) return;
    setSaving(true);
    try {
      await tasksAPI.addComment(taskId, { content });
      setDraft('');
      await load();
    } catch (err) {
      toast.error('Your comment was not saved. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const remove = async (comment) => {
    try {
      await tasksAPI.deleteComment(taskId, comment.id);
      setComments((list) => list.filter((c) => c.id !== comment.id));
    } catch (err) {
      toast.error('The comment could not be deleted.');
    }
  };

  return (
    <section>
      <h2 className="mb-3 text-sm font-bold text-slate-900">Comments</h2>

      <div className="space-y-4">
        {failed && (
          <p className="text-sm text-red-600">
            Comments could not be loaded.{' '}
            <button type="button" onClick={load} className="font-bold underline">Try again</button>
          </p>
        )}
        {!failed && comments.length === 0 && (
          <p className="text-sm text-slate-500">No comments yet. Start the discussion below.</p>
        )}
        {comments.map((c) => (
          <div key={c.id} className="flex items-start gap-3">
            <Avatar name={c.user?.name || 'User'} size="h-8 w-8 text-xs" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-black text-slate-900">
                {c.user?.name || 'User'}
                <span className="ml-2 text-xs font-medium text-slate-500">{formatTime(c.created_at)}</span>
              </p>
              <p className="text-sm text-slate-600 leading-relaxed mt-1 whitespace-pre-wrap break-words">{c.content}</p>
            </div>
            {(c.user_id === user?.id || user?.role === 'COMPANY_ADMIN') && (
              <button type="button" onClick={() => remove(c)} aria-label="Delete comment" className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50">
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>
        ))}

        <form onSubmit={submit} className="pt-2">
          <label htmlFor="new-comment" className="sr-only">Add a comment</label>
          <textarea
            id="new-comment"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={2}
            maxLength={5000}
            placeholder="Add a comment…"
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:border-brand-600"
          />
          <div className="flex justify-end mt-2">
            <button type="submit" disabled={saving || !draft.trim()} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-sm font-bold disabled:opacity-50">
              <Send className="h-4 w-4" />
              {saving ? 'Saving…' : 'Comment'}
            </button>
          </div>
        </form>
      </div>
    </section>
  );
};

export default TaskComments;
