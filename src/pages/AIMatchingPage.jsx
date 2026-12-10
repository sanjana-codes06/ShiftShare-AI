import React, { useEffect, useState } from 'react';
import { CheckCircle2, RefreshCw, Sparkles, XCircle } from 'lucide-react';
import Layout from '../components/Layout';
import StatusBadge from '../components/StatusBadge';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function AIMatchingPage() {
  const { user } = useAuth();
  const [exchanges, setExchanges] = useState([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const loadExchanges = async () => {
    setLoading(true);
    try {
      const data = await apiRequest('/api/exchanges');
      setExchanges(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadExchanges();
  }, []);

  const handleRecompute = async (reqId) => {
    setMsg('');
    setErr('');
    try {
      await apiRequest(`/api/exchanges/${reqId}/recompute-ai`, { method: 'POST' });
      setMsg('AI scores recomputed using current organization weights.');
      loadExchanges();
    } catch (e) {
      setErr(e.message);
    }
  };

  const handleAccept = async (reqId) => {
    setMsg('');
    setErr('');
    try {
      await apiRequest(`/api/exchanges/${reqId}/respond?action=accept`, { method: 'POST' });
      setMsg('Shift accepted! Awaiting manager approval.');
      loadExchanges();
    } catch (e) {
      setErr(e.message);
    }
  };

  const handleApprove = async (reqId, decision) => {
    setMsg('');
    setErr('');
    try {
      await apiRequest(`/api/exchanges/${reqId}/approve`, {
        method: 'POST',
        body: JSON.stringify({ decision, comment: `Decided from AI Matching view` }),
      });
      setMsg(`Exchange ${decision}.`);
      loadExchanges();
    } catch (e) {
      setErr(e.message);
    }
  };

  return (
    <Layout
      title="AI Matching Results"
      subtitle="Top 5 Scikit-learn ranked replacements with conflict-free eligibility verification"
    >
      {msg && <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm">{msg}</div>}
      {err && <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">{err}</div>}

      {loading ? (
        <div className="bg-white rounded-2xl p-10 text-center text-slate-500 border border-slate-200">
          Loading AI recommendations...
        </div>
      ) : (
        <div className="space-y-6">
          {exchanges.map((ex) => (
            <div key={ex.id} className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-lg font-bold text-navy-900">{ex.shift?.title}</h2>
                    <StatusBadge status={ex.status} />
                    {ex.is_emergency && <StatusBadge status="emergency_open" label="Emergency" />}
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    Requester: <strong>{ex.requester_name}</strong> • {ex.shift?.shift_date} (
                    {ex.shift?.start_time}–{ex.shift?.end_time}) • Reason: {ex.reason}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => handleRecompute(ex.id)}
                    className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-1"
                  >
                    <RefreshCw className="w-3.5 h-3.5" /> Recompute AI
                  </button>
                  {user?.role === 'employee' &&
                    ex.status === 'pending_replacement' &&
                    ex.requester_id !== user?.id && (
                      <button
                        onClick={() => handleAccept(ex.id)}
                        className="px-3.5 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold"
                      >
                        Accept This Shift
                      </button>
                    )}
                  {(user?.role === 'employer' || user?.role === 'manager') &&
                    ex.status === 'accepted_by_employee' && (
                      <>
                        <button
                          onClick={() => handleApprove(ex.id, 'approved')}
                          className="px-3.5 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold flex items-center gap-1"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                        </button>
                        <button
                          onClick={() => handleApprove(ex.id, 'rejected')}
                          className="px-3.5 py-1.5 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 text-xs font-semibold flex items-center gap-1"
                        >
                          <XCircle className="w-3.5 h-3.5" /> Reject
                        </button>
                      </>
                    )}
                </div>
              </div>

              <div className="mt-4">
                <p className="text-xs font-bold uppercase tracking-wider text-purple-600 mb-3 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  Top {ex.recommendations?.length || 0} Eligible Candidates
                </p>
                {ex.recommendations?.length === 0 ? (
                  <p className="text-sm text-slate-500">No conflict-free eligible candidates found.</p>
                ) : (
                  <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {ex.recommendations.map((rec) => (
                      <div key={rec.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50/70">
                        <div className="flex items-center justify-between mb-2">
                          <span className="font-bold text-sm text-navy-900">
                            #{rec.rank} {rec.candidate_name}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-purple-600 text-white text-xs font-bold">
                            {rec.suitability_score}%
                          </span>
                        </div>
                        <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden mb-2.5">
                          <div
                            className="h-full bg-gradient-to-r from-sky-500 to-purple-600"
                            style={{ width: `${Math.min(rec.suitability_score, 100)}%` }}
                          />
                        </div>
                        <ul className="space-y-1 text-[11px] text-slate-600">
                          {rec.reasons.slice(0, 3).map((r, i) => (
                            <li key={i}>• {r}</li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </Layout>
  );
}
