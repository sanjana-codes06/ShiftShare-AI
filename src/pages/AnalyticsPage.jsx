import React, { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, BarChart3 } from 'lucide-react';
import Layout from '../components/Layout';
import StatusBadge from '../components/StatusBadge';
import { apiRequest } from '../api/client';

export default function AnalyticsPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest('/api/analytics')
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  return (
    <Layout
      title="AI Analytics & Reports"
      subtitle="Workforce availability, exchange trends, workload distribution & staffing shortages"
    >
      {loading || !data ? (
        <div className="bg-white rounded-2xl p-10 text-center text-slate-500 border border-slate-200">
          Computing workforce analytics...
        </div>
      ) : (
        <div className="space-y-6">
          {/* Summary KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
              <p className="text-xs font-semibold text-slate-500">Replacement Success Rate</p>
              <p className="text-2xl font-bold text-emerald-600 mt-1">
                {data.summary.replacement_success_rate}%
              </p>
            </div>
            <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
              <p className="text-xs font-semibold text-slate-500">Avg AI Match Score</p>
              <p className="text-2xl font-bold text-purple-600 mt-1">{data.summary.avg_ai_match_score}%</p>
            </div>
            <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
              <p className="text-xs font-semibold text-slate-500">Total Exchange Requests</p>
              <p className="text-2xl font-bold text-navy-900 mt-1">{data.summary.total_requests}</p>
            </div>
            <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
              <p className="text-xs font-semibold text-slate-500">Open Staffing Shortages</p>
              <p className="text-2xl font-bold text-rose-600 mt-1">{data.summary.shortage_count}</p>
            </div>
          </div>

          <div className="grid lg:grid-cols-2 gap-6">
            {/* Employee Availability by Day */}
            <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
              <h2 className="text-base font-bold text-navy-900 mb-4 flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-sky-600" />
                Employee Availability by Day
              </h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.availability_by_day}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="day" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey="available_employees" name="Available Staff" fill="#0EA5E9" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Most Frequently Exchanged Roles */}
            <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
              <h2 className="text-base font-bold text-navy-900 mb-4">Most Frequently Exchanged Shifts</h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.most_exchanged_shifts}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="role" tick={{ fontSize: 12 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey="count" name="Exchanges" fill="#8B5CF6" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Workload Distribution */}
            <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
              <h2 className="text-base font-bold text-navy-900 mb-4">Employee Workload Distribution (Hours)</h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.workload_distribution}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="scheduled_hours" name="Scheduled Hrs" fill="#11224D" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="max_hours" name="Max Weekly Cap" fill="#CBD5E1" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Exchange Outcomes Breakdown */}
            <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
              <h2 className="text-base font-bold text-navy-900 mb-4">Exchange Request Outcomes</h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={data.exchange_status_breakdown}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={55}
                      outerRadius={85}
                      paddingAngle={4}
                    >
                      {data.exchange_status_breakdown.map((entry, idx) => (
                        <Cell key={idx} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Staffing Shortages */}
          <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
            <h2 className="text-base font-bold text-navy-900 mb-4 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-600" />
              Current Staffing Shortages & Shifts Needing Coverage
            </h2>
            {data.staffing_shortages.length === 0 ? (
              <p className="text-sm text-slate-500">All shifts are fully staffed!</p>
            ) : (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {data.staffing_shortages.map((s) => (
                  <div key={s.shift_id} className="p-4 rounded-xl border border-slate-200 bg-slate-50">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-bold text-sm text-navy-900">{s.title}</p>
                      <StatusBadge status={s.status} />
                    </div>
                    <p className="text-xs text-slate-600 mt-1">
                      {s.role_required} • {s.shift_date} ({s.time})
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </Layout>
  );
}
