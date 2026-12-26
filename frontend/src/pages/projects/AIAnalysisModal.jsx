import React, { useState, useRef } from 'react';
import { aiAPI } from '../../services/api';
import {
  X, Upload, FileText, Loader2, ChevronDown, ChevronRight,
  CheckCircle, Bot, Layers, BarChart2, BookOpen, TestTube, Plus,
} from 'lucide-react';
import toast from 'react-hot-toast';

const STEPS = [
  'Parsing PDF document',
  'Chunking text into segments',
  'Extracting requirements with AI',
  'Generating sprint plan',
  'Creating test cases',
  'Building test strategy',
  'Finalizing results',
];

const AIAnalysisModal = ({ open, project, onClose, onCreated }) => {
  const [phase, setPhase] = useState('upload'); // upload | processing | results
  const [file, setFile] = useState(null);
  const [result, setResult] = useState(null);
  const [activeTab, setActiveTab] = useState('backlog');
  const [expandedEpics, setExpandedEpics] = useState({});
  const [expandedFeatures, setExpandedFeatures] = useState({});
  const [expandedStories, setExpandedStories] = useState({});
  const [currentStep, setCurrentStep] = useState(0);
  const [creating, setCreating] = useState(false);
  const fileRef = useRef();
  const stepTimerRef = useRef(null);

  if (!open) return null;

  const resetState = () => {
    setPhase('upload');
    setFile(null);
    setResult(null);
    setActiveTab('backlog');
    setExpandedEpics({});
    setExpandedFeatures({});
    setExpandedStories({});
    setCurrentStep(0);
    if (stepTimerRef.current) clearInterval(stepTimerRef.current);
  };

  const handleClose = () => {
    if (phase === 'processing') return;
    resetState();
    onClose();
  };

  const handleFileChange = (e) => {
    const f = e.target.files?.[0];
    if (f && f.type === 'application/pdf') {
      setFile(f);
    } else if (f) {
      toast.error('Please select a PDF file');
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    const f = e.dataTransfer.files?.[0];
    if (f && f.type === 'application/pdf') {
      setFile(f);
    } else {
      toast.error('Please drop a PDF file');
    }
  };

  const handleAnalyze = async () => {
    if (!file) return;
    setPhase('processing');
    setCurrentStep(0);

    // Advance the step indicator every ~8 s while the backend works
    stepTimerRef.current = setInterval(() => {
      setCurrentStep(prev => (prev < STEPS.length - 2 ? prev + 1 : prev));
    }, 8000);

    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await aiAPI.analyze(project.id, formData);

      clearInterval(stepTimerRef.current);
      setCurrentStep(STEPS.length - 1);
      setResult(res.data);

      // Auto-expand the first epic for a nice first impression
      if (res.data?.epics?.length > 0) {
        setExpandedEpics({ 0: true });
      }

      setTimeout(() => setPhase('results'), 400);
    } catch (err) {
      clearInterval(stepTimerRef.current);
      toast.error(err?.response?.data?.detail || 'AI analysis failed. Please try again.');
      setPhase('upload');
    }
  };

  const handleCreate = async () => {
    if (!result?.epics) return;
    setCreating(true);
    try {
      await aiAPI.create(project.id, { epics: result.epics });
      toast.success('Epics, features and user stories created successfully!');
      onCreated?.();
      handleClose();
    } catch (err) {
      toast.error(err?.response?.data?.detail || 'Failed to create artifacts');
    } finally {
      setCreating(false);
    }
  };

  const toggleEpic = (i) => setExpandedEpics(p => ({ ...p, [i]: !p[i] }));
  const toggleFeature = (key) => setExpandedFeatures(p => ({ ...p, [key]: !p[key] }));
  const toggleStory = (key) => setExpandedStories(p => ({ ...p, [key]: !p[key] }));

  return (
    <div className="fixed inset-0 bg-slate-900/60 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden">

        {/* ── Header ── */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-white shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-brand-600 rounded-xl shadow-md">
              <Bot className="h-5 w-5 text-white" />
            </div>
            <div>
              <h2 className="text-base font-black text-slate-900">AI Analysis</h2>
              <p className="text-xs text-slate-500 font-medium">{project?.title || project?.name}</p>
            </div>
          </div>
          <button
            onClick={handleClose}
            disabled={phase === 'processing'}
            className="p-2 hover:bg-slate-100 rounded-lg transition-colors disabled:opacity-40"
          >
            <X className="h-5 w-5 text-slate-400" />
          </button>
        </div>

        {/* ── Body ── */}
        <div className="flex-1 overflow-y-auto">

          {/* UPLOAD */}
          {phase === 'upload' && (
            <div className="p-8 flex flex-col items-center gap-6">
              <div className="text-center">
                <h3 className="text-lg font-bold text-slate-800 mb-1">Upload BRD Document</h3>
                <p className="text-sm text-slate-500">
                  Upload a PDF Business Requirements Document — the AI will extract epics, features,
                  user stories, sprint plan, and test cases automatically.
                </p>
              </div>

              {/* Drop-zone */}
              <div
                onDrop={handleDrop}
                onDragOver={e => e.preventDefault()}
                onClick={() => fileRef.current?.click()}
                className={`w-full max-w-lg border border-dashed rounded-2xl p-10 flex flex-col items-center gap-4 cursor-pointer transition-all
                  ${file
                    ? 'border-brand-600 bg-red-50/40'
                    : 'border-slate-200 hover:border-brand-600/50 hover:bg-red-50/20'
                  }`}
              >
                <input
                  ref={fileRef}
                  type="file"
                  accept=".pdf"
                  className="hidden"
                  onChange={handleFileChange}
                />
                {file ? (
                  <>
                    <div className="p-4 bg-red-100 rounded-xl">
                      <FileText className="h-10 w-10 text-brand-600" />
                    </div>
                    <div className="text-center">
                      <p className="font-bold text-slate-800">{file.name}</p>
                      <p className="text-sm text-slate-500 mt-1">{(file.size / 1024).toFixed(1)} KB · PDF</p>
                    </div>
                    <p className="text-xs text-slate-400">Click to change file</p>
                  </>
                ) : (
                  <>
                    <div className="p-4 bg-slate-100 rounded-xl">
                      <Upload className="h-10 w-10 text-slate-400" />
                    </div>
                    <div className="text-center">
                      <p className="font-bold text-slate-700">Drag & drop or click to upload</p>
                      <p className="text-sm text-slate-400 mt-1">PDF files only</p>
                    </div>
                  </>
                )}
              </div>

              <button
                onClick={handleAnalyze}
                disabled={!file}
                className="px-8 py-3 bg-brand-600 text-white font-bold rounded-xl shadow-sm hover:bg-brand-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center gap-2 text-sm"
              >
                <Bot className="h-4 w-4" />
                Run AI Analysis
              </button>
            </div>
          )}

          {/* PROCESSING */}
          {phase === 'processing' && (
            <div className="p-10 flex flex-col items-center gap-8">
              <div className="text-center">
                <h3 className="text-lg font-bold text-slate-800 mb-1">Analyzing Document</h3>
                <p className="text-sm text-slate-500">AI is processing your BRD. This may take a few minutes…</p>
              </div>

              <div className="relative flex items-center justify-center">
                <div className="absolute w-24 h-24 rounded-full border-4 border-red-100 opacity-20" />
                <div className="w-20 h-20 rounded-full bg-brand-600 flex items-center justify-center shadow-xl">
                  <Loader2 className="h-9 w-9 text-white animate-spin" />
                </div>
              </div>

              <div className="w-full max-w-md space-y-2">
                {STEPS.map((step, i) => (
                  <div
                    key={i}
                    className={`flex items-center gap-3 px-4 py-2.5 rounded-xl transition-all ${
                      i < currentStep
                        ? 'bg-emerald-50'
                        : i === currentStep
                        ? 'bg-red-50 shadow-sm'
                        : 'opacity-35'
                    }`}
                  >
                    {i < currentStep ? (
                      <CheckCircle className="h-4 w-4 text-emerald-500 shrink-0" />
                    ) : i === currentStep ? (
                      <Loader2 className="h-4 w-4 text-brand-600 animate-spin shrink-0" />
                    ) : (
                      <div className="h-4 w-4 rounded-full border border-slate-300 shrink-0" />
                    )}
                    <span className={`text-sm font-medium ${
                      i < currentStep ? 'text-emerald-700'
                        : i === currentStep ? 'text-brand-600'
                        : 'text-slate-400'
                    }`}>
                      {step}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* RESULTS */}
          {phase === 'results' && result && (
            <div className="flex flex-col h-full">

              {/* Stats bar */}
              <div className="flex items-center gap-3 px-5 py-3 bg-slate-50 border-b border-slate-100 flex-wrap shrink-0">
                <StatChip
                  icon={<Layers className="h-3.5 w-3.5" />}
                  label="Epics"
                  value={result.stats?.epic_count ?? result.epics?.length}
                  color="red"
                />
                <StatChip
                  icon={<BarChart2 className="h-3.5 w-3.5" />}
                  label="Features"
                  value={result.stats?.feature_count}
                  color="orange"
                />
                <StatChip
                  icon={<BookOpen className="h-3.5 w-3.5" />}
                  label="Stories"
                  value={result.stats?.story_count}
                  color="blue"
                />
                {(result.test_cases?.cases?.length ?? 0) > 0 && (
                  <StatChip
                    icon={<TestTube className="h-3.5 w-3.5" />}
                    label="Test Cases"
                    value={result.test_cases.cases.length}
                    color="emerald"
                  />
                )}
              </div>

              {/* Tabs */}
              <div className="flex border-b border-slate-100 px-5 bg-white shrink-0">
                {[
                  { key: 'backlog', label: 'Backlog' },
                  { key: 'sprint', label: 'Sprint Plan' },
                  { key: 'tests', label: 'Test Cases' },
                  { key: 'strategy', label: 'Strategy' },
                ].map(({ key, label }) => (
                  <button
                    key={key}
                    onClick={() => setActiveTab(key)}
                    className={`px-4 py-3 text-xs font-bold uppercase tracking-wide transition-all border-b-2 -mb-px ${
                      activeTab === key
                        ? 'border-brand-600 text-brand-600'
                        : 'border-transparent text-slate-400 hover:text-slate-600'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {/* Tab content */}
              <div className="p-5 overflow-y-auto">

                {/* Backlog */}
                {activeTab === 'backlog' && (
                  <div className="space-y-3">
                    {result.epics?.length === 0 && (
                      <p className="text-slate-400 text-sm text-center py-8">No epics were extracted. Try a different document.</p>
                    )}
                    {result.epics?.map((epic, ei) => (
                      <div key={ei} className="border border-slate-200 rounded-xl overflow-hidden">
                        {/* Epic row */}
                        <button
                          onClick={() => toggleEpic(ei)}
                          className="w-full flex items-center gap-3 px-4 py-3 bg-slate-50 hover:bg-slate-50 transition-colors text-left"
                        >
                          {expandedEpics[ei]
                            ? <ChevronDown className="h-4 w-4 text-brand-600 shrink-0" />
                            : <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" />}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-[11px] font-black uppercase tracking-wide px-2 py-0.5 bg-brand-600/10 text-brand-600 rounded-md shrink-0">Epic</span>
                              <span className="font-bold text-slate-800 text-sm">{epic.name}</span>
                            </div>
                            {epic.description && (
                              <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">{epic.description}</p>
                            )}
                          </div>
                          <span className="text-xs text-slate-400 shrink-0 ml-2">
                            {epic.features?.length ?? 0} feature{epic.features?.length !== 1 ? 's' : ''}
                          </span>
                        </button>

                        {expandedEpics[ei] && (
                          <div className="border-t border-slate-100 divide-y divide-slate-50">
                            {epic.features?.map((feat, fi) => {
                              const fkey = `${ei}-${fi}`;
                              return (
                                <div key={fi} className="pl-5">
                                  {/* Feature row */}
                                  <button
                                    onClick={() => toggleFeature(fkey)}
                                    className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-slate-50 transition-colors text-left"
                                  >
                                    {expandedFeatures[fkey]
                                      ? <ChevronDown className="h-3.5 w-3.5 text-orange-500 shrink-0" />
                                      : <ChevronRight className="h-3.5 w-3.5 text-slate-300 shrink-0" />}
                                    <div className="flex-1 min-w-0">
                                      <div className="flex items-center gap-2 flex-wrap">
                                        <span className="text-[11px] font-black uppercase tracking-wide px-1.5 py-0.5 bg-orange-100 text-orange-600 rounded shrink-0">Feature</span>
                                        <span className="font-semibold text-slate-700 text-sm">{feat.title}</span>
                                      </div>
                                    </div>
                                    <span className="text-xs text-slate-400 shrink-0 ml-2">
                                      {feat.user_stories?.length ?? 0} stor{feat.user_stories?.length !== 1 ? 'ies' : 'y'}
                                    </span>
                                  </button>

                                  {expandedFeatures[fkey] && (
                                    <div className="pl-5 border-t border-slate-50">
                                      {feat.user_stories?.map((story, si) => {
                                        const skey = `${ei}-${fi}-${si}`;
                                        const priorityStyle =
                                          story.priority === 'high'
                                            ? 'bg-red-100 text-red-600'
                                            : story.priority === 'medium'
                                            ? 'bg-amber-100 text-amber-600'
                                            : 'bg-slate-100 text-slate-500';
                                        return (
                                          <div key={si} className="border-b border-slate-50 last:border-0">
                                            {/* Story row */}
                                            <button
                                              onClick={() => toggleStory(skey)}
                                              className="w-full flex items-center gap-3 px-4 py-2 hover:bg-blue-50/30 transition-colors text-left"
                                            >
                                              {expandedStories[skey]
                                                ? <ChevronDown className="h-3 w-3 text-blue-500 shrink-0" />
                                                : <ChevronRight className="h-3 w-3 text-slate-300 shrink-0" />}
                                              <div className="flex-1 min-w-0 flex items-center gap-2 flex-wrap">
                                                <span className={`text-[11px] font-black uppercase px-1.5 py-0.5 rounded shrink-0 ${priorityStyle}`}>
                                                  {story.priority}
                                                </span>
                                                <span className="text-sm text-slate-700">{story.title}</span>
                                              </div>
                                            </button>

                                            {expandedStories[skey] && (
                                              <div className="px-10 pb-3 space-y-2">
                                                <p className="text-xs text-slate-600 italic">{story.description}</p>
                                                {story.raw_acceptance_criteria?.length > 0 && (
                                                  <div>
                                                    <p className="text-xs font-semibold text-slate-700 mb-1">Acceptance Criteria:</p>
                                                    <ul className="list-disc pl-4 space-y-0.5">
                                                      {story.raw_acceptance_criteria.map((ac, ai) => (
                                                        <li key={ai} className="text-xs text-slate-600">{ac}</li>
                                                      ))}
                                                    </ul>
                                                  </div>
                                                )}
                                              </div>
                                            )}
                                          </div>
                                        );
                                      })}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {/* Sprint Plan */}
                {activeTab === 'sprint' && (
                  <SprintPlanView plan={result.sprint_plan} />
                )}

                {/* Test Cases */}
                {activeTab === 'tests' && (
                  <TestCasesView cases={result.test_cases?.cases ?? []} />
                )}

                {/* Strategy */}
                {activeTab === 'strategy' && (
                  <div className="bg-slate-50 rounded-xl p-5">
                    {result.strategy
                      ? <pre className="text-sm text-slate-700 whitespace-pre-wrap font-sans leading-relaxed">{result.strategy}</pre>
                      : <p className="text-slate-400 text-sm text-center py-8">No strategy generated.</p>}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* ── Footer (results only) ── */}
        {phase === 'results' && (
          <div className="flex items-center justify-between px-6 py-4 border-t border-slate-100 bg-slate-50 shrink-0">
            <button
              onClick={() => { setPhase('upload'); setFile(null); setResult(null); }}
              className="text-sm font-bold text-slate-500 hover:text-slate-700 transition-colors"
            >
              ← Analyze Another
            </button>
            <button
              onClick={handleCreate}
              disabled={creating}
              className="px-6 py-2.5 bg-brand-600 text-white text-sm font-black rounded-xl shadow-md hover:bg-brand-700 transition-all disabled:opacity-60 inline-flex items-center gap-2"
            >
              {creating
                ? <Loader2 className="h-4 w-4 animate-spin" />
                : <Plus className="h-4 w-4" />}
              {creating ? 'Creating…' : 'Create in Project'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

/* ── Sub-components ── */

const StatChip = ({ icon, label, value, color }) => {
  const styles = {
    red: 'bg-red-50 text-red-600 border-red-100',
    orange: 'bg-orange-50 text-orange-600 border-orange-100',
    blue: 'bg-blue-50 text-blue-600 border-blue-100',
    emerald: 'bg-emerald-50 text-emerald-600 border-emerald-100',
  };
  return (
    <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-bold ${styles[color]}`}>
      {icon}
      <span>{value ?? '—'}</span>
      <span className="font-medium opacity-70">{label}</span>
    </div>
  );
};

const SprintPlanView = ({ plan }) => {
  if (!plan) {
    return <p className="text-slate-400 text-sm text-center py-8">No sprint plan generated.</p>;
  }

  if (typeof plan === 'string') {
    return (
      <div className="bg-slate-50 rounded-xl p-5">
        <pre className="text-sm text-slate-700 whitespace-pre-wrap font-sans leading-relaxed">{plan}</pre>
      </div>
    );
  }

  const sprints = plan.sprints ?? (Array.isArray(plan) ? plan : []);
  if (sprints.length > 0) {
    return (
      <div className="space-y-3">
        {sprints.map((sprint, i) => (
          <div key={i} className="border border-slate-200 rounded-xl p-4">
            <h4 className="font-bold text-slate-800 mb-1">{sprint.name || `Sprint ${i + 1}`}</h4>
            {sprint.goal && <p className="text-sm text-slate-600">{sprint.goal}</p>}
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="bg-slate-50 rounded-xl p-5">
      <pre className="text-sm text-slate-700 whitespace-pre-wrap font-sans">{JSON.stringify(plan, null, 2)}</pre>
    </div>
  );
};

const TestCasesView = ({ cases }) => {
  const [expanded, setExpanded] = useState({});
  const toggle = (i) => setExpanded(p => ({ ...p, [i]: !p[i] }));

  if (!cases?.length) {
    return <p className="text-slate-400 text-sm text-center py-8">No test cases generated.</p>;
  }

  return (
    <div className="space-y-2">
      {cases.map((tc, i) => (
        <div key={i} className="border border-slate-200 rounded-xl overflow-hidden">
          <button
            onClick={() => toggle(i)}
            className="w-full flex items-center gap-3 px-4 py-3 hover:bg-slate-50 text-left transition-colors"
          >
            {expanded[i]
              ? <ChevronDown className="h-4 w-4 text-blue-500 shrink-0" />
              : <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" />}
            <div className="flex-1 min-w-0 flex items-center gap-2 flex-wrap">
              {tc.id && (
                <span className="text-[11px] font-black bg-blue-100 text-blue-600 px-1.5 py-0.5 rounded uppercase shrink-0">{tc.id}</span>
              )}
              {tc.priority && (
                <span className={`text-[11px] font-black uppercase px-1.5 py-0.5 rounded shrink-0 ${
                  tc.priority === 'High' ? 'bg-red-100 text-red-600' : 'bg-amber-100 text-amber-600'
                }`}>{tc.priority}</span>
              )}
              <span className="text-sm font-semibold text-slate-700">{tc.title}</span>
            </div>
          </button>
          {expanded[i] && (
            <div className="border-t border-slate-100 px-5 py-3 space-y-2 bg-slate-50/50">
              {tc.steps?.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-slate-600 mb-1">Steps:</p>
                  <ol className="list-decimal pl-4 space-y-0.5">
                    {tc.steps.map((s, j) => <li key={j} className="text-xs text-slate-600">{s}</li>)}
                  </ol>
                </div>
              )}
              {tc.expected_result && (
                <div>
                  <p className="text-xs font-semibold text-slate-600 mb-1">Expected Result:</p>
                  <p className="text-xs text-slate-600">{tc.expected_result}</p>
                </div>
              )}
              {tc.tags?.length > 0 && (
                <div className="flex gap-1 flex-wrap pt-1">
                  {tc.tags.map((tag, j) => (
                    <span key={j} className="text-[11px] bg-slate-200 text-slate-600 px-2 py-0.5 rounded-full font-medium">{tag}</span>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      ))}
    </div>
  );
};

export default AIAnalysisModal;
