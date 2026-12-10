import React, { useEffect, useState } from 'react';
import { ClipboardCheck } from 'lucide-react';
import Layout from '../components/Layout';
import StatusBadge from '../components/StatusBadge';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function AttendancePage() {
  const { user } = useAuth();
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');

  const loadAttendance = async () => {
    setLoading(true);
    try {
      const data = await apiRequest('/api/attendance');
      setRecords(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAttendance();
  }, []);

  const updateStatus = async (rec, newStatus) => {
    await apiRequest(`/api/attendance/${rec.id}`, {
      method: 'PUT',
      body: JSON.stringify({
        status: newStatus,
        check_in_time: rec.check_in_time || '09:00',
        check_out_time: rec.check_out_time || '14:00',
        hours_worked: newStatus === 'present' || newStatus === 'late' ? rec.duration_hours : 0,
        notes: `Marked ${newStatus} by manager`,
      }),
    });
    setMsg(`Attendance #${rec.id} updated to ${newStatus}.`);
    loadAttendance();
  };

  const isManager = user?.role === 'employer' || user?.role === 'manager';

  return (
    <Layout title="Attendance & Completed Shifts" subtitle="Track check-ins, completed hours, and attendance logs">
      {msg && <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm">{msg}</div>}

      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
        <h2 className="text-lg font-bold text-navy-900 flex items-center gap-2 mb-4">
          <ClipboardCheck className="w-5 h-5 text-emerald-600" />
          Attendance Log
        </h2>
        {loading ? (
          <p className="text-sm text-slate-500 py-6 text-center">Loading attendance...</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs text-slate-500 uppercase border-b border-slate-200">
                <tr>
                  <th className="py-2.5 pr-4">Shift</th>
                  <th className="py-2.5 pr-4">Date & Time</th>
                  <th className="py-2.5 pr-4">Employee</th>
                  <th className="py-2.5 pr-4">Hours</th>
                  <th className="py-2.5 pr-4">Status</th>
                  {isManager && <th className="py-2.5">Update</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {records.map((r) => (
                  <tr key={r.id}>
                    <td className="py-3 pr-4 font-semibold text-navy-900">{r.shift_title}</td>
                    <td className="py-3 pr-4 text-slate-600">
                      {r.shift_date} ({r.shift_time})
                    </td>
                    <td className="py-3 pr-4 text-slate-700">{r.employee_name}</td>
                    <td className="py-3 pr-4">{r.hours_worked || r.duration_hours}h</td>
                    <td className="py-3 pr-4">
                      <StatusBadge status={r.status} />
                    </td>
                    {isManager && (
                      <td className="py-3">
                        <div className="flex gap-1.5">
                          <button
                            onClick={() => updateStatus(r, 'present')}
                            className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-semibold hover:bg-emerald-100"
                          >
                            Present
                          </button>
                          <button
                            onClick={() => updateStatus(r, 'late')}
                            className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-700 text-xs font-semibold hover:bg-amber-100"
                          >
                            Late
                          </button>
                          <button
                            onClick={() => updateStatus(r, 'absent')}
                            className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 text-xs font-semibold hover:bg-rose-100"
                          >
                            Absent
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </Layout>
  );
}
