import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Lock, Mail, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const DEMO_ACCOUNTS = [
  { label: 'Employee (Aarav)', email: 'aarav@shiftshare.ai', role: 'Barista • Chai & Brew' },
  { label: 'Employee (Ananya)', email: 'ananya@shiftshare.ai', role: 'Barista • Chai & Brew' },
  { label: 'Manager (Nikhil)', email: 'nikhil.mgr@chaibrew.in', role: 'Manager • Chai & Brew' },
  { label: 'Employer (Rajeshwari)', email: 'rajeshwari@chaibrew.in', role: 'Owner • Chai & Brew' },
  { label: 'Admin (Vikramaditya)', email: 'admin@shiftshare.ai', role: 'Platform Admin' },
];

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const u = await login(email, password);
      navigate(u.role === 'admin' ? '/admin' : '/dashboard');
    } catch (err) {
      setError(err.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async (demoEmail) => {
    setEmail(demoEmail);
    setPassword('ShiftShare@2026');
    setError('');
    setLoading(true);
    try {
      const u = await login(demoEmail, 'ShiftShare@2026');
      navigate(u.role === 'admin' ? '/admin' : '/dashboard');
    } catch (err) {
      setError(err.message || 'Demo login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-pink-100 via-rose-50 to-purple-100 flex items-center justify-center p-4">
      <div className="max-w-4xl w-full grid md:grid-cols-2 bg-white rounded-3xl shadow-2xl shadow-pink-500/10 border border-pink-100 overflow-hidden">
        {/* Left Form */}
        <div className="p-8 sm:p-10">
          <Link to="/" className="inline-flex items-center gap-2 text-rose-950 font-display font-bold text-lg mb-6">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-pink-500 to-purple-600 flex items-center justify-center">
              <Sparkles className="w-4 h-4 text-white" />
            </div>
            ShiftShare AI
          </Link>
          <h1 className="text-2xl font-bold text-navy-900">Welcome back</h1>
          <p className="text-sm text-slate-500 mt-1 mb-6">Sign in to manage your shifts and AI exchanges.</p>

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Email Address</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Password</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-xl bg-pink-600 hover:bg-pink-700 text-white font-semibold text-sm flex items-center justify-center gap-2 transition disabled:opacity-60"
            >
              {loading ? 'Signing in...' : 'Sign In'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <p className="text-xs text-slate-500 mt-6 text-center">
            Don't have an account?{' '}
            <Link to="/register" className="text-purple-600 font-semibold hover:underline">
              Create account
            </Link>
          </p>
        </div>

        {/* Right Quick Demo Panel */}
        <div className="bg-slate-50 p-8 sm:p-10 border-t md:border-t-0 md:border-l border-slate-200 flex flex-col justify-center">
          <span className="text-xs font-bold uppercase tracking-wider text-purple-600 mb-1">
            1-Click Demo Access
          </span>
          <h2 className="text-lg font-bold text-navy-900 mb-2">Explore Role Dashboards</h2>
          <p className="text-xs text-slate-500 mb-4">
            Click any seeded account below to sign in instantly (password: <code>ShiftShare@2026</code>).
          </p>
          <div className="space-y-2.5">
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.email}
                type="button"
                disabled={loading}
                onClick={() => handleDemoLogin(acc.email)}
                className="w-full text-left p-3 rounded-xl bg-white border border-slate-200 hover:border-purple-400 hover:shadow-sm transition flex items-center justify-between"
              >
                <div>
                  <p className="text-sm font-semibold text-navy-900">{acc.label}</p>
                  <p className="text-xs text-slate-500">{acc.role}</p>
                </div>
                <ArrowRight className="w-4 h-4 text-purple-500" />
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
