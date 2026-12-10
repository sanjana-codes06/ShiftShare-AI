import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AlertTriangle, ArrowRight, Sparkles } from 'lucide-react';
import Layout from '../components/Layout';
import { apiRequest } from '../api/client';

export default function RequestExchangePage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [shifts, setShifts] = useState([]);
  const [shiftId, setShiftId] = useState(searchParams.get('shiftId') || '');
  const [reason, setReason] = useState('');
  const [isEmergency, setIsEmergency] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState('');
  const [result, setResult] = useState(null);

  useEffect(() => {
    apiRequest('/api/shifts?mine_only=true').then((list) => {
      const eligible = list.filter((s) => s.status === 'scheduled');
      setShifts(eligible);
      if (!shiftId && eligible.length > 0) {
        setShiftId(String(eligible[0].id));
      }
    });
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErr('');
    setSubmitting(true);
    try {
      const res = await apiRequest('/api/exchanges', {
        method: 'POST',
        body: JSON.stringify({
          shift_id: Number(shiftId),
          reason,
          is_emergency: isEmergency,
        }),
      });
      setResult(res);
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Layout
      title="Request Shift Exchange"
      subtitle="Submit a shift exchange and let ShiftShare AI rank your top 5 replacements"
    >
      <div className="max-w-3xl mx-auto">
        {err && (
          <div className="mb-4 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
            {err}
          </div>
        )}

        {!result ? (
          <form onSubmit={handleSubmit} className="bg-white rounded-2xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Select Your Scheduled Shift</label>
              <select
                required
                value={shiftId}
                onChange={(e) => setShiftId(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
              >
                {shifts.length === 0 && <option value="">No scheduled shifts available to exchange</option>}
                {shifts.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title} — {s.shift_date} ({s.start_time}–{s.end_time})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Reason for Exchange</label>
              <textarea
                required
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. College semester exam, family commitment, medical appointment..."
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm"
              />
            </div>

            <label className="flex items-start gap-3 p-4 rounded-xl border border-rose-200 bg-rose-50/50 cursor-pointer">
              <input
                type="checkbox"
                checked={isEmergency}
                onChange={(e) => setIsEmergency(e.target.checked)}
                className="mt-1 w-4 h-4 accent-rose-600"
              />
              <div>
                <span className="font-semibold text-sm text-rose-800 flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4" />
                  Emergency Shift Replacement Mode
                </span>
                <p className="text-xs text-rose-700 mt-0.5">
                  Flag this shift as urgent to immediately alert all AI-matched available peers and managers.
                </p>
              </div>
            </label>

            <button
              type="submit"
              disabled={submitting || !shiftId}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-sky-500 to-purple-600 text-white font-semibold text-sm flex items-center justify-center gap-2 hover:opacity-95 disabled:opacity-50"
            >
              <Sparkles className="w-4 h-4" />
              {submitting ? 'Running AI Matching Engine...' : 'Submit & Find AI Replacements'}
            </button>
          </form>
        ) : (
          <div className="bg-white rounded-2xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-emerald-600 uppercase">Request Submitted</span>
                <h2 className="text-xl font-bold text-navy-900">
                  Top {result.recommendations?.length || 0} AI-Recommended Replacements
                </h2>
              </div>
              <button
                onClick={() => navigate('/ai-matching')}
                className="px-4 py-2 rounded-xl bg-navy-900 text-white text-xs font-semibold flex items-center gap-1.5"
              >
                Open AI Matching <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="space-y-3">
              {result.recommendations?.map((rec) => (
                <div key={rec.id} className="p-4 rounded-xl border border-slate-200 flex items-center justify-between gap-4">
                  <div>
                    <p className="font-bold text-navy-900 text-sm">
                      #{rec.rank} {rec.candidate_name}
                    </p>
                    <div className="flex flex-wrap gap-1.5 mt-1.5">
                      {rec.reasons.map((r, i) => (
                        <span key={i} className="text-[11px] px-2.5 py-0.5 rounded-full bg-sky-50 text-sky-800 border border-sky-200">
                          {r}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-xl font-extrabold text-purple-600">{rec.suitability_score}%</span>
                    <p className="text-[10px] text-slate-400">Suitability</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}
