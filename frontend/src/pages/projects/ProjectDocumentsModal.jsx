import React, { useEffect, useState } from 'react';
import { X, FileText, Loader2, FolderOpen, ExternalLink } from 'lucide-react';
import { projectsAPI } from '../../services/api';
import { getProjectDocuments } from '../../utils/projectDocuments';

export default function ProjectDocumentsModal({ open, project, onClose }) {
  const [loading, setLoading] = useState(false);
  const [projectData, setProjectData] = useState(project);
  const [selectedKey, setSelectedKey] = useState(null);

  useEffect(() => {
    if (!open || !project?.id) return;
    setProjectData(project);
    setSelectedKey(null);
    setLoading(true);
    projectsAPI
      .getOne(project.id)
      .then((res) => setProjectData(res.data))
      .catch(() => setProjectData(project))
      .finally(() => setLoading(false));
  }, [open, project]);

  if (!open || !project) return null;

  const documents = getProjectDocuments(projectData);
  const selected = documents.find((d) => d.key === selectedKey);

  const handleOpen = () => {
    if (!selected?.url) return;
    window.open(selected.url, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl w-full max-w-md max-h-[85vh] shadow-2xl border border-slate-200 flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 flex-shrink-0">
          <div className="min-w-0">
            <h3 className="text-lg font-bold text-slate-900 truncate">Run — Select Document</h3>
            <p className="text-xs text-slate-500 truncate mt-0.5">
              {projectData?.title || project.title}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 hover:bg-slate-100 rounded-lg transition-colors shrink-0 ml-2"
          >
            <X className="h-5 w-5 text-slate-400" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 min-h-0">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-10 text-slate-500">
              <Loader2 className="h-8 w-8 animate-spin text-brand-600 mb-3" />
              <p className="text-sm">Loading documents…</p>
            </div>
          ) : documents.length === 0 ? (
            <div className="text-center py-10">
              <div className="inline-flex p-3 bg-slate-100 rounded-xl mb-3">
                <FolderOpen className="h-8 w-8 text-slate-400" />
              </div>
              <p className="text-sm font-semibold text-slate-700 mb-1">No documents uploaded</p>
              <p className="text-xs text-slate-500 max-w-xs mx-auto">
                Upload Requirements, Analysis, or Design files when creating or editing the project.
              </p>
            </div>
          ) : (
            <ul className="space-y-2">
              {documents.map((doc) => {
                const isSelected = selectedKey === doc.key;
                return (
                  <li key={doc.key}>
                    <button
                      type="button"
                      onClick={() => setSelectedKey(doc.key)}
                      className={`w-full text-left flex items-start gap-3 p-3 rounded-xl border transition-all ${
                        isSelected
                          ? 'border-brand-600 bg-red-50/60 shadow-sm'
                          : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <div
                        className={`p-2 rounded-lg shrink-0 ${
                          isSelected ? 'bg-brand-600/10' : 'bg-slate-100'
                        }`}
                      >
                        <FileText
                          className={`h-4 w-4 ${isSelected ? 'text-brand-600' : 'text-slate-500'}`}
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-slate-800">{doc.label}</p>
                        <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wide">
                          {doc.section}
                        </p>
                        <p className="text-xs text-slate-500 truncate mt-0.5">{doc.fileName}</p>
                      </div>
                      <span
                        className={`h-4 w-4 rounded-full border shrink-0 mt-1 ${
                          isSelected
                            ? 'border-brand-600 bg-brand-600'
                            : 'border-slate-300'
                        }`}
                      />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="px-5 py-4 border-t border-slate-100 bg-slate-50 flex-shrink-0 space-y-2">
          <p className="text-[11px] text-slate-400">
            Files are stored on the server at{' '}
            <code className="bg-slate-200/80 px-1 rounded">backend/uploads/projects/</code>
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-semibold text-slate-600 border border-slate-200 rounded-xl hover:bg-white transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleOpen}
              disabled={!selected}
              className="px-4 py-2 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl inline-flex items-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <ExternalLink className="h-4 w-4" />
              Open Selected
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
