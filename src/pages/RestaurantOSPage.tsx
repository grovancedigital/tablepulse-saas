import React, { useEffect, useMemo, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  LayoutDashboard,
  ShoppingBag,
  ChefHat,
  QrCode,
  UtensilsCrossed,
  CreditCard,
  BellRing,
  Users,
  BarChart3,
  Settings,
  LogOut,
  Volume2,
  VolumeX,
  AlertTriangle,
  CheckCircle2,
  Plus,
  Trash2,
  ExternalLink,
  Search,
  Clock,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { THEME_PRESETS } from '../data/themes';
import { uploadAssetFile } from '../services/supabaseService';
import { OrderStatus, StaffRole } from '../types/tablepulse';
import { TactileButton } from '../components/AnimatedPrimitives';
import { playBellChime, playOrderAlert, playPaymentSuccess } from '../utils/soundEngine';
import PartnerLoginPage from './PartnerLoginPage';
import { AppRoute } from './PublicWebsite';

type OSTab =
  | 'overview'
  | 'orders'
  | 'kitchen'
  | 'tables'
  | 'menu'
  | 'payments'
  | 'requests'
  | 'staff'
  | 'analytics'
  | 'settings';

export default function RestaurantOSPage({
  initialTab = 'overview',
  onNavigate,
}: {
  initialTab?: string;
  onNavigate: (r: AppRoute) => void;
}) {
  const {
    auth,
    restaurants,
    categories,
    menuItems,
    tables,
    orders,
    serviceRequests,
    payments,
    staff,
    lastEvent,
    logoutRestaurant,
    updateRestaurant,
    updateOrderStatus,
    acknowledgeServiceRequest,
    verifyPayment,
    rejectPayment,
    createCategory,
    deleteCategory,
    upsertMenuItem,
    toggleMenuItemAvailability,
    deleteMenuItem,
    createTable,
    updateTable,
    deleteTable,
    inviteStaff,
    removeStaff,
    getTableOutstandingBalance,
  } = usePlatform();

  const [tab, setTab] = useState<OSTab>((initialTab as OSTab) || 'overview');
  const [orderFilter, setOrderFilter] = useState<string>('all');
  const [orderSearch, setOrderSearch] = useState('');

  // Form states
  const [newTableNum, setNewTableNum] = useState('');
  const [newTableLabel, setNewTableLabel] = useState('');
  const [newTableSeats, setNewTableSeats] = useState('4');
  const [tableErr, setTableErr] = useState('');

  const [newCatName, setNewCatName] = useState('');
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [itemForm, setItemForm] = useState({
    name: '',
    categoryId: '',
    pricePkr: '',
    prepMinutes: '10',
    emoji: '🍽️',
    imageUrl: '',
    description: '',
    variationNames: '',
    addonNames: '',
  });

  const [staffForm, setStaffForm] = useState({
    fullName: '',
    email: '',
    role: 'cashier' as StaffRole,
  });

  const restaurant = restaurants.find((r) => r.id === auth.restaurantId);

  // Real-time sound alert listener scoped ONLY to this tenant
  useEffect(() => {
    if (!restaurant || !lastEvent || !restaurant.soundNotifications) return;
    if (lastEvent.restaurantId !== restaurant.id) return;
    if (lastEvent.kind === 'new_order') playOrderAlert();
    else if (lastEvent.kind === 'service_request') playBellChime();
    else if (lastEvent.kind === 'payment_submitted') playPaymentSuccess();
  }, [lastEvent, restaurant]);

  if (!auth.restaurantId || !restaurant) {
    return <PartnerLoginPage onNavigate={onNavigate} />;
  }

  // Tenant-isolated slices
  const myCategories = categories.filter((c) => c.restaurantId === restaurant.id);
  const myMenu = menuItems.filter((m) => m.restaurantId === restaurant.id);
  const myTables = tables
    .filter((t) => t.restaurantId === restaurant.id)
    .sort((a, b) => a.tableNumber - b.tableNumber);
  const myOrders = orders.filter((o) => o.restaurantId === restaurant.id);
  const myRequests = serviceRequests.filter((s) => s.restaurantId === restaurant.id);
  const myPayments = payments.filter((p) => p.restaurantId === restaurant.id);
  const myStaff = staff.filter((s) => s.restaurantId === restaurant.id);

  // Guided Setup Progress
  const setupChecklist = [
    { label: 'Restaurant Info & Address', done: Boolean(restaurant.name && restaurant.address) },
    { label: 'Brand Theme Selected', done: Boolean(restaurant.themeId) },
    { label: 'At least 1 Menu Category', done: myCategories.length > 0 },
    { label: 'At least 1 Menu Product', done: myMenu.length > 0 },
    { label: 'At least 1 Active Table', done: myTables.some((t) => t.isActive) },
    { label: 'Guest Wi-Fi Configured', done: Boolean(restaurant.wifiSsid) },
    { label: 'Payment Account Configured', done: Boolean(restaurant.paymentAccount) },
  ];
  const completedSteps = setupChecklist.filter((s) => s.done).length;
  const setupPercent = Math.round((completedSteps / setupChecklist.length) * 100);

  // Overview KPIs
  const todaySales = myOrders
    .filter((o) => o.status !== 'rejected')
    .reduce((s, o) => s + o.totalPkr, 0);
  const pendingOrdersCount = myOrders.filter((o) =>
    ['pending', 'accepted', 'cooking'].includes(o.status)
  ).length;
  const completedOrdersCount = myOrders.filter((o) => o.status === 'served').length;
  const pendingPaymentsCount = myPayments.filter((p) => p.status === 'pending').length;
  const openRequestsCount = myRequests.filter((r) => r.status === 'open').length;

  const filteredOrders = myOrders.filter((o) => {
    if (orderFilter !== 'all' && o.status !== orderFilter) return false;
    if (orderSearch.trim()) {
      const q = orderSearch.trim().toLowerCase();
      return (
        o.orderNumber.toLowerCase().includes(q) ||
        String(o.tableNumber).includes(q)
      );
    }
    return true;
  });

  const kitchenOrders = myOrders.filter((o) =>
    ['accepted', 'cooking', 'ready'].includes(o.status)
  );

  // Analytics calculations
  const productCounts = useMemo(() => {
    const map: Record<string, { name: string; qty: number; revenue: number }> = {};
    myOrders
      .filter((o) => o.status !== 'rejected')
      .forEach((o) => {
        o.items.forEach((it) => {
          if (!map[it.name]) map[it.name] = { name: it.name, qty: 0, revenue: 0 };
          map[it.name].qty += it.quantity;
          map[it.name].revenue += it.lineTotalPkr;
        });
      });
    return Object.values(map).sort((a, b) => b.qty - a.qty);
  }, [myOrders]);

  const baseUrl =
    typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : '';

  const navItems: { id: OSTab; label: string; icon: React.ComponentType<{ className?: string }>; badge?: number }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'orders', label: 'Orders', icon: ShoppingBag, badge: pendingOrdersCount },
    { id: 'kitchen', label: 'Kitchen KDS', icon: ChefHat, badge: kitchenOrders.length },
    { id: 'tables', label: 'Tables & QR', icon: QrCode },
    { id: 'menu', label: 'Menu', icon: UtensilsCrossed },
    { id: 'payments', label: 'Payments', icon: CreditCard, badge: pendingPaymentsCount },
    { id: 'requests', label: 'Service Bells', icon: BellRing, badge: openRequestsCount },
    { id: 'staff', label: 'Staff', icon: Users },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-[#07090f] text-slate-100 flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="w-full lg:w-64 shrink-0 border-b lg:border-b-0 lg:border-r border-slate-800 bg-slate-900/75 p-4 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between gap-2 pb-4 border-b border-slate-800">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/15 text-xl">
                {restaurant.logoEmoji}
              </div>
              <div className="min-w-0">
                <div className="truncate text-sm font-extrabold text-white">{restaurant.name}</div>
                <div className="text-[10px] uppercase font-bold text-amber-400">
                  {restaurant.subscriptionStatus}
                </div>
              </div>
            </div>
          </div>

          <nav className="mt-4 flex lg:flex-col gap-1 overflow-x-auto pb-2 lg:pb-0">
            {navItems.map((n) => (
              <button
                key={n.id}
                onClick={() => setTab(n.id)}
                className={`flex items-center justify-between gap-2 shrink-0 rounded-xl px-3 py-2.5 text-xs font-bold transition ${
                  tab === n.id
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                <span className="flex items-center gap-2">
                  <n.icon className="h-4 w-4" />
                  {n.label}
                </span>
                {n.badge ? (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold ${
                      tab === n.id ? 'bg-slate-950 text-amber-400' : 'bg-rose-500 text-white'
                    }`}
                  >
                    {n.badge}
                  </span>
                ) : null}
              </button>
            ))}
          </nav>
        </div>

        <div className="hidden lg:flex flex-col gap-2 pt-4 border-t border-slate-800">
          <TactileButton
            onClick={() =>
              updateRestaurant(restaurant.id, {
                soundNotifications: !restaurant.soundNotifications,
              })
            }
            className="flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800 py-2 text-xs font-bold text-slate-200"
          >
            {restaurant.soundNotifications ? <Volume2 className="h-3.5 w-3.5 text-emerald-400" /> : <VolumeX className="h-3.5 w-3.5 text-slate-400" />}
            {restaurant.soundNotifications ? 'Sound Alerts On' : 'Muted'}
          </TactileButton>

          <TactileButton
            onClick={() => {
              logoutRestaurant();
              onNavigate({ name: 'home' });
            }}
            className="flex items-center justify-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 py-2 text-xs font-bold text-rose-300"
          >
            <LogOut className="h-3.5 w-3.5" />
            Logout
          </TactileButton>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-4 sm:p-6 lg:p-8 overflow-y-auto">
        {restaurant.subscriptionStatus !== 'active' && (
          <div className="mb-6 flex items-center gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
            <span>
              <strong>Account Status: {restaurant.subscriptionStatus.toUpperCase()}</strong> — Customer
              QR ordering is locked until TablePulse Master Admin approves/reactivates your subscription.
            </span>
          </div>
        )}

        {/* Guided Setup Progress */}
        {setupPercent < 100 && tab === 'overview' && (
          <div className="mb-6 rounded-3xl border border-amber-500/30 bg-slate-900/80 p-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-white">Restaurant Setup Progress ({setupPercent}%)</h2>
                <p className="text-xs text-slate-400">Complete these steps to make your restaurant ready for guests.</p>
              </div>
            </div>
            <div className="mt-3 h-2 w-full rounded-full bg-slate-800 overflow-hidden">
              <div className="h-full bg-amber-500 transition-all" style={{ width: `${setupPercent}%` }} />
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {setupChecklist.map((s) => (
                <span
                  key={s.label}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                    s.done ? 'bg-emerald-500/15 text-emerald-300' : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  <CheckCircle2 className="h-3 w-3" />
                  {s.label}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* 1. OVERVIEW */}
        {tab === 'overview' && (
          <div className="space-y-6">
            <h1 className="text-2xl font-extrabold text-white">Restaurant Overview</h1>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                { label: "Total Sales", value: `PKR ${todaySales.toLocaleString()}`, sub: `${myOrders.length} total orders` },
                { label: 'Active / Pending Orders', value: pendingOrdersCount, sub: `${completedOrdersCount} served` },
                { label: 'Active Tables', value: myTables.filter((t) => t.isActive).length, sub: `${myTables.length} configured` },
                { label: 'Pending Verifications', value: pendingPaymentsCount + openRequestsCount, sub: `${pendingPaymentsCount} payments • ${openRequestsCount} bells` },
              ].map((kpi) => (
                <div key={kpi.label} className="rounded-3xl border border-slate-800 bg-slate-900/75 p-5">
                  <div className="text-xs font-semibold text-slate-400">{kpi.label}</div>
                  <div className="mt-2 text-2xl font-extrabold text-white">{kpi.value}</div>
                  <div className="mt-1 text-[11px] text-slate-500">{kpi.sub}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 2. ORDERS */}
        {tab === 'orders' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h1 className="text-2xl font-extrabold text-white">Live Orders</h1>
              <div className="flex flex-wrap gap-2">
                <div className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900 px-3 py-1.5">
                  <Search className="h-3.5 w-3.5 text-slate-400" />
                  <input
                    value={orderSearch}
                    onChange={(e) => setOrderSearch(e.target.value)}
                    placeholder="Order # or Table..."
                    className="bg-transparent text-xs text-white outline-none"
                  />
                </div>
                <select
                  value={orderFilter}
                  onChange={(e) => setOrderFilter(e.target.value)}
                  className="rounded-xl border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs text-white outline-none"
                >
                  <option value="all">All Statuses</option>
                  {['pending', 'accepted', 'cooking', 'ready', 'served', 'rejected'].map((s) => (
                    <option key={s} value={s}>{s.toUpperCase()}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-3">
              {filteredOrders.length === 0 ? (
                <div className="rounded-3xl border border-slate-800 bg-slate-900/60 p-8 text-center text-xs text-slate-500">
                  No orders match your filter.
                </div>
              ) : (
                filteredOrders.map((ord) => (
                  <div key={ord.id} className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span className="rounded-xl bg-amber-500 px-2.5 py-1 text-xs font-extrabold text-slate-950">
                          Table {ord.tableNumber}
                        </span>
                        <span className="text-sm font-bold text-white">{ord.orderNumber}</span>
                        <span className="text-xs font-bold text-emerald-400">
                          PKR {ord.totalPkr.toLocaleString()}
                        </span>
                        <span className="text-[11px] text-slate-400">
                          (Paid: PKR {ord.paidPkr.toLocaleString()})
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {(['accepted', 'cooking', 'ready', 'served', 'rejected'] as OrderStatus[]).map((st) => (
                          <button
                            key={st}
                            onClick={() => updateOrderStatus(ord.id, st)}
                            className={`rounded-lg px-2.5 py-1 text-[11px] font-bold capitalize ${
                              ord.status === st
                                ? st === 'rejected'
                                  ? 'bg-rose-500 text-white'
                                  : 'bg-white text-slate-950'
                                : 'bg-slate-800 text-slate-400 hover:text-white'
                            }`}
                          >
                            {st}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-2">
                      {ord.items.map((it) => (
                        <span key={it.id} className="rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-1 text-xs text-slate-300">
                          {it.quantity}× {it.name} {it.selectedVariation ? `(${it.selectedVariation})` : ''}
                        </span>
                      ))}
                    </div>
                    {ord.specialInstructions && (
                      <p className="mt-2 text-xs text-amber-300">Note: {ord.specialInstructions}</p>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* 3. KITCHEN DISPLAY SYSTEM (KDS) */}
        {tab === 'kitchen' && (
          <div className="space-y-4">
            <h1 className="text-2xl font-extrabold text-white">Kitchen Display System (KDS)</h1>
            {kitchenOrders.length === 0 ? (
              <div className="rounded-3xl border border-slate-800 bg-slate-900/60 p-8 text-center text-xs text-slate-500">
                Kitchen queue is clear. Accept incoming orders from the Orders tab to start cooking.
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {kitchenOrders.map((ord) => {
                  const minsAgo = Math.max(1, Math.round((Date.now() - new Date(ord.createdAt).getTime()) / 60000));
                  return (
                    <div key={ord.id} className="flex flex-col justify-between rounded-3xl border border-amber-500/30 bg-slate-900 p-5">
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="rounded-xl bg-amber-500 px-3 py-1 text-xs font-extrabold text-slate-950">
                            Table {ord.tableNumber} • {ord.orderNumber}
                          </span>
                          <span className="flex items-center gap-1 text-xs text-rose-300 font-bold">
                            <Clock className="h-3.5 w-3.5" /> {minsAgo}m
                          </span>
                        </div>
                        <ul className="mt-4 space-y-2">
                          {ord.items.map((it) => (
                            <li key={it.id} className="text-sm font-bold text-white">
                              {it.quantity}× {it.name}
                              {it.selectedVariation && (
                                <span className="block text-xs font-normal text-slate-400">
                                  Option: {it.selectedVariation}
                                </span>
                              )}
                            </li>
                          ))}
                        </ul>
                        {ord.specialInstructions && (
                          <div className="mt-3 rounded-xl bg-amber-500/15 p-2.5 text-xs text-amber-300">
                            Note: {ord.specialInstructions}
                          </div>
                        )}
                      </div>

                      <div className="mt-5 grid grid-cols-2 gap-2">
                        {ord.status === 'accepted' && (
                          <TactileButton
                            onClick={() => updateOrderStatus(ord.id, 'cooking')}
                            className="col-span-2 rounded-xl bg-amber-500 py-2.5 text-xs font-extrabold text-slate-950"
                          >
                            Start Cooking
                          </TactileButton>
                        )}
                        {ord.status === 'cooking' && (
                          <TactileButton
                            onClick={() => updateOrderStatus(ord.id, 'ready')}
                            className="col-span-2 rounded-xl bg-emerald-500 py-2.5 text-xs font-extrabold text-slate-950"
                          >
                            Mark Ready for Pickup
                          </TactileButton>
                        )}
                        {ord.status === 'ready' && (
                          <TactileButton
                            onClick={() => updateOrderStatus(ord.id, 'served')}
                            className="col-span-2 rounded-xl bg-white py-2.5 text-xs font-extrabold text-slate-950"
                          >
                            Mark Served
                          </TactileButton>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* 4. TABLES & QR */}
        {tab === 'tables' && (
          <div className="space-y-6">
            <h1 className="text-2xl font-extrabold text-white">Tables & QR Code Generator</h1>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setTableErr('');
                const res = await createTable(
                  restaurant.id,
                  Number(newTableNum),
                  newTableLabel,
                  Number(newTableSeats) || 4
                );
                if (!res.ok) setTableErr(res.error || 'Error');
                else {
                  setNewTableNum('');
                  setNewTableLabel('');
                }
              }}
              className="flex flex-wrap items-end gap-3 rounded-3xl border border-slate-800 bg-slate-900/80 p-4"
            >
              <div>
                <label className="text-[11px] text-slate-400">Table #</label>
                <input
                  required
                  type="number"
                  min={1}
                  value={newTableNum}
                  onChange={(e) => setNewTableNum(e.target.value)}
                  placeholder="6"
                  className="mt-1 block w-24 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-400">Label</label>
                <input
                  value={newTableLabel}
                  onChange={(e) => setNewTableLabel(e.target.value)}
                  placeholder="Table 06"
                  className="mt-1 block w-40 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-400">Seats</label>
                <input
                  type="number"
                  min={1}
                  value={newTableSeats}
                  onChange={(e) => setNewTableSeats(e.target.value)}
                  className="mt-1 block w-20 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                />
              </div>
              <TactileButton type="submit" className="rounded-xl bg-amber-500 px-4 py-2 text-xs font-extrabold text-slate-950">
                + Add Table
              </TactileButton>
              {tableErr && <span className="text-xs text-rose-400">{tableErr}</span>}
            </form>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {myTables.map((t) => {
                const url = `${baseUrl}?view=table&r=${restaurant.slug}&t=${t.tableNumber}`;
                return (
                  <div key={t.id} className="rounded-3xl border border-slate-800 bg-slate-900/80 p-4 text-center">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-white">{t.label} ({t.seats} seats)</span>
                      <button
                        onClick={() => deleteTable(t.id)}
                        className="text-slate-500 hover:text-rose-400"
                        title="Delete table"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="my-3 inline-block rounded-2xl bg-white p-2.5">
                      <QRCodeSVG value={url} size={120} />
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => updateTable(t.id, { isActive: !t.isActive })}
                        className={`flex-1 rounded-xl py-1.5 text-[11px] font-bold ${
                          t.isActive ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        {t.isActive ? 'Active' : 'Disabled'}
                      </button>
                      <button
                        onClick={() => window.open(url, '_blank')}
                        className="rounded-xl bg-white px-3 py-1.5 text-[11px] font-bold text-slate-950 flex items-center gap-1"
                      >
                        <ExternalLink className="h-3 w-3" /> Open
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* 5. MENU MANAGER */}
        {tab === 'menu' && (
          <div className="space-y-6">
            <h1 className="text-2xl font-extrabold text-white">Menu Categories & Products</h1>

            <div className="grid gap-6 lg:grid-cols-3">
              {/* Categories + Add Product */}
              <div className="space-y-4">
                <div className="rounded-3xl border border-slate-800 bg-slate-900/80 p-4 space-y-3">
                  <h3 className="text-sm font-bold text-white">Categories</h3>
                  <div className="flex gap-2">
                    <input
                      value={newCatName}
                      onChange={(e) => setNewCatName(e.target.value)}
                      placeholder="New category..."
                      className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                    />
                    <TactileButton
                      onClick={async () => {
                        if (!newCatName.trim()) return;
                        await createCategory(restaurant.id, newCatName);
                        setNewCatName('');
                      }}
                      className="rounded-xl bg-amber-500 px-3 py-2 text-xs font-bold text-slate-950"
                    >
                      <Plus className="h-4 w-4" />
                    </TactileButton>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {myCategories.map((c) => (
                      <span key={c.id} className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 px-2.5 py-1 text-xs">
                        {c.name}
                        <button onClick={() => deleteCategory(c.id)} className="text-slate-400 hover:text-rose-400">×</button>
                      </span>
                    ))}
                  </div>
                </div>

                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!itemForm.name.trim() || !itemForm.pricePkr) return;
                    const vars = itemForm.variationNames
                      .split(',')
                      .map((v) => v.trim())
                      .filter(Boolean)
                      .map((name, i) => ({ id: `v-${Date.now()}-${i}`, name, priceDeltaPkr: i * 250 }));
                    const adds = itemForm.addonNames
                      .split(',')
                      .map((a) => a.trim())
                      .filter(Boolean)
                      .map((name, i) => ({ id: `a-${Date.now()}-${i}`, name, pricePkr: 150 }));
                    await upsertMenuItem({
                      id: editingItemId || undefined,
                      restaurantId: restaurant.id,
                      categoryId: itemForm.categoryId || myCategories[0]?.id || '',
                      name: itemForm.name.trim(),
                      description: itemForm.description.trim() || 'Freshly prepared.',
                      pricePkr: Number(itemForm.pricePkr),
                      prepMinutes: Number(itemForm.prepMinutes) || 10,
                      imageUrl: itemForm.imageUrl,
                      emoji: itemForm.emoji || '🍽️',
                      badge: editingItemId ? '' : 'New',
                      variations: vars,
                      addons: adds,
                      isAvailable: true,
                    });
                    setEditingItemId(null);
                    setItemForm({ name: '', categoryId: '', pricePkr: '', prepMinutes: '10', emoji: '🍽️', imageUrl: '', description: '', variationNames: '', addonNames: '' });
                  }}
                  className="rounded-3xl border border-slate-800 bg-slate-900/80 p-4 space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-white">
                      {editingItemId ? 'Edit Menu Product' : 'Add Menu Product'}
                    </h3>
                    {editingItemId && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingItemId(null);
                          setItemForm({ name: '', categoryId: '', pricePkr: '', prepMinutes: '10', emoji: '🍽️', imageUrl: '', description: '', variationNames: '', addonNames: '' });
                        }}
                        className="text-[11px] text-slate-400 hover:text-white"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                  <input required value={itemForm.name} onChange={(e) => setItemForm({ ...itemForm, name: e.target.value })} placeholder="Product name" className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white" />
                  <select value={itemForm.categoryId} onChange={(e) => setItemForm({ ...itemForm, categoryId: e.target.value })} className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white">
                    <option value="">Select Category</option>
                    {myCategories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                  <div className="grid grid-cols-3 gap-2">
                    <input required type="number" value={itemForm.pricePkr} onChange={(e) => setItemForm({ ...itemForm, pricePkr: e.target.value })} placeholder="Price PKR" className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white" />
                    <input type="number" value={itemForm.prepMinutes} onChange={(e) => setItemForm({ ...itemForm, prepMinutes: e.target.value })} placeholder="Mins" className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white" />
                    <input value={itemForm.emoji} onChange={(e) => setItemForm({ ...itemForm, emoji: e.target.value })} placeholder="Emoji" className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-center text-xs text-white" />
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-400">Product Image (optional)</label>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const url = await uploadAssetFile('restaurant-assets', `${restaurant.id}/menu`, file);
                        setItemForm((prev) => ({ ...prev, imageUrl: url }));
                      }}
                      className="mt-1 w-full text-[11px] text-slate-400 file:mr-2 file:rounded-lg file:border-0 file:bg-slate-800 file:px-2.5 file:py-1 file:text-xs file:text-white"
                    />
                  </div>
                  <input value={itemForm.variationNames} onChange={(e) => setItemForm({ ...itemForm, variationNames: e.target.value })} placeholder="Variations (comma-separated, e.g. Small, Large)" className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white" />
                  <input value={itemForm.addonNames} onChange={(e) => setItemForm({ ...itemForm, addonNames: e.target.value })} placeholder="Add-ons (comma-separated, e.g. Cheese, Dip)" className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white" />
                  <TactileButton type="submit" className="w-full rounded-xl bg-amber-500 py-2.5 text-xs font-extrabold text-slate-950">
                    {editingItemId ? 'Update Product' : '+ Save Product'}
                  </TactileButton>
                </form>
              </div>

              <div className="lg:col-span-2 space-y-2.5">
                {myMenu.map((m) => (
                  <div key={m.id} className="flex items-center justify-between rounded-2xl border border-slate-800 bg-slate-900/75 p-4">
                    <div className="flex items-center gap-3">
                      {m.imageUrl ? (
                        <img src={m.imageUrl} alt={m.name} className="h-10 w-10 rounded-xl object-cover" />
                      ) : (
                        <span className="text-2xl">{m.emoji}</span>
                      )}
                      <div>
                        <div className="text-sm font-bold text-white">{m.name}</div>
                        <div className="text-xs text-slate-400">
                          PKR {m.pricePkr.toLocaleString()} • {m.prepMinutes}m
                          {m.variations.length > 0 && ` • ${m.variations.length} variations`}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => {
                          setEditingItemId(m.id);
                          setItemForm({
                            name: m.name,
                            categoryId: m.categoryId,
                            pricePkr: String(m.pricePkr),
                            prepMinutes: String(m.prepMinutes),
                            emoji: m.emoji,
                            imageUrl: m.imageUrl,
                            description: m.description,
                            variationNames: m.variations.map((v) => v.name).join(', '),
                            addonNames: m.addons.map((a) => a.name).join(', '),
                          });
                        }}
                        className="rounded-xl bg-slate-800 px-3 py-1.5 text-[11px] font-bold text-slate-200 hover:bg-slate-700"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => toggleMenuItemAvailability(m.id)}
                        className={`rounded-xl px-3 py-1.5 text-[11px] font-bold ${
                          m.isAvailable ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'
                        }`}
                      >
                        {m.isAvailable ? 'Available' : 'Sold Out'}
                      </button>
                      <button onClick={() => deleteMenuItem(m.id)} className="text-slate-500 hover:text-rose-400 p-1">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 6. PAYMENTS */}
        {tab === 'payments' && (
          <div className="space-y-6">
            <h1 className="text-2xl font-extrabold text-white">Payment Verification & Table Balances</h1>

            <div className="grid gap-3 sm:grid-cols-3">
              {myTables.map((t) => {
                const bal = getTableOutstandingBalance(restaurant.id, t.tableNumber);
                return (
                  <div key={t.id} className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 flex items-center justify-between">
                    <span className="text-xs font-bold text-white">{t.label}</span>
                    <span className={`text-xs font-extrabold ${bal > 0 ? 'text-amber-400' : 'text-emerald-400'}`}>
                      {bal > 0 ? `Due: PKR ${bal.toLocaleString()}` : 'Settled'}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="space-y-3">
              {myPayments.length === 0 ? (
                <div className="rounded-3xl border border-slate-800 bg-slate-900/60 p-6 text-center text-xs text-slate-500">
                  No customer payment submissions yet.
                </div>
              ) : (
                myPayments.map((p) => (
                  <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/80 p-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="rounded-lg bg-emerald-500/20 px-2.5 py-0.5 text-xs font-bold text-emerald-300">
                          Table {p.tableNumber}
                        </span>
                        <span className="text-sm font-extrabold text-white">PKR {p.amountPkr.toLocaleString()}</span>
                        <span className="text-xs text-slate-400">({p.splitMode})</span>
                      </div>
                      <div className="mt-1 text-xs text-slate-400">
                        Trx ID: <span className="text-white font-mono">{p.trxId || 'Not provided'}</span> • Status:{' '}
                        <span className="uppercase font-bold">{p.status}</span>
                        {p.screenshotUrl && (
                          <a
                            href={p.screenshotUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="ml-2 text-amber-400 underline"
                          >
                            View Screenshot
                          </a>
                        )}
                      </div>
                    </div>

                    {p.status === 'pending' && (
                      <div className="flex gap-2">
                        <TactileButton onClick={() => verifyPayment(p.id)} className="rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-extrabold text-slate-950">
                          Verify & Apply
                        </TactileButton>
                        <TactileButton onClick={() => rejectPayment(p.id, 'Invalid Trx ID')} className="rounded-xl bg-rose-500/20 px-3.5 py-2 text-xs font-bold text-rose-300">
                          Reject
                        </TactileButton>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* 7. SERVICE REQUESTS */}
        {tab === 'requests' && (
          <div className="space-y-4">
            <h1 className="text-2xl font-extrabold text-white">Service Requests (Waiter & Table Bells)</h1>
            {myRequests.length === 0 ? (
              <div className="rounded-3xl border border-slate-800 bg-slate-900/60 p-6 text-center text-xs text-slate-500">
                No service requests yet.
              </div>
            ) : (
              myRequests.map((r) => (
                <div key={r.id} className="flex items-center justify-between rounded-2xl border border-slate-800 bg-slate-900/80 p-4">
                  <div>
                    <div className="text-sm font-bold text-white">{r.message}</div>
                    <div className="text-xs text-slate-400 uppercase mt-0.5">{r.requestType} • {r.status}</div>
                  </div>
                  {r.status === 'open' && (
                    <TactileButton onClick={() => acknowledgeServiceRequest(r.id)} className="rounded-xl bg-white px-4 py-2 text-xs font-extrabold text-slate-950">
                      Acknowledge
                    </TactileButton>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {/* 8. STAFF */}
        {tab === 'staff' && (
          <div className="space-y-6">
            <h1 className="text-2xl font-extrabold text-white">Staff & Role Permissions</h1>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!staffForm.fullName.trim() || !staffForm.email.trim()) return;
                await inviteStaff(restaurant.id, staffForm.fullName, staffForm.email, staffForm.role, {
                  orders: true,
                  kitchen: staffForm.role === 'kitchen' || staffForm.role === 'manager',
                  payments: staffForm.role === 'cashier' || staffForm.role === 'manager',
                  menu: staffForm.role === 'manager',
                  tables: staffForm.role === 'manager',
                  analytics: staffForm.role === 'manager',
                  settings: false,
                });
                setStaffForm({ fullName: '', email: '', role: 'cashier' });
              }}
              className="flex flex-wrap gap-3 rounded-3xl border border-slate-800 bg-slate-900/80 p-4"
            >
              <input required value={staffForm.fullName} onChange={(e) => setStaffForm({ ...staffForm, fullName: e.target.value })} placeholder="Staff Name" className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white" />
              <input required type="email" value={staffForm.email} onChange={(e) => setStaffForm({ ...staffForm, email: e.target.value })} placeholder="Staff Email" className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white" />
              <select value={staffForm.role} onChange={(e) => setStaffForm({ ...staffForm, role: e.target.value as StaffRole })} className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white">
                <option value="manager">Manager</option>
                <option value="cashier">Cashier</option>
                <option value="kitchen">Kitchen Staff</option>
                <option value="waiter">Waiter</option>
              </select>
              <TactileButton type="submit" className="rounded-xl bg-amber-500 px-4 py-2 text-xs font-extrabold text-slate-950">
                + Invite Staff
              </TactileButton>
            </form>

            <div className="space-y-2.5">
              {myStaff.map((s) => (
                <div key={s.id} className="flex items-center justify-between rounded-2xl border border-slate-800 bg-slate-900/75 p-4">
                  <div>
                    <div className="text-sm font-bold text-white">{s.fullName} ({s.role.toUpperCase()})</div>
                    <div className="text-xs text-slate-400">{s.email} • {s.status}</div>
                  </div>
                  {s.role !== 'owner' && (
                    <button onClick={() => removeStaff(s.id)} className="text-rose-400 hover:underline text-xs font-bold">
                      Remove
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 9. ANALYTICS */}
        {tab === 'analytics' && (
          <div className="space-y-6">
            <h1 className="text-2xl font-extrabold text-white">Sales & Product Analytics</h1>
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-3xl border border-slate-800 bg-slate-900/80 p-5">
                <div className="text-xs text-slate-400">Gross Revenue</div>
                <div className="mt-2 text-2xl font-extrabold text-white">PKR {todaySales.toLocaleString()}</div>
              </div>
              <div className="rounded-3xl border border-slate-800 bg-slate-900/80 p-5">
                <div className="text-xs text-slate-400">Average Order Value</div>
                <div className="mt-2 text-2xl font-extrabold text-white">
                  PKR {myOrders.length ? Math.round(todaySales / myOrders.length).toLocaleString() : 0}
                </div>
              </div>
              <div className="rounded-3xl border border-slate-800 bg-slate-900/80 p-5">
                <div className="text-xs text-slate-400">Collected Payments</div>
                <div className="mt-2 text-2xl font-extrabold text-emerald-400">
                  PKR {myOrders.reduce((s, o) => s + o.paidPkr, 0).toLocaleString()}
                </div>
              </div>
            </div>

            <div className="rounded-3xl border border-slate-800 bg-slate-900/80 p-5">
              <h3 className="text-sm font-bold text-white mb-3">Popular Products</h3>
              {productCounts.length === 0 ? (
                <p className="text-xs text-slate-500">No sales data yet.</p>
              ) : (
                <div className="space-y-2">
                  {productCounts.map((p) => (
                    <div key={p.name} className="flex justify-between text-xs border-b border-slate-800 pb-2">
                      <span className="font-semibold text-white">{p.name}</span>
                      <span className="text-amber-400 font-bold">{p.qty} sold • PKR {p.revenue.toLocaleString()}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* 10. SETTINGS */}
        {tab === 'settings' && (
          <div className="space-y-6">
            <h1 className="text-2xl font-extrabold text-white">Restaurant Settings & Branding</h1>
            <div className="grid gap-6 md:grid-cols-2">
              <div className="rounded-3xl border border-slate-800 bg-slate-900/80 p-5 space-y-3">
                <h3 className="text-sm font-bold text-white">Brand & Profile</h3>
                <input value={restaurant.name} onChange={(e) => updateRestaurant(restaurant.id, { name: e.target.value })} placeholder="Restaurant Name" className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white" />
                <div>
                  <label className="text-[11px] text-slate-400">Upload Restaurant Logo</label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const url = await uploadAssetFile('restaurant-assets', `${restaurant.id}/logo`, file);
                      await updateRestaurant(restaurant.id, { logoUrl: url });
                    }}
                    className="mt-1 w-full text-[11px] text-slate-400 file:mr-2 file:rounded-lg file:border-0 file:bg-slate-800 file:px-2.5 file:py-1 file:text-xs file:text-white"
                  />
                </div>
                <input value={restaurant.tagline} onChange={(e) => updateRestaurant(restaurant.id, { tagline: e.target.value })} placeholder="Tagline" className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white" />
                <input value={restaurant.address} onChange={(e) => updateRestaurant(restaurant.id, { address: e.target.value })} placeholder="Address" className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white" />
                <div className="grid grid-cols-2 gap-2 pt-2">
                  {Object.values(THEME_PRESETS).map((t) => (
                    <button
                      key={t.id}
                      onClick={() => updateRestaurant(restaurant.id, { themeId: t.id, brandColor: t.hex })}
                      className={`flex items-center gap-2 rounded-xl border p-2.5 text-xs font-bold ${
                        restaurant.themeId === t.id ? 'border-amber-400 bg-amber-400/15 text-white' : 'border-slate-800 bg-slate-950 text-slate-400'
                      }`}
                    >
                      <span className="h-3.5 w-3.5 rounded-full" style={{ backgroundColor: t.hex }} />
                      {t.name}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-3xl border border-slate-800 bg-slate-900/80 p-5 space-y-3">
                <h3 className="text-sm font-bold text-white">Wi-Fi, Payments & Taxes</h3>
                <input value={restaurant.wifiSsid} onChange={(e) => updateRestaurant(restaurant.id, { wifiSsid: e.target.value })} placeholder="Wi-Fi SSID" className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white" />
                <input value={restaurant.wifiPassword} onChange={(e) => updateRestaurant(restaurant.id, { wifiPassword: e.target.value })} placeholder="Wi-Fi Password" className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white" />
                <input value={restaurant.paymentAccount} onChange={(e) => updateRestaurant(restaurant.id, { paymentAccount: e.target.value })} placeholder="Payment Account (Raast/JazzCash)" className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white" />
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[11px] text-slate-400">Tax %</label>
                    <input type="number" value={restaurant.taxRate} onChange={(e) => updateRestaurant(restaurant.id, { taxRate: Number(e.target.value) })} className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white" />
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-400">Service Charge %</label>
                    <input type="number" value={restaurant.serviceChargeRate} onChange={(e) => updateRestaurant(restaurant.id, { serviceChargeRate: Number(e.target.value) })} className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
