import React, { useEffect, useState } from 'react';
import { Building2, CheckCircle2, ShieldAlert, Users } from 'lucide-react';
import Layout from '../components/Layout';
import StatusBadge from '../components/StatusBadge';
import { apiRequest } from '../api/client';

export default function AdminDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await apiRequest('/api/admin/overview');
      setData(res);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const toggleVerifyOrg = async (orgId) => {
    await apiRequest(`/api/admin/organizations/${orgId}/verify`, { method: 'PUT' });
    setMsg('Organization verification status updated.');
    loadData();
  };

  const toggleUserActive = async (userId) => {
    await apiRequest(`/api/admin/users/${userId}/toggle-active`, { method: 'PUT' });
    setMsg('User status updated.');
    loadData();
  };

  const resolveIssue = async (issueId) => {
    await apiRequest(`/api/admin/issues/${issueId}`, {
      method: 'PUT',
      body: JSON.stringify({ status: 'resolved', admin_notes: 'Reviewed and resolved by Admin.' }),
    });
    setMsg('Issue marked as resolved.');
    loadData();
  };

  return (
    <Layout title="Admin Console" subtitle="Platform Governance, Employer Verification & Issue Resolution">
      {msg && (
        <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm">
          {msg}
        </div>
      )}

      {loading || !data ? (
        <div className="bg-white rounded-2xl p-10 text-center text-slate-500 border border-slate-200">
          Loading platform metrics...
        </div>
      ) : (
        <div className="space-y-6">
          {/* Stats */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
              <p className="text-xs font-semibold text-slate-500">Total Users</p>
              <p className="text-2xl font-bold text-navy-900 mt-1">{data.users.length}</p>
            </div>
            <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
              <p className="text-xs font-semibold text-slate-500">Organizations</p>
              <p className="text-2xl font-bold text-sky-600 mt-1">{data.organizations.length}</p>
            </div>
            <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
              <p className="text-xs font-semibold text-slate-500">Total Shifts</p>
              <p className="text-2xl font-bold text-purple-600 mt-1">
                {data.analytics.summary.total_shifts}
              </p>
            </div>
            <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
              <p className="text-xs font-semibold text-slate-500">Open Issues</p>
              <p className="text-2xl font-bold text-amber-600 mt-1">
                {data.issues.filter((i) => i.status !== 'resolved').length}
              </p>
            </div>
          </div>

          {/* Employer Organizations Verification */}
          <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
            <h2 className="text-lg font-bold text-navy-900 flex items-center gap-2 mb-4">
              <Building2 className="w-5 h-5 text-sky-600" />
              Employer Organizations
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="text-xs text-slate-500 uppercase border-b border-slate-200">
                  <tr>
                    <th className="py-2 pr-4">Organization</th>
                    <th className="py-2 pr-4">Industry</th>
                    <th className="py-2 pr-4">Location</th>
                    <th className="py-2 pr-4">Members</th>
                    <th className="py-2 pr-4">Status</th>
                    <th className="py-2">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.organizations.map((org) => (
                    <tr key={org.id}>
                      <td className="py-3 pr-4 font-semibold text-navy-900">{org.name}</td>
                      <td className="py-3 pr-4 text-slate-600">{org.industry}</td>
                      <td className="py-3 pr-4 text-slate-600">{org.location}</td>
                      <td className="py-3 pr-4">{org.member_count}</td>
                      <td className="py-3 pr-4">
                        <StatusBadge status={org.is_verified ? 'verified' : 'pending'} />
                      </td>
                      <td className="py-3">
                        <button
                          onClick={() => toggleVerifyOrg(org.id)}
                          className="px-3 py-1 rounded-lg border border-slate-200 text-xs font-semibold hover:bg-slate-50"
                        >
                          {org.is_verified ? 'Revoke' : 'Verify Account'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Reported Issues */}
          <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
            <h2 className="text-lg font-bold text-navy-900 flex items-center gap-2 mb-4">
              <ShieldAlert className="w-5 h-5 text-amber-600" />
              Reported Problems & Feedback
            </h2>
            <div className="space-y-3">
              {data.issues.map((iss) => (
                <div key={iss.id} className="p-4 rounded-xl border border-slate-200 flex items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-navy-900 text-sm">{iss.title}</p>
                      <StatusBadge status={iss.status} />
                    </div>
                    <p className="text-xs text-slate-600 mt-1">{iss.description}</p>
                    <p className="text-[11px] text-slate-400 mt-1">Reported by {iss.reporter_name}</p>
                  </div>
                  {iss.status !== 'resolved' && (
                    <button
                      onClick={() => resolveIssue(iss.id)}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold flex items-center gap-1 shrink-0"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Resolve
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Users Table */}
          <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
            <h2 className="text-lg font-bold text-navy-900 flex items-center gap-2 mb-4">
              <Users className="w-5 h-5 text-purple-600" />
              Platform Users ({data.users.length})
            </h2>
            <div className="overflow-x-auto max-h-80 overflow-y-auto">
              <table className="w-full text-sm text-left">
                <thead className="text-xs text-slate-500 uppercase border-b border-slate-200">
                  <tr>
                    <th className="py-2 pr-4">Name</th>
                    <th className="py-2 pr-4">Email</th>
                    <th className="py-2 pr-4">Role</th>
                    <th className="py-2 pr-4">Organization</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.users.map((u) => (
                    <tr key={u.id}>
                      <td className="py-2.5 pr-4 font-semibold text-navy-900">{u.full_name}</td>
                      <td className="py-2.5 pr-4 text-slate-600">{u.email}</td>
                      <td className="py-2.5 pr-4 capitalize">{u.role}</td>
                      <td className="py-2.5 pr-4 text-slate-600">{u.organization_name || 'Platform'}</td>
                      <td className="py-2.5">
                        <button
                          onClick={() => toggleUserActive(u.id)}
                          className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                            u.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          {u.is_active ? 'Active' : 'Inactive'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}
