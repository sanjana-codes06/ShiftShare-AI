import React, { useEffect, useState } from 'react';
import { Save, ShieldAlert, Sliders } from 'lucide-react';
import Layout from '../components/Layout';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function SettingsPage() {
  const { user } = useAuth();
  const [maxHours, setMaxHours] = useState(28);
  const [weights, setWeights] = useState({
    availability: 0.25,
    skills: 0.25,
    experience: 0.15,
    timing: 0.1,
    workload: 0.15,
    willingness: 0.1,
  });
  const [issue, setIssue] = useState({ title: '', description: '', category: 'general' });
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    apiRequest('/api/settings').then((s) => {
      setMaxHours(s.max_weekly_hours ?? 28);
      if (s.ai_weights) setWeights(s.ai_weights);
    });
  }, []);

  const isManager = user?.role === 'employer' || user?.role === 'manager';

  const saveSettings = async (e) => {
    e.preventDefault();
    setMsg('');
    setErr('');
    try {
      await apiRequest('/api/settings', {
        method: 'PUT',
        body: JSON.stringify({ max_weekly_hours: Number(maxHours), ai_weights: weights }),
      });
      setMsg('AI matching weights and working-hour limits updated!');
    } catch (e2) {
      setErr(e2.message);
    }
  };

  const submitIssue = async (e) => {
    e.preventDefault();
    setMsg('');
    setErr('');
    try {
      await apiRequest('/api/issues', { method: 'POST', body: JSON.stringify(issue) });
      setIssue({ title: '', description: '', category: 'general' });
      setMsg('Issue reported to platform administrator.');
    } catch (e2) {
      setErr(e2.message);
    }
  };

  return (
    <Layout title="Settings & AI Configuration" subtitle="Configure matching weights, hour limits, and report issues">
      {msg && <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm">{msg}</div>}
      {err && <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">{err}</div>}

      <div className="grid lg:grid-cols-2 gap-6">
        {/* AI Weights & Org Caps */}
        <form onSubmit={saveSettings} className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-4">
          <h2 className="text-lg font-bold text-navy-900 flex items-center gap-2">
            <Sliders className="w-5 h-5 text-purple-600" />
            AI Matching Weights & Limits
          </h2>
          {!isManager && (
            <p className="text-xs text-slate-500 bg-slate-50 p-3 rounded-xl">
              Viewing organization configuration. Only Employers & Managers can modify these values.
            </p>
          )}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Max Weekly Working Hours Cap
            </label>
            <input
              type="number"
              disabled={!isManager}
              value={maxHours}
              onChange={(e) => setMaxHours(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm disabled:bg-slate-50"
            />
          </div>

          <div className="space-y-2.5 pt-2">
            {Object.entries(weights).map(([key, val]) => (
              <div key={key}>
                <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1 capitalize">
                  <span>{key}</span>
                  <span>{Math.round(val * 100)}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="0.5"
                  step="0.05"
                  disabled={!isManager}
                  value={val}
                  onChange={(e) => setWeights({ ...weights, [key]: Number(e.target.value) })}
                  className="w-full accent-purple-600"
                />
              </div>
            ))}
          </div>

          {isManager && (
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-pink-600 hover:bg-pink-700 text-white text-sm font-semibold flex items-center justify-center gap-2"
            >
              <Save className="w-4 h-4" /> Save Configuration
            </button>
          )}
        </form>

        {/* Report Problem to Admin */}
        <form onSubmit={submitIssue} className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-4">
          <h2 className="text-lg font-bold text-navy-900 flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-amber-600" />
            Report a Problem / Feedback
          </h2>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Issue Title</label>
            <input
              type="text"
              required
              value={issue.title}
              onChange={(e) => setIssue({ ...issue, title: e.target.value })}
              placeholder="Brief summary of the issue"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
            <select
              value={issue.category}
              onChange={(e) => setIssue({ ...issue, category: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm bg-white"
            >
              <option value="general">General</option>
              <option value="schedule_conflict">Schedule Conflict</option>
              <option value="ui_bug">UI Bug</option>
              <option value="feature_request">Feature Request</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
            <textarea
              required
              rows={4}
              value={issue.description}
              onChange={(e) => setIssue({ ...issue, description: e.target.value })}
              placeholder="Describe what happened..."
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-sm font-semibold"
          >
            Submit to Admin
          </button>
        </form>
      </div>
    </Layout>
  );
}
