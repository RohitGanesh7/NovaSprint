import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { aiSettingsAPI } from '../../services/api';

const PROVIDERS = [
  { id: 'off', name: 'Off' },
  { id: 'ollama', name: 'Ollama (your own server)', url: 'http://localhost:11434', model: 'qwen3:8b' },
  { id: 'anthropic', name: 'Claude (Anthropic)' },
  { id: 'openai', name: 'Other OpenAI-style server', url: 'https://example.com/v1', model: 'model name' },
];

const errorText = (error) => {
  const detail = error.response?.data?.detail;
  return typeof detail === 'string' ? detail : 'Something went wrong. Please try again.';
};

const AISettings = () => {
  const [form, setForm] = useState(null);
  const [saved, setSaved] = useState(null);
  const [busy, setBusy] = useState('');
  const [result, setResult] = useState(null);

  const fill = (data) => {
    setSaved(data);
    setForm({ provider: data.provider, base_url: data.base_url, model: data.model, api_key: '' });
  };

  useEffect(() => {
    aiSettingsAPI.get().then((res) => fill(res.data)).catch((error) => toast.error(errorText(error)));
  }, []);

  if (!form) return <p className="p-8 text-sm text-slate-500">Loading…</p>;

  const provider = PROVIDERS.find((p) => p.id === form.provider);
  const change = (e) => {
    const { name, value } = e.target;
    setResult(null);
    setForm((old) => {
      const next = { ...old, [name]: value };
      if (name === 'provider') {
        next.base_url = value === saved.provider ? saved.base_url : '';
        next.model = value === saved.provider ? saved.model : value === 'anthropic' ? saved.default_anthropic_model : '';
      }
      return next;
    });
  };

  const save = async (e) => {
    e.preventDefault();
    setBusy('save');
    try {
      fill((await aiSettingsAPI.save(form)).data);
      toast.success('AI settings saved');
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setBusy('');
    }
  };

  const test = async () => {
    setBusy('test');
    setResult(null);
    try {
      setResult((await aiSettingsAPI.test(form)).data);
    } catch (error) {
      setResult({ ok: false, message: errorText(error) });
    } finally {
      setBusy('');
    }
  };

  const input = 'w-full mt-1 rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:outline-none focus:border-brand-600';
  const needsUrl = form.provider === 'ollama' || form.provider === 'openai';
  const needsKey = form.provider === 'anthropic' || form.provider === 'openai';

  return (
    <form onSubmit={save} className="max-w-2xl mx-auto w-full bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">AI settings</h1>
        <p className="text-sm text-slate-500 mt-1">
          The triage agent uses this model to suggest labels and links on new tickets, for every company.
          Ticket text is sent to the model you choose.
        </p>
      </div>
      <label className="block text-sm font-bold text-slate-700">
        AI provider
        <select name="provider" value={form.provider} onChange={change} className={input}>
          {PROVIDERS.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </label>
      {needsUrl && (
        <label className="block text-sm font-bold text-slate-700">
          Server address
          <input name="base_url" value={form.base_url} onChange={change} placeholder={provider.url} required className={input} />
          <span className="block text-xs font-normal text-slate-500 mt-1">The computer running this app must be able to reach it.</span>
        </label>
      )}
      {form.provider !== 'off' && (
        <label className="block text-sm font-bold text-slate-700">
          Model
          <input name="model" value={form.model} onChange={change} placeholder={provider.model} required className={input} />
        </label>
      )}
      {needsKey && (
        <label className="block text-sm font-bold text-slate-700">
          API key
          <input
            type="password" name="api_key" autoComplete="off" value={form.api_key} onChange={change} className={input}
            placeholder={saved.has_api_key && form.provider === saved.provider ? 'Saved. Leave empty to keep it' : 'Paste the key'}
          />
        </label>
      )}
      {result && (
        <p role="status" className={`text-sm font-bold ${result.ok ? 'text-emerald-600' : 'text-red-600'}`}>{result.message}</p>
      )}
      <div className="flex gap-3">
        <button type="submit" disabled={Boolean(busy)} className="px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-bold disabled:opacity-50">
          {busy === 'save' ? 'Saving…' : 'Save'}
        </button>
        {form.provider !== 'off' && (
          <button type="button" onClick={test} disabled={Boolean(busy)} className="px-5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50">
            {busy === 'test' ? 'Testing…' : 'Test connection'}
          </button>
        )}
      </div>
    </form>
  );
};

export default AISettings;
