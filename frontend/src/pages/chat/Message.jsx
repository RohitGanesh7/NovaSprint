import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { MessageSquare, Smile, SquarePlus, Trash2 } from 'lucide-react';
import Avatar from '../../components/tickets/Avatar';

const EMOJI = ['👍', '❤️', '😂', '🎉', '👀', '✅'];
const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export const clock = (iso) => new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

/** Message text with @names and web links picked out. */
const Text = ({ content, members }) => {
  const names = members.map((m) => escape(m.name)).sort((a, b) => b.length - a.length);
  const pattern = new RegExp(`(https?://[^\\s]+${names.length ? `|@(?:${names.join('|')})` : ''})`, 'gi');
  return content.split(pattern).map((part, i) => {
    if (i % 2 === 0) return part;
    if (part.startsWith('@')) return <span key={i} className="rounded bg-brand-50 px-1 font-medium text-brand-700">{part}</span>;
    return <a key={i} href={part} target="_blank" rel="noopener noreferrer" className="text-brand-600 underline break-all">{part}</a>;
  });
};

const Message = ({ message, members, onReact, onReply, onTicket, onDelete }) => {
  const [picking, setPicking] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const tool = 'rounded p-1.5 text-slate-600 hover:bg-slate-100';

  return (
    <div className="group relative flex gap-3 px-5 py-2 hover:bg-slate-50" onMouseLeave={() => { setPicking(false); setConfirming(false); }}>
      <Avatar name={message.author} size="h-9 w-9 text-xs" />
      <div className="min-w-0 flex-1">
        <p className="text-sm"><b>{message.author}</b><span className="ml-2 text-xs text-slate-500">{clock(message.created_at)}</span></p>
        <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-800">
          <Text content={message.content} members={members} />
        </p>

        {message.tickets.map((ticket) => (
          <Link key={ticket.key} to={`/tickets/${ticket.key}`} className="mt-2 flex max-w-lg flex-wrap items-center gap-x-3 gap-y-1 rounded border border-slate-200 bg-white px-3 py-2 shadow-sm hover:bg-slate-50">
            <span className={`h-4 w-4 shrink-0 rounded ${ticket.type === 'bug' ? 'bg-red-500' : 'bg-blue-500'}`} />
            <span className="whitespace-nowrap text-xs font-bold text-slate-500">{ticket.key}</span>
            <span className="min-w-[9rem] flex-1 truncate text-sm">{ticket.title}</span>
            <span className="rounded bg-brand-100 px-1.5 text-[11px] font-bold uppercase text-brand-800">{(ticket.status || '').replace(/_/g, ' ')}</span>
            <Avatar name={ticket.assignee} />
          </Link>
        ))}

        {message.reactions.map((reaction) => (
          <button
            key={reaction.emoji} type="button" onClick={() => onReact(message, reaction.emoji)}
            className={`mr-1 mt-1 rounded-full border px-2 text-xs ${reaction.mine ? 'border-brand-300 bg-brand-50' : 'border-slate-200 bg-slate-50'}`}
          >
            {reaction.emoji} {reaction.count}
          </button>
        ))}

        {onReply && message.reply_count > 0 && (
          <button type="button" onClick={() => onReply(message)} className="mt-1 block text-xs font-medium text-brand-700 hover:underline">
            {message.reply_count} {message.reply_count === 1 ? 'reply' : 'replies'} · last reply {clock(message.last_reply_at)}
          </button>
        )}
      </div>

      <div className="absolute -top-3 right-5 hidden items-center gap-0.5 rounded border border-slate-200 bg-white p-0.5 shadow-md group-hover:flex focus-within:flex">
        {picking ? EMOJI.map((emoji) => (
          <button key={emoji} type="button" className={tool} onClick={() => { onReact(message, emoji); setPicking(false); }}>{emoji}</button>
        )) : (
          <>
            <button type="button" className={tool} aria-label="React" title="React" onClick={() => setPicking(true)}><Smile className="h-4 w-4" /></button>
            {onReply && <button type="button" className={tool} aria-label="Reply in thread" title="Reply in thread" onClick={() => onReply(message)}><MessageSquare className="h-4 w-4" /></button>}
            <button type="button" onClick={() => onTicket(message)} className="flex items-center gap-1 rounded bg-brand-600 px-2 py-1 text-xs font-medium text-white hover:bg-brand-700">
              <SquarePlus className="h-3.5 w-3.5" />Create ticket
            </button>
            {message.can_delete && (confirming
              ? <button type="button" className="rounded bg-red-600 px-2 py-1 text-xs font-medium text-white" onClick={() => onDelete(message)}>Delete?</button>
              : <button type="button" className={tool} aria-label="Delete message" title="Delete" onClick={() => setConfirming(true)}><Trash2 className="h-4 w-4" /></button>)}
          </>
        )}
      </div>
    </div>
  );
};

export default Message;
