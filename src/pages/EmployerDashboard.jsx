import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Plus,
  Sparkles,
  Users,
  XCircle,
  AlertTriangle,
} from 'lucide-react';
import Layout from '../components/Layout';
import StatusBadge from '../components/StatusBadge';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function EmployerDashboard() {
  const { user } = useAuth();
  const [employees, setEmployees] = useState([]);
  const [exchanges, setExchanges] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  // Create Shift Modal State
  const [showShiftModal, setShowShiftModal] = useState(false);
  const [shiftForm, setShiftForm] = useState({
    title: '',
    role_required: 'Barista',
    required_skills: 'Barista, POS Billing',
    shift_date: new Date().toISOString().slice(0, 10),
    start_time: '09:00',
    end_time: '14:00',
    assigned_employee_id: '',
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const [emps, exs, an] = await Promise.all([
        apiRequest('/api/employees'),
        apiRequest('/api/exchanges'),
        apiRequest('/api/analytics'),
      ]);
      setEmployees(emps);
      setExchanges(exs);
      setAnalytics(an);
    } catch (e) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleDecision = async (reqId, decision) => {
    setErr('');
    setMsg('');
    try {
      await apiRequest(`/api/exchanges/${reqId}/approve`, {
        method: 'POST',
        body: JSON.stringify({
          decision,
          comment: decision === 'approved' ? 'Approved by manager via dashboard' : 'Rejected by manager',
        }),
      });
      setMsg(`Exchange request #${reqId} ${decision}.`);
      loadData();
    } catch (e) {
      setErr(e.message);
    }
  };

  const handleCreateShift = async (e) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    try {
      await apiRequest('/api/shifts', {
        method: 'POST',
        body: JSON.stringify({
          title: shiftForm.title,
          role_required: shiftForm.role_required,
          required_skills: shiftForm.required_skills
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          shift_date: shiftForm.shift_date,
          start_time: shiftForm.start_time,
          end_time: shiftForm.end_time,
          assigned_employee_id: shiftForm.assigned_employee_id
            ? Number(shiftForm.assigned_employee_id)
            : null,
        }),
      });
      setShowShiftModal(false);
      setMsg('Shift created successfully!');
      loadData();
    } catch (e) {
      setErr(e.message);
    }
  };

  const pendingApprovals = exchanges.filter(
    (e) => e.status === 'accepted_by_employee' || e.status === 'pending_replacement'
  );

  return (
    <Layout
      title="Employer & Manager Dashboard"
      subtitle={`${user?.organization_name || 'Organization'} • Workforce & AI Approvals`}
    >
      {msg && (
        <div className="mb-4 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-medium">
          {msg}
        </div>
      )}
      {err && (
        <div className="mb-4 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm font-medium">
          {err}
        </div>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
          <p className="text-xs font-semibold text-slate-500">Active Employees</p>
          <p className="text-2xl font-bold text-navy-900 mt-1">{employees.length}</p>
        </div>
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
          <p className="text-xs font-semibold text-slate-500">Pending Exchanges</p>
          <p className="text-2xl font-bold text-amber-600 mt-1">
            {analytics?.summary?.pending_requests ?? 0}
          </p>
        </div>
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
          <p className="text-xs font-semibold text-slate-500">Avg AI Match Score</p>
          <p className="text-2xl font-bold text-purple-600 mt-1">
            {analytics?.summary?.avg_ai_match_score ?? 0}%
          </p>
        </div>
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-500">Success Rate</p>
            <p className="text-2xl font-bold text-emerald-600 mt-1">
              {analytics?.summary?.replacement_success_rate ?? 100}%
            </p>
          </div>
          <button
            onClick={() => setShowShiftModal(true)}
            className="px-3.5 py-2 rounded-xl bg-pink-600 hover:bg-pink-700 text-white text-xs font-semibold flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> New Shift
          </button>
        </div>
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl p-10 text-center text-slate-500 border border-slate-200">
          Loading organization data...
        </div>
      ) : (
        <div className="grid lg:grid-cols-3 gap-6">
          {/* Incoming Exchange Requests */}
          <div className="lg:col-span-2 bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
            <h2 className="text-lg font-bold text-navy-900 flex items-center gap-2 mb-4">
              <Sparkles className="w-5 h-5 text-purple-600" />
              Shift Exchange Queue & AI Replacements
            </h2>
            <div className="space-y-4">
              {pendingApprovals.length === 0 ? (
                <p className="text-sm text-slate-500">No pending exchange requests.</p>
              ) : (
                pendingApprovals.map((ex) => (
                  <div key={ex.id} className="p-4 rounded-2xl border border-slate-200 bg-slate-50/50">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        {ex.is_emergency && <AlertTriangle className="w-4 h-4 text-rose-600" />}
                        <span className="font-bold text-navy-900 text-sm">{ex.shift?.title}</span>
                        <StatusBadge status={ex.status} />
                      </div>
                      <span className="text-xs text-slate-500">
                        {ex.shift?.shift_date} • {ex.shift?.start_time}–{ex.shift?.end_time}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 mt-1.5">
                      <strong>Requester:</strong> {ex.requester_name} • <strong>Reason:</strong> {ex.reason}
                    </p>
                    {ex.target_employee_name ? (
                      <p className="text-xs text-sky-700 font-semibold mt-1">
                        Accepted by Replacement: {ex.target_employee_name}
                      </p>
                    ) : (
                      <p className="text-xs text-amber-700 mt-1">
                        Top AI Match: {ex.recommendations?.[0]?.candidate_name || 'None'} (
                        {ex.recommendations?.[0]?.suitability_score || 0}%) — waiting for employee acceptance
                      </p>
                    )}

                    <div className="flex flex-wrap gap-2 mt-3">
                      {ex.status === 'accepted_by_employee' && (
                        <button
                          onClick={() => handleDecision(ex.id, 'approved')}
                          className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> Approve & Update Schedule
                        </button>
                      )}
                      <button
                        onClick={() => handleDecision(ex.id, 'rejected')}
                        className="px-3.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold flex items-center gap-1.5"
                      >
                        <XCircle className="w-3.5 h-3.5" /> Reject
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Employee Roster */}
          <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
            <h2 className="text-lg font-bold text-navy-900 flex items-center gap-2 mb-4">
              <Users className="w-5 h-5 text-sky-600" />
              Team Roster ({employees.length})
            </h2>
            <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
              {employees.map((emp) => (
                <div key={emp.id} className="p-3 rounded-xl border border-slate-200">
                  <div className="flex items-center justify-between">
                    <p className="font-semibold text-sm text-navy-900">{emp.full_name}</p>
                    <span className="text-xs font-semibold text-sky-700">
                      {emp.current_weekly_hours}h / {emp.profile?.max_weekly_hours}h
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">{emp.profile?.college_or_note}</p>
                  <div className="flex flex-wrap gap-1 mt-2">
                    {emp.skills?.map((sk) => (
                      <span
                        key={sk.name}
                        className="text-[10px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-medium"
                      >
                        {sk.name}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Create Shift Modal */}
      {showShiftModal && (
        <div className="fixed inset-0 bg-slate-900/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl">
            <h3 className="text-lg font-bold text-navy-900 mb-4">Create & Assign Shift</h3>
            <form onSubmit={handleCreateShift} className="space-y-3">
              <input
                type="text"
                required
                placeholder="Shift Title (e.g. Evening Espresso Bar)"
                value={shiftForm.title}
                onChange={(e) => setShiftForm({ ...shiftForm, title: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  placeholder="Role (e.g. Barista)"
                  value={shiftForm.role_required}
                  onChange={(e) => setShiftForm({ ...shiftForm, role_required: e.target.value })}
                  className="px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
                />
                <input
                  type="date"
                  required
                  value={shiftForm.shift_date}
                  onChange={(e) => setShiftForm({ ...shiftForm, shift_date: e.target.value })}
                  className="px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="time"
                  required
                  value={shiftForm.start_time}
                  onChange={(e) => setShiftForm({ ...shiftForm, start_time: e.target.value })}
                  className="px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
                />
                <input
                  type="time"
                  required
                  value={shiftForm.end_time}
                  onChange={(e) => setShiftForm({ ...shiftForm, end_time: e.target.value })}
                  className="px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <input
                type="text"
                placeholder="Required skills (comma-separated)"
                value={shiftForm.required_skills}
                onChange={(e) => setShiftForm({ ...shiftForm, required_skills: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
              />
              <select
                value={shiftForm.assigned_employee_id}
                onChange={(e) => setShiftForm({ ...shiftForm, assigned_employee_id: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm bg-white"
              >
                <option value="">-- Unassigned (Open) --</option>
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.full_name} ({emp.current_weekly_hours}h this week)
                  </option>
                ))}
              </select>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowShiftModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-navy-900 text-white text-xs font-semibold"
                >
                  Save Shift
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
}
