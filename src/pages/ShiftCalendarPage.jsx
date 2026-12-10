import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, Clock, User } from 'lucide-react';
import Layout from '../components/Layout';
import StatusBadge from '../components/StatusBadge';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function ShiftCalendarPage() {
  const { user } = useAuth();
  const [shifts, setShifts] = useState([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest('/api/shifts')
      .then(setShifts)
      .finally(() => setLoading(false));
  }, []);

  const filtered = shifts.filter((s) => {
    if (filter === 'mine') return s.assigned_employee_id === user?.id;
    if (filter === 'open') return s.status === 'exchange_requested' || s.status === 'emergency_open';
    return true;
  });

  // Group shifts by date
  const grouped = filtered.reduce((acc, s) => {
    acc[s.shift_date] = acc[s.shift_date] || [];
    acc[s.shift_date].push(s);
    return acc;
  }, {});
  const dates = Object.keys(grouped).sort();

  return (
    <Layout title="Shift Calendar" subtitle="Interactive schedule across your organization">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div className="flex gap-2">
          {[
            { id: 'all', label: 'All Shifts' },
            ...(user?.role === 'employee' ? [{ id: 'mine', label: 'My Shifts' }] : []),
            { id: 'open', label: 'Open / Exchange Needed' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setFilter(tab.id)}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition ${
                filter === tab.id
                  ? 'bg-pink-600 text-white'
                  : 'bg-white border border-pink-200 text-slate-600 hover:bg-pink-50'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        {user?.role === 'employee' && (
          <Link
            to="/exchanges/new"
            className="px-4 py-2 rounded-xl bg-purple-600 text-white text-xs font-semibold hover:bg-purple-700"
          >
            Request Shift Exchange
          </Link>
        )}
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl p-10 text-center text-slate-500 border border-slate-200">
          Loading calendar...
        </div>
      ) : dates.length === 0 ? (
        <div className="bg-white rounded-2xl p-10 text-center text-slate-500 border border-slate-200">
          No shifts match this filter.
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
          {dates.map((d) => (
            <div key={d} className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="bg-gradient-to-r from-pink-100 to-rose-100 text-rose-950 border-b border-pink-200 px-5 py-3 flex items-center justify-between">
                <span className="font-semibold text-sm flex items-center gap-2">
                  <CalendarDays className="w-4 h-4 text-pink-600" />
                  {new Date(d + 'T00:00:00').toLocaleDateString('en-IN', {
                    weekday: 'short',
                    day: 'numeric',
                    month: 'short',
                  })}
                </span>
                <span className="text-xs font-semibold text-pink-700">{grouped[d].length} shifts</span>
              </div>
              <div className="p-4 space-y-3">
                {grouped[d].map((s) => (
                  <div key={s.id} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/60">
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-bold text-sm text-navy-900">{s.title}</p>
                      <StatusBadge status={s.status} />
                    </div>
                    <p className="text-xs text-slate-600 mt-1 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      {s.start_time} – {s.end_time} ({s.duration_hours}h)
                    </p>
                    <p className="text-xs text-slate-600 mt-1 flex items-center gap-1.5">
                      <User className="w-3.5 h-3.5 text-slate-400" />
                      {s.assigned_employee_name || 'Unassigned'}
                    </p>
                    {user?.role === 'employee' &&
                      s.assigned_employee_id === user?.id &&
                      s.status === 'scheduled' && (
                        <Link
                          to={`/exchanges/new?shiftId=${s.id}`}
                          className="inline-block mt-2.5 text-xs font-semibold text-purple-600 hover:underline"
                        >
                          Request Exchange →
                        </Link>
                      )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </Layout>
  );
}
