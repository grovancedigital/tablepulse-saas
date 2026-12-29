import React from 'react';
import { motion } from 'framer-motion';
import {
  QrCode,
  BellRing,
  Wifi,
  Receipt,
  ChefHat,
  BarChart3,
  CheckCircle2,
  ArrowRight,
  LogIn,
  Plus,
  Sparkles,
  Smartphone,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { THEME_PRESETS } from '../data/themes';
import { TactileButton } from '../components/AnimatedPrimitives';

export type AppRoute =
  | { name: 'home' }
  | { name: 'register'; planId?: string }
  | { name: 'login' }
  | { name: 'dashboard'; tab?: string }
  | { name: 'table'; slug: string; tableNumber: number }
  | { name: 'admin' };

export default function PublicWebsite({ onNavigate }: { onNavigate: (r: AppRoute) => void }) {
  const { plans, restaurants } = usePlatform();
  const activeShowcase = restaurants.filter((r) => r.subscriptionStatus === 'active').slice(0, 3);

  return (
    <div className="min-h-screen bg-[#07090f] text-slate-100 overflow-x-hidden">
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-40 -left-32 h-96 w-96 rounded-full bg-amber-500/15 blur-[120px]" />
        <div className="absolute top-1/3 -right-32 h-96 w-96 rounded-full bg-emerald-500/12 blur-[130px]" />
      </div>

      {/* Navbar */}
      <header className="relative mx-auto flex max-w-6xl items-center justify-between px-4 py-5 sm:px-6">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 font-black text-slate-950">
            TP
          </div>
          <div>
            <span className="text-lg font-extrabold tracking-tight text-white">TablePulse</span>
            <span className="ml-2 hidden sm:inline-block rounded-full border border-slate-700 bg-slate-900 px-2 py-0.5 text-[10px] font-semibold text-slate-400">
              Restaurant SaaS OS
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <TactileButton
            onClick={() => onNavigate({ name: 'login' })}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900/90 px-4 py-2 text-xs font-bold text-slate-200 hover:border-slate-500"
          >
            <LogIn className="h-3.5 w-3.5 text-amber-400" />
            Partner Login
          </TactileButton>
          <TactileButton
            onClick={() => onNavigate({ name: 'register' })}
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-xs font-extrabold text-slate-950"
          >
            <Plus className="h-3.5 w-3.5" />
            Register Restaurant
          </TactileButton>
        </div>
      </header>

      {/* Hero */}
      <section className="relative mx-auto max-w-6xl px-4 pt-10 pb-14 sm:px-6 text-center">
        <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }}>
          <span className="inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-amber-400/10 px-4 py-1.5 text-xs font-semibold text-amber-300">
            <Sparkles className="h-3.5 w-3.5" />
            ZERO APP DOWNLOAD • MULTI-TENANT RESTAURANT OPERATING SYSTEM
          </span>

          <h1 className="mt-6 text-4xl font-extrabold tracking-tight text-white sm:text-6xl">
            Turn Every Dining Table Into a{' '}
            <span className="bg-gradient-to-r from-amber-300 via-orange-400 to-rose-400 bg-clip-text text-transparent">
              Live Self-Service Hub
            </span>
          </h1>

          <p className="mx-auto mt-5 max-w-2xl text-base text-slate-400 sm:text-lg">
            One centralized SaaS platform where every restaurant gets its own branded QR menu,
            real-time kitchen display, waiter bell alerts, 1-tap Wi-Fi, and exact-amount QR bill
            verification.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <TactileButton
              onClick={() => onNavigate({ name: 'register' })}
              className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 px-6 py-3.5 text-sm font-extrabold text-slate-950 shadow-[0_0_30px_rgba(245,158,11,0.35)]"
            >
              Start Your Restaurant
              <ArrowRight className="h-4 w-4" />
            </TactileButton>
            <TactileButton
              onClick={() => onNavigate({ name: 'login' })}
              className="inline-flex items-center gap-2 rounded-2xl border border-slate-700 bg-slate-900/80 px-6 py-3.5 text-sm font-semibold text-slate-200 hover:border-slate-500"
            >
              <LogIn className="h-4 w-4 text-amber-400" />
              Restaurant Counter Login
            </TactileButton>
          </div>
        </motion.div>

        <div className="mt-14 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {[
            { icon: QrCode, title: 'Branded Table QR', color: 'text-amber-400' },
            { icon: ChefHat, title: 'Live Kitchen KDS', color: 'text-orange-400' },
            { icon: BellRing, title: 'Waiter Ring Alerts', color: 'text-rose-400' },
            { icon: Wifi, title: '1-Tap Guest Wi-Fi', color: 'text-cyan-400' },
            { icon: Receipt, title: 'Split & Exact Bill', color: 'text-emerald-400' },
            { icon: BarChart3, title: 'Sales Analytics', color: 'text-indigo-400' },
          ].map((f) => (
            <motion.div
              key={f.title}
              whileHover={{ y: -3 }}
              className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4 text-left"
            >
              <f.icon className={`h-5 w-5 ${f.color}`} />
              <div className="mt-2.5 text-xs font-bold text-white">{f.title}</div>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Live Customer QR Showcase */}
      <section className="relative mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="mb-6">
          <h2 className="text-2xl font-bold text-white">Live Branded Customer Menus</h2>
          <p className="mt-1 text-sm text-slate-400">
            Har restaurant ka apna theme, menu, Wi-Fi aur payment setup hota hai. Customer ko koi app download nahi karni parti.
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-3">
          {activeShowcase.map((rest) => {
            const theme = THEME_PRESETS[rest.themeId] || THEME_PRESETS.ember;
            return (
              <motion.div
                key={rest.id}
                whileHover={{ y: -4 }}
                className="flex flex-col justify-between rounded-3xl border border-slate-800 bg-slate-900/75 p-5"
              >
                <div>
                  <div className="flex items-center gap-3">
                    <div
                      className="flex h-12 w-12 items-center justify-center rounded-2xl text-2xl"
                      style={{ backgroundColor: `${theme.hex}22`, border: `1px solid ${theme.hex}55` }}
                    >
                      {rest.logoEmoji}
                    </div>
                    <div>
                      <h3 className="font-bold text-white">{rest.name}</h3>
                      <p className="text-xs text-slate-400">{theme.name} • {rest.address.split(',')[0]}</p>
                    </div>
                  </div>
                  <p className="mt-3 text-xs text-slate-400">{rest.tagline}</p>
                </div>

                <TactileButton
                  onClick={() => onNavigate({ name: 'table', slug: rest.slug, tableNumber: 1 })}
                  className="mt-5 flex w-full items-center justify-center gap-1.5 rounded-xl bg-white py-2.5 text-xs font-bold text-slate-950"
                >
                  <Smartphone className="h-3.5 w-3.5" />
                  Open Table 01 QR Menu
                </TactileButton>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* Subscription Plans */}
      <section className="relative mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="text-center mb-8">
          <h2 className="text-2xl font-bold text-white">Simple Monthly SaaS Pricing</h2>
          <p className="mt-1 text-sm text-slate-400">
            Register your restaurant today — accounts are reviewed and activated by TablePulse admin.
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-3">
          {plans.filter((p) => p.isActive).map((plan, idx) => (
            <motion.div
              key={plan.id}
              whileHover={{ y: -4 }}
              className={`rounded-3xl border p-6 ${
                idx === 1
                  ? 'border-amber-500/50 bg-gradient-to-b from-amber-500/10 to-slate-900/90'
                  : 'border-slate-800 bg-slate-900/60'
              }`}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold text-white">{plan.name}</h3>
                {idx === 1 && (
                  <span className="rounded-full bg-amber-500 px-2.5 py-0.5 text-[11px] font-bold text-slate-950">
                    Recommended
                  </span>
                )}
              </div>
              <div className="mt-4 flex items-baseline gap-1">
                <span className="text-3xl font-extrabold text-white">
                  PKR {plan.pricePkr.toLocaleString()}
                </span>
                <span className="text-xs text-slate-400">/month</span>
              </div>
              <ul className="mt-5 space-y-2.5">
                {plan.features.map((f) => (
                  <li key={f} className="flex items-center gap-2 text-xs text-slate-300">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                    {f}
                  </li>
                ))}
              </ul>
              <TactileButton
                onClick={() => onNavigate({ name: 'register', planId: plan.id })}
                className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800 py-2.5 text-xs font-bold text-white hover:bg-slate-700"
              >
                Register with {plan.name}
                <ArrowRight className="h-3.5 w-3.5" />
              </TactileButton>
            </motion.div>
          ))}
        </div>
      </section>
    </div>
  );
}
