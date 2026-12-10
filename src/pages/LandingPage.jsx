import React from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  CalendarCheck,
  CheckCircle2,
  Clock,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-rose-50/40 text-slate-900">
      {/* Top Navbar */}
      <nav className="bg-pink-50/90 backdrop-blur border-b border-pink-200 text-rose-950 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-pink-500 to-purple-600 flex items-center justify-center shadow-md shadow-pink-500/20">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <span className="font-display font-bold text-xl tracking-tight text-rose-950">ShiftShare AI</span>
          </div>
          <div className="hidden md:flex items-center gap-8 text-sm text-rose-800 font-medium">
            <a href="#features" className="hover:text-pink-600 transition">Features</a>
            <a href="#workflow" className="hover:text-pink-600 transition">How It Works</a>
            <a href="#businesses" className="hover:text-pink-600 transition">Use Cases</a>
          </div>
          <div className="flex items-center gap-3">
            <Link
              to="/login"
              className="px-4 py-2 rounded-xl text-sm font-semibold text-rose-900 hover:text-pink-700 hover:bg-pink-100/70 transition"
            >
              Sign In
            </Link>
            <Link
              to="/register"
              className="px-4 py-2 rounded-xl text-sm font-semibold bg-gradient-to-r from-pink-500 to-purple-600 text-white shadow-lg shadow-pink-500/25 hover:opacity-95 transition"
            >
              Get Started
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="bg-gradient-to-b from-pink-100 via-rose-50 to-white text-rose-950 pt-16 pb-24 px-4">
        <div className="max-w-7xl mx-auto grid lg:grid-cols-2 gap-12 items-center">
          <div>
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/80 border border-pink-200 text-pink-700 text-xs font-semibold mb-6 shadow-sm">
              <Sparkles className="w-3.5 h-3.5 text-pink-500" />
              AI-Powered Part-Time Workforce Scheduling
            </div>
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-tight mb-6 text-rose-950">
              Your Shift. Your Choice.{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-pink-600 to-purple-600">
                Smarter Workforce.
              </span>
            </h1>
            <p className="text-lg text-slate-700 leading-relaxed mb-8 max-w-xl">
              ShiftShare AI empowers part-time teams in cafes, restaurants, and retail stores to exchange shifts
              effortlessly—with Scikit-learn AI matching, zero double-booking, and mandatory manager approval.
            </p>
            <div className="flex flex-wrap gap-4">
              <Link
                to="/login"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-gradient-to-r from-pink-500 to-purple-600 text-white font-semibold shadow-xl shadow-pink-500/25 hover:opacity-95 transition"
              >
                Launch Live Demo
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/register"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-white border border-pink-200 text-rose-900 font-semibold hover:bg-pink-50 transition shadow-sm"
              >
                Create Account
              </Link>
            </div>
            <div className="mt-10 grid grid-cols-3 gap-6 pt-8 border-t border-pink-200/80">
              <div>
                <p className="text-2xl font-bold text-pink-600">Top 5</p>
                <p className="text-xs text-slate-600">AI-Ranked Replacements</p>
              </div>
              <div>
                <p className="text-2xl font-bold text-purple-600">100%</p>
                <p className="text-xs text-slate-600">Conflict-Free Schedules</p>
              </div>
              <div>
                <p className="text-2xl font-bold text-emerald-600">Manager</p>
                <p className="text-xs text-slate-600">Approved Governance</p>
              </div>
            </div>
          </div>

          {/* Interactive Preview Card */}
          <div className="bg-white/90 backdrop-blur-xl border border-pink-200 rounded-3xl p-6 shadow-xl shadow-pink-500/10">
            <div className="flex items-center justify-between mb-5">
              <div>
                <span className="text-xs font-semibold text-pink-600 uppercase tracking-wider">
                  Live AI Match Engine
                </span>
                <h3 className="text-lg font-bold text-rose-950">Morning Barista Rush • 08:30–13:30</h3>
              </div>
              <span className="px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-700 text-xs font-semibold">
                Exam Conflict
              </span>
            </div>

            <div className="space-y-3">
              {[
                { name: 'Ananya Iyer', score: 94.6, tags: ['Barista 5/5', 'Available', 'Low Hours'], color: 'emerald' },
                { name: 'Diya Nair', score: 91.2, tags: ['POS Billing', '98% Reliable'], color: 'pink' },
                { name: 'Ishita Joshi', score: 86.8, tags: ['Morning Pref', 'Customer Service'], color: 'purple' },
              ].map((cand, i) => (
                <div
                  key={cand.name}
                  className="bg-rose-50/70 border border-pink-100 rounded-2xl p-4 flex items-center justify-between"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-gradient-to-br from-pink-500 to-purple-500 text-white flex items-center justify-center text-xs font-bold">
                      #{i + 1}
                    </div>
                    <div>
                      <p className="font-semibold text-sm text-rose-950">{cand.name}</p>
                      <div className="flex flex-wrap gap-1.5 mt-1">
                        {cand.tags.map((t) => (
                          <span key={t} className="text-[10px] px-2 py-0.5 rounded-full bg-white border border-pink-100 text-slate-600">
                            {t}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-lg font-bold text-emerald-600">{cand.score}%</p>
                    <p className="text-[10px] text-slate-500">Match Score</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-20 px-4 max-w-7xl mx-auto">
        <div className="text-center max-w-2xl mx-auto mb-14">
          <span className="text-xs font-bold uppercase tracking-wider text-purple-600">Platform Capabilities</span>
          <h2 className="text-3xl sm:text-4xl font-bold text-navy-900 mt-2">
            Built for Modern Part-Time Teams
          </h2>
          <p className="text-slate-600 mt-3">
            Every feature is engineered to balance student & part-time flexibility with operational reliability.
          </p>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[
            {
              icon: Sparkles,
              title: 'AI Employee Matching',
              desc: 'Weighted Scikit-learn cosine similarity ranks the top 5 eligible replacements by skills, availability, workload & reliability.',
              accent: 'text-purple-600 bg-purple-50',
            },
            {
              icon: ShieldCheck,
              title: 'Smart Conflict Detection',
              desc: 'Automatically blocks overlapping shifts, double-booking, unavailable time slots, and weekly working-hour limit breaches.',
              accent: 'text-sky-600 bg-sky-50',
            },
            {
              icon: AlertTriangle,
              title: 'Emergency Replacement Mode',
              desc: 'Flag urgent absences to notify top-matched available staff immediately while still requiring manager sign-off.',
              accent: 'text-rose-600 bg-rose-50',
            },
            {
              icon: CalendarCheck,
              title: 'Interactive Shift Calendar',
              desc: 'Visualize weekly schedules, track shift status badges, and submit exchange requests in two clicks.',
              accent: 'text-emerald-600 bg-emerald-50',
            },
            {
              icon: BarChart3,
              title: 'AI Workforce Analytics',
              desc: 'Recharts dashboards reveal most-exchanged roles, availability trends, workload balance, and staffing shortages.',
              accent: 'text-indigo-600 bg-indigo-50',
            },
            {
              icon: Users,
              title: '3 Role-Based Portals',
              desc: 'Dedicated dashboards for Part-Time Employees, Employers/Managers, and Platform Administrators.',
              accent: 'text-amber-600 bg-amber-50',
            },
          ].map((f) => {
            const Icon = f.icon;
            return (
              <div
                key={f.title}
                className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm hover:shadow-md transition"
              >
                <div className={`w-12 h-12 rounded-xl flex items-center justify-center mb-4 ${f.accent}`}>
                  <Icon className="w-6 h-6" />
                </div>
                <h3 className="text-lg font-bold text-navy-900 mb-2">{f.title}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{f.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Workflow Section */}
      <section id="workflow" className="bg-pink-50/70 py-20 px-4">
        <div className="max-w-7xl mx-auto">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <span className="text-xs font-bold uppercase tracking-wider text-pink-600">End-to-End Governance</span>
            <h2 className="text-3xl font-bold text-rose-950 mt-2">How Shift Exchange Works</h2>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              { step: '01', title: 'Request Exchange', desc: 'Employee selects a scheduled shift and submits a reason (e.g., college exam).' },
              { step: '02', title: 'AI Ranks Top 5', desc: 'AI evaluates availability, skills, workload & conflicts to rank the best 5 peers.' },
              { step: '03', title: 'Peer Accepts', desc: 'Notified replacement employee accepts the shift offer with one click.' },
              { step: '04', title: 'Manager Approves', desc: 'Employer reviews the AI match and approves—only then is the schedule updated.' },
            ].map((w) => (
              <div key={w.step} className="bg-white rounded-2xl p-6 border border-pink-100 shadow-sm">
                <span className="text-xs font-extrabold text-pink-600 bg-pink-50 px-2.5 py-1 rounded-full">
                  STEP {w.step}
                </span>
                <h3 className="text-lg font-bold text-rose-950 mt-4 mb-2">{w.title}</h3>
                <p className="text-sm text-slate-600">{w.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer id="businesses" className="bg-pink-100 text-rose-900 border-t border-pink-200 py-10 px-4">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-rose-950 font-display font-bold">
            <Sparkles className="w-5 h-5 text-pink-600" />
            ShiftShare AI
          </div>
          <p className="text-xs text-center text-rose-800">
            Built for Cafes, Restaurants, Retail Stores & Supermarkets • Your Shift. Your Choice. Smarter Workforce.
          </p>
          <div className="flex gap-4 text-xs font-semibold">
            <Link to="/login" className="hover:text-pink-700">Login</Link>
            <Link to="/register" className="hover:text-pink-700">Register</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
