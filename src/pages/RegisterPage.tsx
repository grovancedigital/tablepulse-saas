import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Store, ArrowLeft, AlertCircle, CheckCircle2 } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { THEME_PRESETS } from '../data/themes';
import { TactileButton } from '../components/AnimatedPrimitives';
import { AppRoute } from './PublicWebsite';

export default function RegisterPage({
  initialPlanId,
  onNavigate,
}: {
  initialPlanId?: string;
  onNavigate: (r: AppRoute) => void;
}) {
  const { plans, registerRestaurant } = usePlatform();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const [form, setForm] = useState({
    ownerName: '',
    ownerEmail: '',
    password: '',
    phone: '',
    address: '',
    name: '',
    tagline: '',
    logoEmoji: '🍽️',
    themeId: 'ember',
    planId: initialPlanId || plans[1]?.id || 'plan-pro',
    wifiSsid: '',
    wifiPassword: '',
    paymentMethodLabel: 'Raast / JazzCash',
    paymentAccount: '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    const res = await registerRestaurant(form);
    setLoading(false);
    if (!res.ok) {
      setError(res.error || 'Registration failed.');
      return;
    }
    onNavigate({ name: 'dashboard', tab: 'overview' });
  };

  return (
    <div className="min-h-screen bg-[#07090f] text-slate-100 py-8 px-4">
      <div className="mx-auto max-w-2xl">
        <div className="flex items-center justify-between mb-6">
          <TactileButton
            onClick={() => onNavigate({ name: 'home' })}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-300"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Website
          </TactileButton>
          <span className="text-xs text-slate-400">
            Already registered?{' '}
            <button
              onClick={() => onNavigate({ name: 'login' })}
              className="font-bold text-amber-400 hover:underline"
            >
              Partner Login
            </button>
          </span>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-3xl border border-slate-800 bg-slate-900/85 p-6 sm:p-8 shadow-2xl"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-400">
              <Store className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-white">Register Your Restaurant</h1>
              <p className="text-xs text-slate-400">
                Account enters Pending Approval status until verified by TablePulse Master Admin.
              </p>
            </div>
          </div>

          {error && (
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-5">
            {/* Owner Info */}
            <div className="space-y-3">
              <h2 className="text-xs font-bold uppercase tracking-wider text-amber-400">
                1. Owner Account
              </h2>
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  required
                  value={form.ownerName}
                  onChange={(e) => setForm({ ...form, ownerName: e.target.value })}
                  placeholder="Owner Full Name"
                  className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white outline-none focus:border-amber-500"
                />
                <input
                  required
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="Contact Phone (e.g. 0300-1234567)"
                  className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white outline-none focus:border-amber-500"
                />
                <input
                  type="email"
                  required
                  value={form.ownerEmail}
                  onChange={(e) => setForm({ ...form, ownerEmail: e.target.value })}
                  placeholder="Owner Email (for login)"
                  className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white outline-none focus:border-amber-500"
                />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder="Password (min 6 chars)"
                  className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white outline-none focus:border-amber-500"
                />
              </div>
            </div>

            {/* Restaurant Info & Branding */}
            <div className="space-y-3">
              <h2 className="text-xs font-bold uppercase tracking-wider text-amber-400">
                2. Restaurant & Brand Theme
              </h2>
              <div className="grid grid-cols-4 gap-3">
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Restaurant Name (e.g. Pizza House)"
                  className="col-span-3 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white outline-none focus:border-amber-500"
                />
                <input
                  value={form.logoEmoji}
                  onChange={(e) => setForm({ ...form, logoEmoji: e.target.value })}
                  placeholder="Emoji"
                  className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-center text-lg outline-none focus:border-amber-500"
                />
              </div>
              <input
                required
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                placeholder="Restaurant Address (Branch / City)"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white outline-none focus:border-amber-500"
              />
              <input
                value={form.tagline}
                onChange={(e) => setForm({ ...form, tagline: e.target.value })}
                placeholder="Short Tagline (optional)"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white outline-none focus:border-amber-500"
              />

              <div className="grid grid-cols-2 gap-2">
                {Object.values(THEME_PRESETS).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setForm({ ...form, themeId: t.id })}
                    className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs ${
                      form.themeId === t.id
                        ? 'border-amber-400 bg-amber-400/10 text-white'
                        : 'border-slate-800 bg-slate-950 text-slate-400'
                    }`}
                  >
                    <span className="h-3.5 w-3.5 rounded-full shrink-0" style={{ backgroundColor: t.hex }} />
                    <span className="font-bold">{t.name}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Wi-Fi, Payment & Plan */}
            <div className="space-y-3">
              <h2 className="text-xs font-bold uppercase tracking-wider text-amber-400">
                3. Wi-Fi, Payment & Subscription
              </h2>
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  value={form.wifiSsid}
                  onChange={(e) => setForm({ ...form, wifiSsid: e.target.value })}
                  placeholder="Guest Wi-Fi Name (SSID)"
                  className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white outline-none"
                />
                <input
                  value={form.wifiPassword}
                  onChange={(e) => setForm({ ...form, wifiPassword: e.target.value })}
                  placeholder="Guest Wi-Fi Password"
                  className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white outline-none"
                />
                <input
                  value={form.paymentAccount}
                  onChange={(e) => setForm({ ...form, paymentAccount: e.target.value })}
                  placeholder="Raast / JazzCash / Easypaisa Account"
                  className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white outline-none"
                />
                <select
                  value={form.planId}
                  onChange={(e) => setForm({ ...form, planId: e.target.value })}
                  className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white outline-none"
                >
                  {plans.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} — PKR {p.pricePkr.toLocaleString()}/mo
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <TactileButton
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 py-3.5 text-sm font-extrabold text-slate-950"
            >
              <CheckCircle2 className="h-4 w-4" />
              {loading ? 'Submitting Registration...' : 'Submit Registration (Pending Approval)'}
            </TactileButton>
          </form>
        </motion.div>
      </div>
    </div>
  );
}
