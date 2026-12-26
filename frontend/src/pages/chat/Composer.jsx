import React, { useRef, useState } from 'react';
import { Send } from 'lucide-react';

/** The message box. Enter sends, Shift+Enter starts a new line, @ suggests people. */
const Composer = ({ placeholder, members, onSend }) => {
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const box = useRef(null);

  const typed = /(^|\s)@([^@\n]{0,30})$/.exec(text);
  const suggestions = typed
    ? members.filter((m) => m.name.toLowerCase().startsWith(typed[2].toLowerCase()) && m.name !== typed[2].trim()).slice(0, 5)
    : [];

  const mention = (person) => {
    setText(`${text.slice(0, typed.index + typed[1].length)}@${person.name} `);
    box.current?.focus();
  };

  const send = async () => {
    const content = text.trim();
    if (!content || sending) return;
    setSending(true);
    if (await onSend(content)) setText('');
    setSending(false);
    box.current?.focus();
  };

  return (
    <div className="relative m-4 mt-2">
      {suggestions.length > 0 && (
        <ul className="absolute bottom-full left-0 z-10 mb-1 w-64 rounded border border-slate-200 bg-white py-1 shadow-xl">
          {suggestions.map((person) => (
            <li key={person.id}>
              <button type="button" onClick={() => mention(person)} className="block w-full px-3 py-1.5 text-left text-sm hover:bg-slate-100">{person.name}</button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex items-end gap-2 rounded-lg border border-slate-300 p-2 focus-within:border-brand-600">
        <textarea
          ref={box} value={text} rows={2} maxLength={4000} placeholder={placeholder} aria-label={placeholder}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return;
            e.preventDefault();
            if (suggestions.length) mention(suggestions[0]); else send();
          }}
          className="max-h-40 flex-1 resize-none bg-transparent px-1 text-sm focus:outline-none focus-visible:outline-none"
        />
        <button type="button" onClick={send} disabled={!text.trim() || sending} aria-label="Send" className="rounded bg-brand-600 p-1.5 text-white disabled:opacity-40">
          <Send className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};

export default Composer;
