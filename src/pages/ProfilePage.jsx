import React, { useEffect, useState } from 'react';
import { Plus, Save, Trash2, UserCircle } from 'lucide-react';
import Layout from '../components/Layout';
import { apiRequest } from '../api/client';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export default function ProfilePage() {
  const [profile, setProfile] = useState(null);
  const [form, setForm] = useState({
    full_name: '',
    phone: '',
    bio: '',
    experience_years: 1,
    hourly_rate: 180,
    preferred_shift_type: 'any',
    willingness_score: 0.9,
    max_weekly_hours: 24,
    college_or_note: '',
  });
  const [skills, setSkills] = useState([]);
  const [newSkill, setNewSkill] = useState({ name: '', proficiency_level: 4 });
  const [availability, setAvailability] = useState([]);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiRequest('/api/profile').then((data) => {
      setProfile(data);
      setForm({
        full_name: data.full_name || '',
        phone: data.profile?.phone || '',
        bio: data.profile?.bio || '',
        experience_years: data.profile?.experience_years ?? 1,
        hourly_rate: data.profile?.hourly_rate ?? 180,
        preferred_shift_type: data.profile?.preferred_shift_type || 'any',
        willingness_score: data.profile?.willingness_score ?? 0.85,
        max_weekly_hours: data.profile?.max_weekly_hours ?? 24,
        college_or_note: data.profile?.college_or_note || '',
      });
      setSkills(data.skills || []);
      const avMap = {};
      (data.availability || []).forEach((a) => {
        avMap[a.day_of_week] = a;
      });
      setAvailability(
        DAYS.map((_, idx) => ({
          day_of_week: idx,
          start_time: avMap[idx]?.start_time || '09:00',
          end_time: avMap[idx]?.end_time || '18:00',
          is_available: avMap[idx]?.is_available ?? false,
        }))
      );
    });
  }, []);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMsg('');
    setErr('');
    try {
      await apiRequest('/api/profile', {
        method: 'PUT',
        body: JSON.stringify({ ...form, skills }),
      });
      await apiRequest('/api/availability', {
        method: 'PUT',
        body: JSON.stringify(availability),
      });
      setMsg('Profile, skills, and weekly availability saved!');
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setSaving(false);
    }
  };

  const addSkill = () => {
    if (!newSkill.name.trim()) return;
    if (skills.some((s) => s.name.toLowerCase() === newSkill.name.trim().toLowerCase())) return;
    setSkills([...skills, { name: newSkill.name.trim(), proficiency_level: Number(newSkill.proficiency_level) }]);
    setNewSkill({ name: '', proficiency_level: 4 });
  };

  return (
    <Layout title="Employee Profile & Availability" subtitle="Manage your skills, experience, and weekly schedule">
      {msg && <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm">{msg}</div>}
      {err && <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">{err}</div>}

      <form onSubmit={handleSaveProfile} className="grid lg:grid-cols-2 gap-6">
        {/* Personal & Work Details */}
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-4">
          <h2 className="text-lg font-bold text-navy-900 flex items-center gap-2">
            <UserCircle className="w-5 h-5 text-sky-600" />
            Profile & Preferences
          </h2>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Full Name</label>
              <input
                type="text"
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Phone</label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Experience (Yrs)</label>
              <input
                type="number"
                step="0.1"
                value={form.experience_years}
                onChange={(e) => setForm({ ...form, experience_years: Number(e.target.value) })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Max Hrs / Week</label>
              <input
                type="number"
                value={form.max_weekly_hours}
                onChange={(e) => setForm({ ...form, max_weekly_hours: Number(e.target.value) })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Preferred Shift</label>
              <select
                value={form.preferred_shift_type}
                onChange={(e) => setForm({ ...form, preferred_shift_type: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
              >
                <option value="any">Any</option>
                <option value="morning">Morning</option>
                <option value="afternoon">Afternoon</option>
                <option value="evening">Evening</option>
                <option value="night">Night</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">College / Note</label>
            <input
              type="text"
              value={form.college_or_note}
              onChange={(e) => setForm({ ...form, college_or_note: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Willingness to Cover Extra Shifts: {Math.round(form.willingness_score * 100)}%
            </label>
            <input
              type="range"
              min="0.1"
              max="1"
              step="0.05"
              value={form.willingness_score}
              onChange={(e) => setForm({ ...form, willingness_score: Number(e.target.value) })}
              className="w-full accent-purple-600"
            />
          </div>

          {/* Skills */}
          <div className="pt-2 border-t border-slate-100">
            <label className="block text-xs font-semibold text-slate-700 mb-2">Skills & Proficiency (1–5)</label>
            <div className="flex flex-wrap gap-2 mb-3">
              {skills.map((sk) => (
                <span
                  key={sk.name}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-purple-50 border border-purple-200 text-purple-800 text-xs font-semibold"
                >
                  {sk.name} ({sk.proficiency_level}/5)
                  <button
                    type="button"
                    onClick={() => setSkills(skills.filter((s) => s.name !== sk.name))}
                    className="text-purple-500 hover:text-rose-600"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Add skill (e.g. Barista)"
                value={newSkill.name}
                onChange={(e) => setNewSkill({ ...newSkill, name: e.target.value })}
                className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
              <select
                value={newSkill.proficiency_level}
                onChange={(e) => setNewSkill({ ...newSkill, proficiency_level: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
              >
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>Lvl {n}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={addSkill}
                className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold flex items-center gap-1"
              >
                <Plus className="w-4 h-4" /> Add
              </button>
            </div>
          </div>
        </div>

        {/* Weekly Availability */}
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm flex flex-col justify-between">
          <div>
            <h2 className="text-lg font-bold text-navy-900 mb-4">Weekly Availability Schedule</h2>
            <div className="space-y-3">
              {availability.map((slot, idx) => (
                <div
                  key={slot.day_of_week}
                  className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl border border-slate-200"
                >
                  <label className="flex items-center gap-2.5 min-w-[120px] text-sm font-semibold text-navy-900">
                    <input
                      type="checkbox"
                      checked={slot.is_available}
                      onChange={(e) => {
                        const next = [...availability];
                        next[idx].is_available = e.target.checked;
                        setAvailability(next);
                      }}
                      className="w-4 h-4 accent-sky-600 rounded"
                    />
                    {DAYS[slot.day_of_week]}
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="time"
                      disabled={!slot.is_available}
                      value={slot.start_time}
                      onChange={(e) => {
                        const next = [...availability];
                        next[idx].start_time = e.target.value;
                        setAvailability(next);
                      }}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs disabled:opacity-40"
                    />
                    <span className="text-xs text-slate-400">to</span>
                    <input
                      type="time"
                      disabled={!slot.is_available}
                      value={slot.end_time}
                      onChange={(e) => {
                        const next = [...availability];
                        next[idx].end_time = e.target.value;
                        setAvailability(next);
                      }}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs disabled:opacity-40"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="mt-6 w-full py-3 rounded-xl bg-pink-600 hover:bg-pink-700 text-white font-semibold text-sm flex items-center justify-center gap-2 transition"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Saving...' : 'Save Profile & Availability'}
          </button>
        </div>
      </form>
    </Layout>
  );
}
