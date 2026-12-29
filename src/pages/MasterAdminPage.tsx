import React, { useState } from 'react';
import {
  ShieldCheck,
  TrendingUp,
  Store,
  PauseCircle,
  PlayCircle,
  XCircle,
  ArrowLeft,
  Lock,
  LogOut,
  AlertCircle,
  FileText,
  Settings,
  CreditCard,
  Database,
  RotateCcw,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { Restaurant } from '../types/tablepulse';
import { TactileButton } from '../components/AnimatedPrimitives';
import { AppRoute } from './PublicWebsite';

type AdminTab = 'overview' | 'restaurants' | 'plans' | 'logs' | 'settings';

export default function MasterAdminPage({ onNavigate }: { onNavigate: (r: AppRoute) => void }) {
  const {
    auth,
    isCloudConnected,
    restaurants,
    orders,
    plans,
    auditLogs,
    subscriptionPayments,
    platformSettings,
    loginMasterAdmin,
    logoutMasterAdmin,
    adminUpdateRestaurantStatus,
    adminChangeRestaurantPlan,
    adminUpdatePlan,
    adminUpdatePlatformSettings,
    resetLocalSandbox,
  } = usePlatform();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [tab, setTab] = useState<AdminTab>('overview');
  const [selectedRest, setSelectedRest] = useState<Restaurant | null>(null);

  if (!auth.isMasterAdmin) {
    const handleLogin = async (e: React.FormEvent) => {
      e.preventDefault();
      setError('');
      const res = await loginMasterAdmin(email, password);
      if (!res.ok) setError(res.error || 'Access denied.');
    };

    return (
      <div className="min-h-screen bg-[#05070c] text-slate-100 flex items-center justify-center p-4">
        <div className="w-full max-w-sm rounded-3xl border border-slate-800 bg-slate-900/90 p-7 shadow-2xl">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-400">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-base font-extrabold text-white">Master Admin OS</h1>
                <p className="text-[11px] text-slate-400">
                  {isCloudConnected ? 'Supabase Server-Authorized' : 'Local Sandbox Mode'}
                </p>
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
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {error}
            </div>
          )}

          <form onSubmit={handleLogin} className="mt-5 space-y-3.5">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Master Admin Email"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white outline-none focus:border-emerald-500"
            />
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Master Password"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white outline-none focus:border-emerald-500"
            />
            <TactileButton
              type="submit"
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-500 py-3 text-sm font-extrabold text-slate-950"
            >
              <Lock className="h-4 w-4" />
              Authenticate
            </TactileButton>
          </form>
        </div>
      </div>
    );
  }

  const activeRest = restaurants.filter((r) => r.subscriptionStatus === 'active');
  const pendingRest = restaurants.filter((r) => r.subscriptionStatus === 'pending');
  const pausedRest = restaurants.filter((r) => r.subscriptionStatus === 'paused');
  const mrr = activeRest.reduce((s, r) => s + r.monthlyFeePkr, 0);

  return (
    <div className="min-h-screen bg-[#07090f] text-slate-100 p-4 sm:p-8">
      <div className="mx-auto max-w-6xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-400">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-white">TablePulse Master Admin OS</h1>
              <p className="text-xs text-slate-400 flex items-center gap-2">
                <Database className="h-3.5 w-3.5" />
                {isCloudConnected
                  ? 'Connected to Supabase PostgreSQL + RLS'
                  : 'Running in Local Sandbox (Add .env for Supabase Cloud DB)'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {!isCloudConnected && (
              <TactileButton
                onClick={resetLocalSandbox}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-bold text-slate-300"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Sandbox
              </TactileButton>
            )}
            <TactileButton
              onClick={() => {
                logoutMasterAdmin();
                onNavigate({ name: 'home' });
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs font-bold text-rose-300"
            >
              <LogOut className="h-3.5 w-3.5" />
              Lock & Exit
            </TactileButton>
          </div>
        </div>

        {/* Nav */}
        <div className="mt-5 flex flex-wrap gap-2">
          {[
            { id: 'overview' as const, label: 'Overview', icon: TrendingUp },
            { id: 'restaurants' as const, label: `Restaurants (${restaurants.length})`, icon: Store },
            { id: 'plans' as const, label: 'Plans & Pricing', icon: CreditCard },
            { id: 'logs' as const, label: `Audit Logs (${auditLogs.length})`, icon: FileText },
            { id: 'settings' as const, label: 'Platform Settings', icon: Settings },
          ].map((t) => (
            <TactileButton
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2 text-xs font-bold ${
                tab === t.id
                  ? 'bg-emerald-500 text-slate-950'
                  : 'border border-slate-800 bg-slate-900 text-slate-300'
              }`}
            >
              <t.icon className="h-4 w-4" />
              {t.label}
            </TactileButton>
          ))}
        </div>

        {/* OVERVIEW */}
        {tab === 'overview' && (
          <div className="mt-6 space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-3xl border border-emerald-500/30 bg-emerald-500/10 p-5">
                <div className="text-xs font-bold text-emerald-300">MONTHLY RECURRING REVENUE</div>
                <div className="mt-2 text-3xl font-extrabold text-white">PKR {mrr.toLocaleString()}</div>
                <div className="mt-1 text-xs text-slate-400">{activeRest.length} active tenants</div>
              </div>
              <div className="rounded-3xl border border-slate-800 bg-slate-900/80 p-5">
                <div className="text-xs font-bold text-amber-300">PENDING APPROVALS</div>
                <div className="mt-2 text-3xl font-extrabold text-white">{pendingRest.length}</div>
                <div className="mt-1 text-xs text-slate-400">{pausedRest.length} paused accounts</div>
              </div>
              <div className="rounded-3xl border border-slate-800 bg-slate-900/80 p-5">
                <div className="text-xs font-bold text-cyan-300">PLATFORM ORDERS</div>
                <div className="mt-2 text-3xl font-extrabold text-white">{orders.length}</div>
                <div className="mt-1 text-xs text-slate-400">Across all tenants</div>
              </div>
              <div className="rounded-3xl border border-slate-800 bg-slate-900/80 p-5">
                <div className="text-xs font-bold text-indigo-300">SUBSCRIPTION PAYMENTS</div>
                <div className="mt-2 text-3xl font-extrabold text-white">{subscriptionPayments.length}</div>
                <div className="mt-1 text-xs text-slate-400">Recorded billing entries</div>
              </div>
            </div>

            <div className="rounded-3xl border border-slate-800 bg-slate-900/80 p-5">
              <h3 className="text-sm font-bold text-white mb-3">Recent Subscription Payments</h3>
              <div className="space-y-2">
                {subscriptionPayments.map((sp) => (
                  <div key={sp.id} className="flex justify-between text-xs border-b border-slate-800 pb-2">
                    <span className="font-semibold text-white">{sp.restaurantName} ({sp.planName})</span>
                    <span className="text-emerald-400 font-bold">PKR {sp.amountPkr.toLocaleString()} • {sp.billingPeriod}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* RESTAURANTS */}
        {tab === 'restaurants' && (
          <div className="mt-6 grid gap-6 lg:grid-cols-3">
            <div className="lg:col-span-2 space-y-3">
              {restaurants.map((r) => (
                <div
                  key={r.id}
                  onClick={() => setSelectedRest(r)}
                  className={`cursor-pointer rounded-2xl border p-4 transition ${
                    selectedRest?.id === r.id
                      ? 'border-emerald-400 bg-slate-900'
                      : 'border-slate-800 bg-slate-900/70 hover:border-slate-700'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="text-2xl">{r.logoEmoji}</span>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-white">{r.name}</span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                              r.subscriptionStatus === 'active'
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : r.subscriptionStatus === 'pending'
                                ? 'bg-amber-500/20 text-amber-300'
                                : 'bg-rose-500/20 text-rose-300'
                            }`}
                          >
                            {r.subscriptionStatus}
                          </span>
                        </div>
                        <div className="text-xs text-slate-400">
                          {r.ownerName} ({r.ownerEmail}) • PKR {r.monthlyFeePkr.toLocaleString()}/mo
                        </div>
                      </div>
                    </div>

                    <div className="flex gap-2" onClick={(e) => e.stopPropagation()}>
                      {r.subscriptionStatus === 'pending' && (
                        <>
                          <TactileButton
                            onClick={() => adminUpdateRestaurantStatus(r.id, 'active', 'Approved by Master Admin')}
                            className="inline-flex items-center gap-1 rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-extrabold text-slate-950"
                          >
                            <PlayCircle className="h-3.5 w-3.5" /> Approve
                          </TactileButton>
                          <TactileButton
                            onClick={() => adminUpdateRestaurantStatus(r.id, 'rejected', 'Rejected by Master Admin')}
                            className="inline-flex items-center gap-1 rounded-xl bg-rose-500/20 px-3 py-1.5 text-xs font-bold text-rose-300"
                          >
                            <XCircle className="h-3.5 w-3.5" /> Reject
                          </TactileButton>
                        </>
                      )}
                      {r.subscriptionStatus === 'active' && (
                        <TactileButton
                          onClick={() => adminUpdateRestaurantStatus(r.id, 'paused', 'Paused for unpaid invoice')}
                          className="inline-flex items-center gap-1 rounded-xl bg-rose-500/20 px-3 py-1.5 text-xs font-bold text-rose-300"
                        >
                          <PauseCircle className="h-3.5 w-3.5" /> Pause
                        </TactileButton>
                      )}
                      {(r.subscriptionStatus === 'paused' || r.subscriptionStatus === 'rejected') && (
                        <TactileButton
                          onClick={() => adminUpdateRestaurantStatus(r.id, 'active', 'Reactivated by Master Admin')}
                          className="inline-flex items-center gap-1 rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-extrabold text-slate-950"
                        >
                          <PlayCircle className="h-3.5 w-3.5" /> Reactivate
                        </TactileButton>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Detail Inspector */}
            <div className="rounded-3xl border border-slate-800 bg-slate-900/80 p-5 h-fit">
              {selectedRest ? (
                <div className="space-y-3 text-xs">
                  <div className="flex items-center gap-2 text-base font-extrabold text-white">
                    <span>{selectedRest.logoEmoji}</span>
                    <span>{selectedRest.name}</span>
                  </div>
                  <div className="text-slate-400">{selectedRest.address}</div>
                  <div className="border-t border-slate-800 pt-3 space-y-1.5">
                    <div><span className="text-slate-400">Owner:</span> {selectedRest.ownerName}</div>
                    <div><span className="text-slate-400">Email:</span> {selectedRest.ownerEmail}</div>
                    <div><span className="text-slate-400">Phone:</span> {selectedRest.phone}</div>
                    <div><span className="text-slate-400">Next Bill:</span> {selectedRest.nextBillingDate}</div>
                    <div>
                      <span className="text-slate-400">Orders:</span>{' '}
                      {orders.filter((o) => o.restaurantId === selectedRest.id).length}
                    </div>
                  </div>
                  <div className="pt-2">
                    <label className="text-[11px] text-slate-400">Change Subscription Plan</label>
                    <select
                      value={selectedRest.planId}
                      onChange={(e) => adminChangeRestaurantPlan(selectedRest.id, e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                    >
                      {plans.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} (PKR {p.pricePkr.toLocaleString()}/mo)
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-slate-500 text-center py-8">
                  Click any restaurant to inspect profile, owner, orders summary, and plan.
                </p>
              )}
            </div>
          </div>
        )}

        {/* PLANS */}
        {tab === 'plans' && (
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {plans.map((p) => (
              <div key={p.id} className="rounded-3xl border border-slate-800 bg-slate-900/80 p-5 space-y-3">
                <div className="text-base font-extrabold text-white">{p.name}</div>
                <div>
                  <label className="text-[11px] text-slate-400">Monthly Price (PKR)</label>
                  <input
                    type="number"
                    value={p.pricePkr}
                    onChange={(e) => adminUpdatePlan(p.id, { pricePkr: Number(e.target.value) })}
                    className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-400">Max Tables</label>
                  <input
                    type="number"
                    value={p.maxTables}
                    onChange={(e) => adminUpdatePlan(p.id, { maxTables: Number(e.target.value) })}
                    className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                  />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* AUDIT LOGS */}
        {tab === 'logs' && (
          <div className="mt-6 rounded-3xl border border-slate-800 bg-slate-900/80 p-5 space-y-2.5">
            {auditLogs.map((l) => (
              <div key={l.id} className="flex flex-wrap justify-between gap-2 text-xs border-b border-slate-800 pb-2.5">
                <div>
                  <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[10px] text-emerald-300 mr-2">
                    {l.action}
                  </span>
                  <span className="font-bold text-white">{l.targetRestaurantName || 'Platform'}</span>
                  <span className="text-slate-400 ml-2">— {l.details}</span>
                </div>
                <span className="text-slate-500">{new Date(l.createdAt).toLocaleString()}</span>
              </div>
            ))}
          </div>
        )}

        {/* PLATFORM SETTINGS */}
        {tab === 'settings' && (
          <div className="mt-6 max-w-lg rounded-3xl border border-slate-800 bg-slate-900/80 p-5 space-y-3">
            <h3 className="text-sm font-bold text-white">Global Platform Settings</h3>
            <input
              value={platformSettings.platformName}
              onChange={(e) => adminUpdatePlatformSettings({ platformName: e.target.value })}
              placeholder="Platform Name"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
            />
            <input
              value={platformSettings.supportEmail}
              onChange={(e) => adminUpdatePlatformSettings({ supportEmail: e.target.value })}
              placeholder="Support Email"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
            />
            <input
              value={platformSettings.supportPhone}
              onChange={(e) => adminUpdatePlatformSettings({ supportPhone: e.target.value })}
              placeholder="Support Phone"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
            />
          </div>
        )}
      </div>
    </div>
  );
}
