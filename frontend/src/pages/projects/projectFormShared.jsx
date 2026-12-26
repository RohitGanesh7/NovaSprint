import { Upload, ChevronDown, ChevronRight } from 'lucide-react';
import { resolveBackendAssetUrl } from '../../services/api';

export const EMPTY_FILES = {
  requirements_file: null,
  analysis_output_file: null,
  analysis_questions_file: null,
  design_sad_file: null,
  design_file2: null,
  design_db_erd_file: null,
};

export function ModalSection({ title, optional, open, onToggle, children }) {
  return (
    <div className="border border-slate-200 rounded-xl overflow-hidden">
      <button
        type="button"
        onClick={onToggle}
        className="w-full flex items-center justify-between px-3 py-2.5 bg-slate-50 hover:bg-slate-100 transition-colors text-left"
      >
        <span className="text-xs font-bold text-slate-700 uppercase tracking-wide">
          {title}
          {optional && (
            <span className="ml-1.5 text-slate-400 font-medium normal-case tracking-normal">
              (optional)
            </span>
          )}
        </span>
        {open ? (
        <ChevronDown className="h-4 w-4 text-slate-400 shrink-0" />
      ) : (
        <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" />
      )}
      </button>
      <div className={open ? 'p-3 space-y-3 border-t border-slate-100' : 'hidden'}>{children}</div>
    </div>
  );
}

export function FileField({ label, name, file, existingPath, onChange }) {
  const existingName = existingPath ? String(existingPath).split('/').pop() : null;
  const displayName = file ? file.name : existingName || 'Choose file…';

  return (
    <div>
      <label className="block text-xs font-bold text-slate-600 mb-1">{label}</label>
      <label className="flex items-center gap-2 w-full border border-dashed border-slate-200 rounded-lg px-3 py-2 cursor-pointer hover:border-brand-600/40 hover:bg-red-50/20 transition-all">
        <Upload className="h-4 w-4 text-slate-400 shrink-0" />
        <span className="text-xs text-slate-600 truncate flex-1">{displayName}</span>
        <input
          type="file"
          name={name}
          className="sr-only"
          accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,.png,.jpg,.jpeg,.drawio,.sql,.md"
          onChange={(e) => onChange(name, e.target.files?.[0] || null)}
        />
      </label>
      {existingPath && !file && (
        <a
          href={resolveBackendAssetUrl(existingPath)}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[11px] text-blue-600 hover:underline mt-1 inline-block"
          onClick={(e) => e.stopPropagation()}
        >
          View current file
        </a>
      )}
    </div>
  );
}
