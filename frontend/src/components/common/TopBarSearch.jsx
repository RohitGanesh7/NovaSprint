import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search } from "lucide-react";
import { ticketsAPI } from "../../services/api";

/** Jump to any task or bug by its key or title. */
const TopBarSearch = () => {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [matches, setMatches] = useState(null);

  useEffect(() => {
    if (query.trim().length < 2) {
      setMatches(null);
      return undefined;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      ticketsAPI.search(query).then((res) => { if (!cancelled) setMatches(res.data); }).catch(() => {});
    }, 250);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [query]);

  const open = (key) => {
    setQuery("");
    navigate(`/tickets/${key}`);
  };

  return (
    <form
      className="relative w-full max-w-md"
      onSubmit={(e) => { e.preventDefault(); if (matches?.length) open(matches[0].key); }}
      onKeyDown={(e) => e.key === "Escape" && setQuery("")}
    >
      <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
      <input
        value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search tickets" aria-label="Search tickets"
        className="w-full h-8 rounded border border-slate-200 bg-white pl-8 pr-3 text-sm focus:border-brand-600"
      />
      {matches && (
        <ul className="absolute left-0 right-0 top-9 z-50 max-h-80 overflow-y-auto rounded border border-slate-200 bg-white py-1 shadow-xl">
          {matches.length === 0 && <li className="px-3 py-2 text-sm text-slate-500">No tickets found</li>}
          {matches.map((match) => (
            <li key={match.key}>
              <button type="button" onClick={() => open(match.key)} className="flex w-full gap-3 px-3 py-2 text-left text-sm hover:bg-slate-100">
                <span className="shrink-0 font-medium text-slate-500">{match.key}</span>
                <span className="truncate">{match.title}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </form>
  );
};

export default TopBarSearch;
