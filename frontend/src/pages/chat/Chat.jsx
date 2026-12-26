import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Hash, Lock, Plus, Search, Users, X } from 'lucide-react';
import { chatAPI } from '../../services/api';
import Avatar from '../../components/tickets/Avatar';
import Message from './Message';
import Composer from './Composer';
import { NewChannel, TicketFromMessage, errorText } from './Dialogs';

/** Runs `load` now and then every few seconds while the tab is open. */
const usePolling = (load, every) => {
  useEffect(() => {
    load();
    const timer = setInterval(() => { if (!document.hidden) load(); }, every);
    return () => clearInterval(timer);
  }, [load, every]);
};

const Row = ({ active, unread, onClick, children }) => (
  <button type="button" onClick={onClick} className={`flex w-full items-center gap-2 rounded px-2 py-1 text-left text-sm ${active ? 'bg-brand-600 text-white' : unread ? 'font-bold text-slate-900 hover:bg-slate-100' : 'text-slate-600 hover:bg-slate-100'}`}>
    {children}
    {unread > 0 && !active && <span className="ml-auto rounded-full bg-red-600 px-1.5 text-[11px] font-bold text-white">{unread > 99 ? '99+' : unread}</span>}
  </button>
);

const day = (iso) => {
  const date = new Date(iso).toDateString();
  return date === new Date().toDateString() ? 'Today' : date;
};

const Chat = () => {
  const [params, setParams] = useSearchParams();
  const selected = Number(params.get('c')) || null;
  const threadId = Number(params.get('t')) || null;
  const [overview, setOverview] = useState(null);
  const [view, setView] = useState(null); // the open channel and its latest messages
  const [older, setOlder] = useState({ messages: [], more: null });
  const [thread, setThread] = useState(null);
  const [filter, setFilter] = useState('');
  const [creating, setCreating] = useState(false);
  const [ticketFrom, setTicketFrom] = useState(null);
  const current = useRef(selected);
  const scroller = useRef(null);
  const atBottom = useRef(true);
  current.current = selected;

  const open = useCallback((channelId, extra = {}) => setParams({ c: String(channelId), ...extra }), [setParams]);

  const loadOverview = useCallback(() => {
    chatAPI.overview().then((res) => setOverview(res.data)).catch(() => {});
  }, []);
  usePolling(loadOverview, 5000);

  // Nothing picked yet: start in the first channel.
  useEffect(() => {
    if (!selected && overview?.channels.length) setParams({ c: String(overview.channels[0].id) }, { replace: true });
  }, [selected, overview, setParams]);

  const loadMessages = useCallback(() => {
    if (!selected) return;
    chatAPI.messages(selected)
      .then((res) => { if (current.current === selected) setView({ id: selected, ...res.data }); })
      .catch((error) => { if (current.current === selected) setView({ id: selected, error: errorText(error, 'Could not load this chat') }); });
  }, [selected]);
  usePolling(loadMessages, 3000);

  useEffect(() => {
    setOlder({ messages: [], more: null });
    atBottom.current = true;
  }, [selected]);

  const loadThread = useCallback(() => {
    if (!threadId) { setThread(null); return; }
    chatAPI.thread(threadId).then((res) => setThread(res.data)).catch(() => setThread(null));
  }, [threadId]);
  usePolling(loadThread, 3000);

  const shown = view && view.id === selected && !view.error ? view : null;
  const messages = shown ? [...older.messages.filter((m) => !shown.messages.some((n) => n.id === m.id)), ...shown.messages] : [];
  const lastId = messages.length ? messages[messages.length - 1].id : 0;
  const members = shown?.channel.members || [];
  const hasMore = shown && (older.more ?? shown.has_more);

  useLayoutEffect(() => {
    if (atBottom.current && scroller.current) scroller.current.scrollTop = scroller.current.scrollHeight;
  }, [lastId]);

  const refresh = () => { loadMessages(); loadThread(); loadOverview(); };

  const attempt = async (request, fallback) => {
    try {
      await request;
      refresh();
      return true;
    } catch (error) {
      toast.error(errorText(error, fallback));
      return false;
    }
  };

  const send = (content, parentId) => {
    if (!parentId) atBottom.current = true;
    return attempt(chatAPI.send(selected, content, parentId), 'Your message was not sent');
  };
  const react = (message, emoji) => attempt(chatAPI.react(message.id, emoji), 'Could not add the reaction');
  const remove = async (message) => {
    if (await attempt(chatAPI.remove(message.id), 'Could not delete the message')) {
      setOlder((o) => ({ ...o, messages: o.messages.filter((m) => m.id !== message.id) }));
      if (message.id === threadId) open(selected);
    }
  };

  const loadEarlier = async () => {
    try {
      const res = await chatAPI.messages(selected, messages[0].id);
      atBottom.current = false;
      setOlder((o) => ({ messages: [...res.data.messages, ...o.messages], more: res.data.has_more }));
    } catch (error) {
      toast.error(errorText(error, 'Could not load earlier messages'));
    }
  };

  // Once earlier messages are loaded, keep every message seen so far, so none slip out of the window.
  useEffect(() => {
    if (older.more === null || !shown) return;
    const known = new Set(older.messages.map((m) => m.id));
    const fresh = shown.messages.filter((m) => !known.has(m.id));
    if (fresh.length) setOlder((o) => ({ ...o, messages: [...o.messages, ...fresh].sort((a, b) => a.id - b.id) }));
  }, [shown, older]);

  const openDirect = async (person) => {
    if (person.channel_id) { open(person.channel_id); return; }
    try {
      const res = await chatAPI.openDirect(person.id);
      open(res.data.id);
      loadOverview();
    } catch (error) {
      toast.error(errorText(error, 'Could not open the conversation'));
    }
  };

  const match = (name) => name.toLowerCase().includes(filter.trim().toLowerCase());
  const actions = { members, onReact: react, onTicket: setTicketFrom, onDelete: remove };
  const channel = shown?.channel;
  const partner = channel?.kind === 'direct' ? overview?.people.find((p) => p.channel_id === selected) : null;

  return (
    <div className="-mx-6 -my-5 flex h-[calc(100vh-3.5rem)]">
      <div className="w-60 shrink-0 overflow-y-auto border-r border-slate-200 p-3">
        <div className="mb-3 flex items-center justify-between">
          <h1 className="text-lg font-bold">Chat</h1>
          <button type="button" onClick={() => setCreating(true)} aria-label="New channel" title="New channel" className="rounded p-1 hover:bg-slate-100"><Plus className="h-4 w-4 text-slate-600" /></button>
        </div>
        <label className="mb-3 flex items-center gap-2 rounded border border-slate-200 px-2 py-1.5 text-slate-400">
          <Search className="h-4 w-4" />
          <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Find people or channels" className="w-full text-sm text-slate-900 focus:outline-none" />
        </label>
        <p className="mb-1 px-2 text-[11px] font-bold uppercase text-slate-500">Channels</p>
        {overview?.channels.filter((c) => match(c.name)).map((c) => (
          <Row key={c.id} active={c.id === selected} unread={c.unread} onClick={() => open(c.id)}>
            {c.private ? <Lock className="h-3.5 w-3.5 shrink-0" /> : <Hash className="h-3.5 w-3.5 shrink-0" />}
            <span className="truncate">{c.name}</span>
          </Row>
        ))}
        <p className="mb-1 mt-4 px-2 text-[11px] font-bold uppercase text-slate-500">Direct messages</p>
        {overview?.people.filter((p) => match(p.name)).map((p) => (
          <Row key={p.id} active={p.channel_id !== null && p.channel_id === selected} unread={p.unread} onClick={() => openDirect(p)}>
            <span title={p.online ? 'Online' : 'Away'} className={`h-2 w-2 shrink-0 rounded-full ${p.online ? 'bg-emerald-500' : 'border border-slate-400'}`} />
            <span className="truncate">{p.name}</span>
          </Row>
        ))}
      </div>

      <div className="flex min-w-0 flex-1 flex-col">
        {view?.id === selected && view.error && <p className="p-8 text-sm text-slate-600">{view.error}</p>}
        {!shown && !(view?.id === selected && view.error) && <p className="p-8 text-sm text-slate-500">Loading…</p>}
        {channel && (
          <>
            <div className="flex items-center gap-2 border-b border-slate-200 px-5 py-3">
              {channel.kind === 'direct' ? (
                <>
                  <Avatar name={channel.name} /><b>{channel.name}</b>
                  {partner && <span className="text-xs text-slate-500">{partner.role.replace(/_/g, ' ').toLowerCase()} · {partner.online ? 'online' : 'away'}</span>}
                </>
              ) : (
                <>
                  {channel.private ? <Lock className="h-4 w-4" /> : <Hash className="h-4 w-4" />}<b>{channel.name}</b>
                  {channel.project && <span className="text-xs text-slate-500">Linked to the {channel.project} project</span>}
                  <span className="ml-auto flex items-center gap-1 text-sm text-slate-500" title={members.map((m) => m.name).join(', ')}><Users className="h-4 w-4" />{members.length}</span>
                </>
              )}
            </div>
            <div
              ref={scroller} className="flex-1 overflow-y-auto"
              onScroll={(e) => { const el = e.currentTarget; atBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80; }}
            >
              <div className="flex min-h-full flex-col justify-end pt-4">
                {hasMore && <button type="button" onClick={loadEarlier} className="mx-auto mb-2 rounded bg-slate-100 px-3 py-1 text-xs font-medium hover:bg-slate-200">Load earlier messages</button>}
                {messages.length === 0 && <p className="px-5 py-4 text-sm text-slate-500">No messages yet. Say hello.</p>}
                {messages.map((message, i) => (
                  <React.Fragment key={message.id}>
                    {(i === 0 || day(messages[i - 1].created_at) !== day(message.created_at)) && (
                      <div className="my-2 flex items-center gap-3 px-5 text-xs font-bold text-slate-500">
                        <span className="h-px flex-1 bg-slate-200" />{day(message.created_at)}<span className="h-px flex-1 bg-slate-200" />
                      </div>
                    )}
                    <Message message={message} {...actions} onReply={(m) => open(selected, { t: String(m.id) })} />
                  </React.Fragment>
                ))}
              </div>
            </div>
            <Composer key={selected} placeholder={`Message ${channel.kind === 'direct' ? channel.name : `#${channel.name}`}`} members={members} onSend={(text) => send(text)} />
          </>
        )}
      </div>

      {shown && thread && thread.root.id === threadId && (
        <div className="flex w-80 shrink-0 flex-col border-l border-slate-200">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
            <b>Thread</b>
            <button type="button" onClick={() => open(selected)} aria-label="Close thread"><X className="h-4 w-4 text-slate-500" /></button>
          </div>
          <div className="flex-1 overflow-y-auto pt-3">
            <Message message={thread.root} {...actions} />
            <p className="px-5 py-2 text-xs font-bold text-slate-500">{thread.replies.length} {thread.replies.length === 1 ? 'reply' : 'replies'}</p>
            {thread.replies.map((reply) => <Message key={reply.id} message={reply} {...actions} />)}
          </div>
          <Composer key={threadId} placeholder="Reply in thread" members={members} onSend={(text) => send(text, threadId)} />
        </div>
      )}

      {creating && overview && (
        <NewChannel projects={overview.projects} people={overview.people} onClose={() => setCreating(false)}
          onCreated={(id) => { setCreating(false); loadOverview(); open(id); }} />
      )}
      {ticketFrom && overview && channel && (
        <TicketFromMessage
          message={ticketFrom} channel={channel} projects={overview.projects} people={overview.people}
          onClose={() => setTicketFrom(null)}
          onCreated={(task) => {
            const parent = ticketFrom.parent_id || ticketFrom.id;
            setTicketFrom(null);
            toast.success(`Created ${task.key}`);
            send(`Created ${task.key} from this message.`, parent);
            open(selected, { t: String(parent) });
          }}
        />
      )}
    </div>
  );
};

export default Chat;
