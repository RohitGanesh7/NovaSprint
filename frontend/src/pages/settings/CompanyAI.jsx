import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { aiSettingsAPI, errorText } from '../../services/api';
import { BRAND } from '../../brand';
import { field, primary, secondary } from '../../components/billing/AuthCard';

/** The company chooses: the AI that comes with the product, or its own key. */
const CompanyAI = () => {
  const [saved, setSaved] = useState(null);
  const [form, setForm] = useState(null);
  const [own, setOwn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);

  const fill = (data) => {
    setSaved(data);
    setOwn(data.own);
    setForm({ provider: data.provider, model: data.model || data.default_anthropic_model, api_key: '' });
  };

  useEffect(() => {
    aiSettingsAPI.company().then((res) => fill(res.data)).catch((error) => toast.error(errorText(error)));
  }, []);

  if (!form) return <p className="text-sm text-slate-500">Loading…</p>;

  const change = (e) => {
    const { name, value } = e.target;
    setResult(null);
    setForm((old) => ({
      ...old,
      [name]: value,
      ...(name === 'provider' && { model: value === 'anthropic' ? saved.default_anthropic_model : '', api_key: '' }),
    }));
  };

  const run = async (action) => {
    setBusy(true);
    setResult(null);
    try {
      await action();
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setBusy(false);
    }
  };

  const save = (e) => {
    e.preventDefault();
    run(async () => { fill((await aiSettingsAPI.saveCompany(form)).data); toast.success('Your key is saved'); });
  };
  const test = () => run(async () => setResult((await aiSettingsAPI.testCompany(form)).data));
  const useIncluded = () => {
    if (!saved.own) { setOwn(false); return; }
    run(async () => { fill((await aiSettingsAPI.removeCompany()).data); toast.success('Your key was removed'); });
  };

  const choice = (active) => `flex-1 rounded-lg border p-4 text-left ${active ? 'border-brand-600 bg-brand-50' : 'border-slate-200 bg-white'}`;

  return (
    <div className="max-w-2xl mx-auto space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">AI settings</h1>
        <p className="mt-1 text-sm text-slate-500">Used for ticket suggestions, the coding agent and reading requirement documents.</p>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row">
        <button type="button" aria-pressed={!own} disabled={busy} onClick={useIncluded} className={choice(!own)}>
          <span className="block text-sm font-bold text-slate-900">{BRAND} AI</span>
          <span className="block text-xs text-slate-500">{saved.platform_ai ? 'Ready to use. Nothing to set up.' : 'Not switched on yet. Contact us.'}</span>
        </button>
        <button type="button" aria-pressed={own} disabled={busy} onClick={() => setOwn(true)} className={choice(own)}>
          <span className="block text-sm font-bold text-slate-900">Your own API key</span>
          <span className="block text-xs text-slate-500">You pay the AI company directly.</span>
        </button>
      </div>
      {own && (
        <form onSubmit={save} className="space-y-4 rounded-lg border border-slate-200 bg-white p-5">
          <label className="block text-sm font-bold text-slate-700">
            AI company
            <select name="provider" value={form.provider} onChange={change} className={field}>
              <option value="anthropic">Claude (Anthropic)</option>
              <option value="openai">OpenAI</option>
            </select>
          </label>
          <label className="block text-sm font-bold text-slate-700">
            Model
            <input name="model" value={form.model} onChange={change} required className={field} />
          </label>
          <label className="block text-sm font-bold text-slate-700">
            API key
            <input type="password" name="api_key" autoComplete="off" value={form.api_key} onChange={change} className={field}
              placeholder={saved.has_api_key && form.provider === saved.provider ? 'Saved. Leave empty to keep it' : 'Paste the key'} />
          </label>
          <p className="text-xs text-slate-500">Your ticket text, documents and, for the coding agent, code are sent to this AI company under your account. The key is stored encrypted.</p>
          {result && <p role="status" className={`text-sm font-bold ${result.ok ? 'text-emerald-600' : 'text-red-600'}`}>{result.message}</p>}
          <div className="flex gap-3">
            <button type="submit" disabled={busy} className={primary}>Save</button>
            <button type="button" onClick={test} disabled={busy} className={secondary}>Test connection</button>
          </div>
        </form>
      )}
    </div>
  );
};

export default CompanyAI;
