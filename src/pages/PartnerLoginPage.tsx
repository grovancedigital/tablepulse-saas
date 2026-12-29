import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Store, Lock, ArrowLeft, AlertCircle } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { TactileButton } from '../components/AnimatedPrimitives';
import { AppRoute } from './PublicWebsite';

export default function PartnerLoginPage({ onNavigate }: { onNavigate: (r: AppRoute) => void }) {
  const { loginRestaurant } = usePlatform();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    const res = await loginRestaurant(email, password);
    setLoading(false);
    if (!res.ok) {
      setError(res.error || 'Login failed.');
      return;
    }
    onNavigate({ name: 'dashboard', tab: 'overview' });
  };

  return (
    <div className="min-h-screen bg-[#07090f] text-slate-100 flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md rounded-3xl border border-slate-800 bg-slate-900/90 p-7 shadow-2xl"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-400">
              <Store className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold text-white">Restaurant Partner Login</h1>
              <p className="text-xs text-slate-400">Access Counter, Kitchen & Management OS</p>
            </div>
          </div>
          <button
            onClick={() => onNavigate({ name: 'home' })}
            className="rounded-xl border border-slate-800 bg-slate-950 p-2 text-slate-400 hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
        </div>

        {error && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="text-xs font-semibold text-slate-300">Owner / Staff Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="owner@pizzahouse.pk"
              className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white outline-none focus:border-amber-500"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-300">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white outline-none focus:border-amber-500"
            />
          </div>

          <TactileButton
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 py-3 text-sm font-extrabold text-slate-950"
          >
            <Lock className="h-4 w-4" />
            {loading ? 'Signing In...' : 'Sign In to Restaurant OS'}
          </TactileButton>
        </form>

        <div className="mt-5 rounded-2xl border border-slate-800 bg-slate-950/70 p-3.5 text-[11px] text-slate-400 space-y-1">
          <div className="font-semibold text-slate-300">Demo Restaurant Logins (Local Mode):</div>
          <div>Pizza House: <code className="text-amber-300">owner@pizzahouse.pk</code> / <code className="text-amber-300">password123</code></div>
          <div>Burger Station: <code className="text-emerald-300">owner@burgerstation.pk</code> / <code className="text-emerald-300">password123</code></div>
          <div>Royal Biryani: <code className="text-cyan-300">owner@royalbiryani.pk</code> / <code className="text-cyan-300">password123</code></div>
        </div>
      </motion.div>
    </div>
  );
}
