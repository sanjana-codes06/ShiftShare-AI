import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Calendar,
  Check,
  Clock,
  RefreshCw,
  Sparkles,
  X,
} from 'lucide-react';
import Layout from '../components/Layout';
import StatusBadge from '../components/StatusBadge';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function EmployeeDashboard() {
  const { user } = useAuth();
  const [shifts, setShifts] = useState([]);
  const [exchanges, setExchanges] = useState([]);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actionMsg, setActionMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const loadData = async () => {
    setLoading(true);
    try {
      const [sh, ex, prof] = await Promise.all([
        apiRequest('/api/shifts?mine_only=true'),
        apiRequest('/api/exchanges'),
        apiRequest('/api/profile'),
      ]);
      setShifts(sh);
      setExchanges(ex);
      setProfile(prof);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleRespond = async (reqId, action) => {
    setErrorMsg('');
    setActionMsg('');
    try {
      await apiRequest(`/api/exchanges/${reqId}/respond?action=${action}`, { method: 'POST' });
      setActionMsg(
        action === 'accept'
          ? 'Shift offer accepted! Waiting for manager approval.'
          : 'You declined the shift offer.'
      );
      loadData();
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  const upcomingShifts = shifts.filter((s) => s.status !== 'completed');
  const myRequests = exchanges.filter((e) => e.requester_id === user?.id);
  const availableOffers = exchanges.filter(
    (e) =>
      e.requester_id !== user?.id &&
      e.status === 'pending_replacement' &&
      e.recommendations?.some((r) => r.candidate_employee_id === user?.id)
  );

  return (
    <Layout title="Employee Dashboard" subtitle={`Welcome back, ${user?.full_name}`}>
      {actionMsg && (
        <div className="mb-4 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-medium">
          {actionMsg}
        </div>
      )}
      {errorMsg && (
        <div className="mb-4 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm font-medium">
          {errorMsg}
        </div>
      )}

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
          <p className="text-xs font-semibold text-slate-500">Upcoming Shifts</p>
          <p className="text-2xl font-bold text-navy-900 mt-1">{upcomingShifts.length}</p>
        </div>
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
          <p className="text-xs font-semibold text-slate-500">Weekly Hours</p>
          <p className="text-2xl font-bold text-sky-600 mt-1">
            {profile?.current_weekly_hours ?? 0}h / {profile?.profile?.max_weekly_hours ?? 24}h
          </p>
        </div>
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
          <p className="text-xs font-semibold text-slate-500">AI Shift Offers</p>
          <p className="text-2xl font-bold text-purple-600 mt-1">{availableOffers.length}</p>
        </div>
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
          <p className="text-xs font-semibold text-slate-500">Reliability Score</p>
          <p className="text-2xl font-bold text-emerald-600 mt-1">
            {Math.round((profile?.profile?.reliability_score ?? 0.9) * 100)}%
          </p>
        </div>
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl p-10 text-center text-slate-500 border border-slate-200">
          Loading your schedule...
        </div>
      ) : (
        <div className="grid lg:grid-cols-2 gap-6">
          {/* Assigned Shifts */}
          <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-navy-900 flex items-center gap-2">
                <Calendar className="w-5 h-5 text-sky-600" />
                My Assigned Shifts
              </h2>
              <Link
                to="/exchanges/new"
                className="text-xs font-semibold px-3 py-1.5 rounded-xl bg-purple-50 text-purple-700 hover:bg-purple-100 transition"
              >
                + Request Exchange
              </Link>
            </div>
            <div className="space-y-3">
              {upcomingShifts.length === 0 ? (
                <p className="text-sm text-slate-500 py-4">No upcoming shifts assigned.</p>
              ) : (
                upcomingShifts.map((s) => (
                  <div
                    key={s.id}
                    className="p-4 rounded-xl border border-slate-200 hover:border-sky-300 transition flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="font-semibold text-navy-900 text-sm">{s.title}</p>
                        <StatusBadge status={s.status} />
                      </div>
                      <p className="text-xs text-slate-500 mt-1 flex items-center gap-2">
                        <Clock className="w-3.5 h-3.5" />
                        {s.shift_date} • {s.start_time}–{s.end_time} ({s.duration_hours}h)
                      </p>
                    </div>
                    {s.status === 'scheduled' && (
                      <Link
                        to={`/exchanges/new?shiftId=${s.id}`}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        Exchange
                      </Link>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>

          {/* AI Recommended Shift Offers */}
          <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-navy-900 flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-purple-600" />
                AI-Matched Shift Offers for You
              </h2>
              <Link to="/ai-matching" className="text-xs font-semibold text-sky-600 hover:underline">
                View All Matches
              </Link>
            </div>
            <div className="space-y-3">
              {availableOffers.length === 0 ? (
                <p className="text-sm text-slate-500 py-4">
                  No open AI-matched shift offers right now.
                </p>
              ) : (
                availableOffers.map((ex) => {
                  const myRec = ex.recommendations.find((r) => r.candidate_employee_id === user?.id);
                  return (
                    <div
                      key={ex.id}
                      className={`p-4 rounded-xl border ${
                        ex.is_emergency ? 'border-rose-200 bg-rose-50/40' : 'border-purple-200 bg-purple-50/30'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            {ex.is_emergency && <AlertTriangle className="w-4 h-4 text-rose-600" />}
                            <p className="font-semibold text-sm text-navy-900">{ex.shift?.title}</p>
                            <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-purple-600 text-white">
                              {myRec?.suitability_score}% AI Match
                            </span>
                          </div>
                          <p className="text-xs text-slate-600 mt-1">
                            Requested by {ex.requester_name} • {ex.shift?.shift_date} ({ex.shift?.start_time}–
                            {ex.shift?.end_time})
                          </p>
                          <p className="text-xs text-slate-500 mt-1 italic">"{ex.reason}"</p>
                        </div>
                      </div>
                      <div className="flex gap-2 mt-3">
                        <button
                          onClick={() => handleRespond(ex.id, 'accept')}
                          className="flex-1 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-1"
                        >
                          <Check className="w-3.5 h-3.5" /> Accept Shift
                        </button>
                        <button
                          onClick={() => handleRespond(ex.id, 'reject')}
                          className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-1"
                        >
                          <X className="w-3.5 h-3.5" /> Decline
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* My Exchange Requests Status */}
          <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm lg:col-span-2">
            <h2 className="text-lg font-bold text-navy-900 flex items-center gap-2 mb-4">
              <RefreshCw className="w-5 h-5 text-indigo-600" />
              My Exchange Requests & Status
            </h2>
            {myRequests.length === 0 ? (
              <p className="text-sm text-slate-500">You have not submitted any exchange requests yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="text-xs text-slate-500 uppercase border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 pr-4">Shift</th>
                      <th className="py-2.5 pr-4">Date & Time</th>
                      <th className="py-2.5 pr-4">Reason</th>
                      <th className="py-2.5 pr-4">Replacement</th>
                      <th className="py-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {myRequests.map((r) => (
                      <tr key={r.id}>
                        <td className="py-3 pr-4 font-semibold text-navy-900">{r.shift?.title}</td>
                        <td className="py-3 pr-4 text-slate-600">
                          {r.shift?.shift_date} ({r.shift?.start_time}–{r.shift?.end_time})
                        </td>
                        <td className="py-3 pr-4 text-slate-600 max-w-xs truncate">{r.reason}</td>
                        <td className="py-3 pr-4 text-slate-700">
                          {r.target_employee_name || `${r.recommendations?.length || 0} AI matches`}
                        </td>
                        <td className="py-3">
                          <StatusBadge status={r.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </Layout>
  );
}
