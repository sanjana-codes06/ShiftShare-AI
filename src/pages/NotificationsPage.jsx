import React, { useEffect, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import Layout from '../components/Layout';
import { apiRequest } from '../api/client';

export default function NotificationsPage() {
  const [notifs, setNotifs] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadNotifs = async () => {
    setLoading(true);
    try {
      const data = await apiRequest('/api/notifications');
      setNotifs(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNotifs();
  }, []);

  const markRead = async (id) => {
    await apiRequest(`/api/notifications/${id}/read`, { method: 'PUT' });
    loadNotifs();
  };

  const markAllRead = async () => {
    await apiRequest('/api/notifications/read-all', { method: 'PUT' });
    loadNotifs();
  };

  return (
    <Layout title="Notifications" subtitle="Real-time alerts for AI matches, approvals, and emergencies">
      <div className="max-w-3xl mx-auto">
        <div className="flex justify-end mb-4">
          <button
            onClick={markAllRead}
            className="px-4 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-navy-900 hover:bg-slate-50 flex items-center gap-1.5"
          >
            <CheckCheck className="w-4 h-4 text-sky-600" />
            Mark All Read
          </button>
        </div>

        {loading ? (
          <div className="bg-white rounded-2xl p-10 text-center text-slate-500 border border-slate-200">
            Loading notifications...
          </div>
        ) : notifs.length === 0 ? (
          <div className="bg-white rounded-2xl p-10 text-center text-slate-500 border border-slate-200">
            You're all caught up!
          </div>
        ) : (
          <div className="space-y-3">
            {notifs.map((n) => (
              <div
                key={n.id}
                className={`p-4 rounded-2xl border transition flex items-start justify-between gap-4 ${
                  n.is_read ? 'bg-white border-slate-200' : 'bg-sky-50/60 border-sky-200'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                      n.type === 'emergency'
                        ? 'bg-rose-100 text-rose-600'
                        : n.type === 'approval'
                        ? 'bg-emerald-100 text-emerald-600'
                        : 'bg-purple-100 text-purple-600'
                    }`}
                  >
                    <Bell className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="font-bold text-sm text-navy-900">{n.title}</p>
                    <p className="text-xs text-slate-600 mt-0.5">{n.message}</p>
                    <p className="text-[11px] text-slate-400 mt-1">
                      {new Date(n.created_at).toLocaleString()}
                    </p>
                  </div>
                </div>
                {!n.is_read && (
                  <button
                    onClick={() => markRead(n.id)}
                    className="text-xs font-semibold text-sky-600 hover:underline shrink-0"
                  >
                    Mark Read
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </Layout>
  );
}
