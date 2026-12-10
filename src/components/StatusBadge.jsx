import React from 'react';

const STATUS_STYLES = {
  approved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  present: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  verified: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  resolved: 'bg-emerald-50 text-emerald-700 border-emerald-200',

  pending: 'bg-amber-50 text-amber-700 border-amber-200',
  pending_replacement: 'bg-amber-50 text-amber-700 border-amber-200',
  accepted_by_employee: 'bg-sky-50 text-sky-700 border-sky-200',
  exchange_requested: 'bg-amber-50 text-amber-700 border-amber-200',
  late: 'bg-amber-50 text-amber-700 border-amber-200',
  in_review: 'bg-amber-50 text-amber-700 border-amber-200',
  open: 'bg-amber-50 text-amber-700 border-amber-200',

  rejected: 'bg-rose-50 text-rose-700 border-rose-200',
  absent: 'bg-rose-50 text-rose-700 border-rose-200',
  cancelled: 'bg-rose-50 text-rose-700 border-rose-200',
  emergency_open: 'bg-rose-50 text-rose-700 border-rose-200',

  scheduled: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  excused: 'bg-purple-50 text-purple-700 border-purple-200',
};

const LABELS = {
  pending_replacement: 'Finding Replacement',
  accepted_by_employee: 'Awaiting Manager Approval',
  exchange_requested: 'Exchange Requested',
  emergency_open: 'Emergency Open',
};

export default function StatusBadge({ status, label }) {
  const key = (status || '').toLowerCase();
  const cls = STATUS_STYLES[key] || 'bg-slate-100 text-slate-700 border-slate-200';
  const text = label || LABELS[key] || (status ? status.replace(/_/g, ' ') : 'Unknown');

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border capitalize ${cls}`}
    >
      {text}
    </span>
  );
}
