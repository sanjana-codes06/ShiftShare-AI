import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Sparkles } from 'lucide-react';
import Layout from '../components/Layout';
import StatusBadge from '../components/StatusBadge';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function EmergencyReplacementPage() {
  const { user } = useAuth();
  const [emergencies, setEmergencies] = useState([]);
  const [myShifts, setMyShifts] = useState([]);
  const [selectedShiftId, setSelectedShiftId] = useState('');
  const [reason, setReason] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const loadData = async () => {
    const [emg, sh] = await Promise.all([
      apiRequest('/api/exchanges?emergency_only=true'),
      apiRequest('/api/shifts?mine_only=true'),
    ]);
    setEmergencies(emg);
    const sched = sh.filter((s) => s.status === 'scheduled');
    setMyShifts(sched);
    if (sched.length > 0 && !selectedShiftId) setSelectedShiftId(String(sched[0].id));
  };

  useEffect(() => {
    loadData();
  }, []);

  const triggerEmergency = async (e) => {
    e.preventDefault();
    setMsg('');
    setErr('');
    try {
      await apiRequest('/api/exchanges', {
        method: 'POST',
        body: JSON.stringify({ shift_id: Number(selectedShiftId), reason, is_emergency: true }),
      });
      setReason('');
      setMsg('Emergency replacement broadcast sent to top AI-matched employees!');
      loadData();
    } catch (e2) {
      setErr(e2.message);
    }
  };

  const acceptEmergency = async (reqId) => {
    setErr('');
    setMsg('');
    try {
      await apiRequest(`/api/exchanges/${reqId}/respond?action=accept`, { method: 'POST' });
      setMsg('Emergency shift accepted! Awaiting manager approval.');
      loadData();
    } catch (e2) {
      setErr(e2.message);
    }
  };

  return (
    <Layout
      title="Emergency Shift Replacement"
      subtitle="Rapid AI-powered coverage for urgent last-minute absences"
    >
      {msg && <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm">{msg}</div>}
      {err && <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">{err}</div>}

      <div className="grid lg:grid-cols-3 gap-6">
        {user?.role === 'employee' && (
          <form onSubmit={triggerEmergency} className="bg-white rounded-2xl p-6 border border-rose-200 shadow-sm space-y-4">
            <h2 className="text-lg font-bold text-rose-700 flex items-center gap-2">
              <AlertTriangle className="w-5 h-5" />
              Trigger Emergency Alert
            </h2>
            <select
              value={selectedShiftId}
              onChange={(e) => setSelectedShiftId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
            >
              {myShifts.length === 0 && <option value="">No scheduled shifts</option>}
              {myShifts.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title} ({s.shift_date} {s.start_time})
                </option>
              ))}
            </select>
            <textarea
              required
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Urgent reason (e.g. sudden illness, transit breakdown)..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
            />
            <button
              type="submit"
              disabled={!selectedShiftId}
              className="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold disabled:opacity-50"
            >
              Broadcast Emergency Replacement
            </button>
          </form>
        )}

        <div className={user?.role === 'employee' ? 'lg:col-span-2 space-y-4' : 'lg:col-span-3 space-y-4'}>
          {emergencies.length === 0 ? (
            <div className="bg-white rounded-2xl p-8 text-center text-slate-500 border border-slate-200">
              No active emergency replacements right now.
            </div>
          ) : (
            emergencies.map((em) => (
              <div key={em.id} className="bg-white rounded-2xl p-6 border-2 border-rose-200 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="w-5 h-5 text-rose-600" />
                    <h3 className="font-bold text-navy-900">{em.shift?.title}</h3>
                    <StatusBadge status={em.status} />
                  </div>
                  <span className="text-xs font-semibold text-slate-600">
                    {em.shift?.shift_date} • {em.shift?.start_time}–{em.shift?.end_time}
                  </span>
                </div>
                <p className="text-xs text-slate-600 mt-2">
                  <strong>Requester:</strong> {em.requester_name} • <strong>Urgent Reason:</strong> {em.reason}
                </p>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs text-purple-700 font-semibold">
                    <Sparkles className="w-4 h-4" />
                    Top AI Match: {em.recommendations?.[0]?.candidate_name || 'N/A'} (
                    {em.recommendations?.[0]?.suitability_score || 0}%)
                  </div>
                  {user?.role === 'employee' &&
                    em.status === 'pending_replacement' &&
                    em.requester_id !== user?.id && (
                      <button
                        onClick={() => acceptEmergency(em.id)}
                        className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5"
                      >
                        <CheckCircle2 className="w-4 h-4" /> Accept Emergency Shift
                      </button>
                    )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </Layout>
  );
}
