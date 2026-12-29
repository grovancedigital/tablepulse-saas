import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { QRCodeSVG } from 'qrcode.react';
import {
  BellRing,
  Wifi,
  Receipt,
  Sparkles,
  Plus,
  Minus,
  ShoppingBag,
  Clock,
  Check,
  Copy,
  Droplets,
  Utensils,
  X,
  Lock,
  ChefHat,
  Users,
  Search,
  AlertCircle,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { THEME_PRESETS } from '../data/themes';
import { uploadAssetFile } from '../services/supabaseService';
import { MenuAddon, MenuItem, OrderStatus } from '../types/tablepulse';
import { TactileButton, SonarRingButton, AnimatedCounter } from '../components/AnimatedPrimitives';
import { playBellChime, playOrderAlert, playPaymentSuccess } from '../utils/soundEngine';

const ORDER_STEPS: OrderStatus[] = ['pending', 'accepted', 'cooking', 'ready', 'served'];

interface CartEntry {
  key: string;
  menuItemId: string;
  name: string;
  unitPricePkr: number;
  quantity: number;
  selectedVariation: string;
  selectedAddons: MenuAddon[];
}

export default function CustomerTablePage({
  slug,
  tableNumber,
}: {
  slug: string;
  tableNumber: number;
}) {
  const {
    restaurants,
    categories,
    menuItems,
    tables,
    orders,
    payments,
    getTableOutstandingBalance,
    placeOrder,
    createServiceRequest,
    submitPayment,
  } = usePlatform();

  const restaurant = restaurants.find((r) => r.slug === slug);
  const tableRecord = restaurant
    ? tables.find((t) => t.restaurantId === restaurant.id && t.tableNumber === tableNumber)
    : undefined;

  const theme = THEME_PRESETS[restaurant?.themeId || 'ember'] || THEME_PRESETS.ember;

  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategoryId, setActiveCategoryId] = useState<string>('all');
  const [cart, setCart] = useState<CartEntry[]>([]);
  const [specialInstructions, setSpecialInstructions] = useState('');
  const [customizingItem, setCustomizingItem] = useState<MenuItem | null>(null);
  const [selectedVariation, setSelectedVariation] = useState<string>('');
  const [selectedAddons, setSelectedAddons] = useState<MenuAddon[]>([]);

  const [showCart, setShowCart] = useState(false);
  const [showWifi, setShowWifi] = useState(false);
  const [showQuickAsk, setShowQuickAsk] = useState(false);
  const [showBill, setShowBill] = useState(false);
  const [waiterRinging, setWaiterRinging] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const [copiedWifi, setCopiedWifi] = useState(false);

  const [splitMode, setSplitMode] = useState<'full' | 'equal' | 'custom'>('full');
  const [splitCount, setSplitCount] = useState(2);
  const [customPayAmount, setCustomPayAmount] = useState('');
  const [trxId, setTrxId] = useState('');
  const [screenshotUrl, setScreenshotUrl] = useState('');
  const [uploadingProof, setUploadingProof] = useState(false);
  const [payError, setPayError] = useState('');

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 3000);
  };

  const restCategories = useMemo(
    () =>
      restaurant
        ? categories
            .filter((c) => c.restaurantId === restaurant.id && c.isActive)
            .sort((a, b) => a.sortOrder - b.sortOrder)
        : [],
    [categories, restaurant]
  );

  const restMenu = useMemo(() => {
    if (!restaurant) return [];
    return menuItems.filter((m) => {
      if (m.restaurantId !== restaurant.id) return false;
      if (activeCategoryId !== 'all' && m.categoryId !== activeCategoryId) return false;
      if (
        searchQuery.trim() &&
        !m.name.toLowerCase().includes(searchQuery.trim().toLowerCase()) &&
        !m.description.toLowerCase().includes(searchQuery.trim().toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }, [menuItems, restaurant, activeCategoryId, searchQuery]);

  const tableOrders = useMemo(
    () =>
      restaurant
        ? orders.filter(
            (o) => o.restaurantId === restaurant.id && o.tableNumber === tableNumber
          )
        : [],
    [orders, restaurant, tableNumber]
  );

  const tablePayments = useMemo(
    () =>
      restaurant
        ? payments.filter(
            (p) => p.restaurantId === restaurant.id && p.tableNumber === tableNumber
          )
        : [],
    [payments, restaurant, tableNumber]
  );

  const outstandingBalance = restaurant
    ? getTableOutstandingBalance(restaurant.id, tableNumber)
    : 0;

  if (!restaurant || restaurant.subscriptionStatus !== 'active' || !tableRecord || !tableRecord.isActive) {
    return (
      <div className="min-h-screen bg-[#090b10] text-white flex items-center justify-center p-6">
        <motion.div
          initial={{ scale: 0.92, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="max-w-md w-full rounded-3xl border border-rose-500/30 bg-slate-900/90 p-8 text-center shadow-2xl"
        >
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-400">
            <Lock className="h-8 w-8" />
          </div>
          <h2 className="mt-5 text-xl font-bold">
            {restaurant ? `${restaurant.name} — Ordering Unavailable` : 'Table QR Not Found'}
          </h2>
          <p className="mt-2 text-sm text-slate-400">
            Digital table ordering is currently unavailable for this table. Please place your order
            directly with our staff at the counter.
          </p>
        </motion.div>
      </div>
    );
  }

  const cartCount = cart.reduce((s, c) => s + c.quantity, 0);
  const cartSubtotal = cart.reduce((s, c) => {
    const addonSum = c.selectedAddons.reduce((a, ad) => a + ad.pricePkr, 0);
    return s + (c.unitPricePkr + addonSum) * c.quantity;
  }, 0);
  const cartTax = Math.round((cartSubtotal * (restaurant.taxRate || 0)) / 100);
  const cartService = Math.round((cartSubtotal * (restaurant.serviceChargeRate || 0)) / 100);
  const cartGrandTotal = cartSubtotal + cartTax + cartService;

  const payableAmount = (() => {
    if (outstandingBalance <= 0) return 0;
    if (splitMode === 'equal') return Math.min(outstandingBalance, Math.ceil(outstandingBalance / Math.max(2, splitCount)));
    if (splitMode === 'custom') {
      const val = Number(customPayAmount);
      return val > 0 ? val : 0;
    }
    return outstandingBalance;
  })();

  const handleItemAddClick = (item: MenuItem) => {
    if (!item.isAvailable) return;
    if (item.variations.length > 0 || item.addons.length > 0) {
      setCustomizingItem(item);
      setSelectedVariation(item.variations[0]?.name || '');
      setSelectedAddons([]);
      return;
    }
    addToCart(item, '', []);
  };

  const addToCart = (item: MenuItem, variationName: string, addons: MenuAddon[]) => {
    const variation = item.variations.find((v) => v.name === variationName);
    const unitPricePkr = item.pricePkr + (variation?.priceDeltaPkr || 0);
    const key = `${item.id}::${variationName}::${addons.map((a) => a.id).sort().join(',')}`;

    setCart((prev) => {
      const existing = prev.find((c) => c.key === key);
      if (existing) {
        return prev.map((c) => (c.key === key ? { ...c, quantity: c.quantity + 1 } : c));
      }
      return [
        ...prev,
        {
          key,
          menuItemId: item.id,
          name: item.name,
          unitPricePkr,
          quantity: 1,
          selectedVariation: variationName,
          selectedAddons: addons,
        },
      ];
    });
    showToast(`Added ${item.name} to cart`);
  };

  const updateCartQty = (key: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) => (c.key === key ? { ...c, quantity: c.quantity + delta } : c))
        .filter((c) => c.quantity > 0)
    );
  };

  const handleConfirmOrder = async () => {
    if (cart.length === 0) return;
    const res = await placeOrder({
      restaurantId: restaurant.id,
      tableNumber,
      items: cart.map((c) => ({
        menuItemId: c.menuItemId,
        name: c.name,
        unitPricePkr: c.unitPricePkr,
        quantity: c.quantity,
        selectedVariation: c.selectedVariation,
        selectedAddons: c.selectedAddons,
      })),
      specialInstructions,
    });
    if (res.ok) {
      playOrderAlert();
      setCart([]);
      setSpecialInstructions('');
      setShowCart(false);
      showToast(`Order ${res.order?.orderNumber} sent to kitchen!`);
    }
  };

  const handleRingWaiter = async () => {
    playBellChime();
    setWaiterRinging(true);
    await createServiceRequest(
      restaurant.id,
      tableNumber,
      'waiter',
      `Table ${String(tableNumber).padStart(2, '0')} is calling a waiter`
    );
    showToast(`Waiter notified for Table ${tableNumber}!`);
    setTimeout(() => setWaiterRinging(false), 3000);
  };

  const handleQuickAsk = async (type: 'water' | 'tissues' | 'cutlery' | 'clean', label: string) => {
    playBellChime();
    await createServiceRequest(
      restaurant.id,
      tableNumber,
      type,
      `Table ${String(tableNumber).padStart(2, '0')} requested: ${label}`
    );
    setShowQuickAsk(false);
    showToast(`"${label}" request sent to counter!`);
  };

  const handleSubmitPayment = async () => {
    setPayError('');
    if (payableAmount <= 0) {
      setPayError('Enter a valid amount greater than 0.');
      return;
    }
    if (payableAmount > outstandingBalance) {
      setPayError(`Amount cannot exceed outstanding balance (PKR ${outstandingBalance.toLocaleString()}).`);
      return;
    }
    const res = await submitPayment({
      restaurantId: restaurant.id,
      tableNumber,
      amountPkr: payableAmount,
      splitMode,
      trxId,
      screenshotUrl,
    });
    if (!res.ok) {
      setPayError(res.error || 'Payment submission failed.');
      return;
    }
    playPaymentSuccess();
    setTrxId('');
    setScreenshotUrl('');
    setShowBill(false);
    showToast(`Payment of PKR ${payableAmount.toLocaleString()} submitted for verification!`);
  };

  const wifiQrPayload = `WIFI:T:WPA;S:${restaurant.wifiSsid};P:${restaurant.wifiPassword};;`;
  const paymentQrPayload = `PAY:${restaurant.raastId || restaurant.paymentAccount}|AMT:PKR${payableAmount}|TBL:${tableNumber}`;

  return (
    <div className={`min-h-screen pb-28 transition-colors ${theme.bgPage} ${theme.textPrimary}`}>
      <AnimatePresence>
        {toastMsg && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="fixed top-4 left-1/2 z-50 -translate-x-1/2 flex items-center gap-2 rounded-2xl bg-emerald-500 px-4 py-2.5 text-xs font-extrabold text-slate-950 shadow-xl"
          >
            <Check className="h-4 w-4" />
            {toastMsg}
          </motion.div>
        )}
      </AnimatePresence>

      <div className="mx-auto max-w-2xl px-4 pt-5">
        {/* Branded Header */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className={`rounded-3xl border p-5 ${theme.bgCard} ${theme.glowShadow}`}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3.5">
              <div className={`flex h-14 w-14 items-center justify-center rounded-2xl text-3xl ${theme.bgSurface}`}>
                {restaurant.logoEmoji}
              </div>
              <div>
                <h1 className={`text-2xl font-bold ${theme.fontStyle}`}>{restaurant.name}</h1>
                <p className={`text-xs ${theme.textSecondary}`}>{restaurant.tagline}</p>
              </div>
            </div>
            <div className={`rounded-2xl border px-3.5 py-2 text-center ${theme.accentSoft}`}>
              <div className="text-[10px] uppercase tracking-wider opacity-80">Table</div>
              <div className="text-xl font-extrabold leading-none">
                {String(tableNumber).padStart(2, '0')}
              </div>
            </div>
          </div>

          {/* 4 Quick Table Actions */}
          <div className="mt-5 grid grid-cols-4 gap-2">
            <SonarRingButton
              active={waiterRinging}
              ringClass="bg-rose-500/40"
              onClick={handleRingWaiter}
              className={`w-full flex flex-col items-center justify-center gap-1 rounded-2xl py-2.5 text-[11px] font-bold ${
                waiterRinging ? 'bg-rose-500 text-white' : theme.bgSurface
              }`}
            >
              <BellRing className="h-4 w-4 text-rose-400" />
              <span>{waiterRinging ? 'Ringing!' : 'Call Waiter'}</span>
            </SonarRingButton>

            <TactileButton
              onClick={() => setShowWifi(true)}
              className={`flex flex-col items-center justify-center gap-1 rounded-2xl py-2.5 text-[11px] font-bold ${theme.bgSurface}`}
            >
              <Wifi className="h-4 w-4 text-cyan-400" />
              <span>Wi-Fi</span>
            </TactileButton>

            <TactileButton
              onClick={() => setShowQuickAsk(true)}
              className={`flex flex-col items-center justify-center gap-1 rounded-2xl py-2.5 text-[11px] font-bold ${theme.bgSurface}`}
            >
              <Sparkles className="h-4 w-4 text-amber-400" />
              <span>Quick Ask</span>
            </TactileButton>

            <TactileButton
              onClick={() => {
                setPayError('');
                setShowBill(true);
              }}
              className={`relative flex flex-col items-center justify-center gap-1 rounded-2xl py-2.5 text-[11px] font-bold ${theme.bgSurface}`}
            >
              <Receipt className="h-4 w-4 text-emerald-400" />
              <span>Live Bill</span>
              {outstandingBalance > 0 && (
                <span className="absolute -top-1.5 -right-1 rounded-full bg-emerald-500 px-1.5 py-0.5 text-[9px] font-extrabold text-slate-950">
                  {outstandingBalance.toLocaleString()}
                </span>
              )}
            </TactileButton>
          </div>
        </motion.div>

        {/* Live Order Tracker */}
        {tableOrders.length > 0 && (
          <div className="mt-4 space-y-2.5">
            {tableOrders.slice(0, 3).map((ord) => {
              const stepIdx = ORDER_STEPS.indexOf(ord.status);
              return (
                <motion.div layout key={ord.id} className={`rounded-2xl border p-3.5 ${theme.bgCard}`}>
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2 font-bold">
                      <ChefHat className="h-4 w-4 text-amber-400" />
                      <span>
                        {ord.orderNumber} • PKR {ord.totalPkr.toLocaleString()}
                      </span>
                    </div>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                        ord.status === 'rejected'
                          ? 'bg-rose-500/20 text-rose-400'
                          : ord.paidPkr >= ord.totalPkr
                          ? 'bg-emerald-500/20 text-emerald-400'
                          : 'bg-amber-500/20 text-amber-300'
                      }`}
                    >
                      {ord.status === 'rejected'
                        ? 'Rejected'
                        : ord.paidPkr >= ord.totalPkr
                        ? 'Paid'
                        : ord.status}
                    </span>
                  </div>

                  {ord.status !== 'rejected' && (
                    <div className="mt-2.5 grid grid-cols-5 gap-1">
                      {ORDER_STEPS.map((st, idx) => (
                        <div key={st} className="space-y-1">
                          <div
                            className={`h-1.5 rounded-full transition-all ${
                              idx <= stepIdx
                                ? `bg-gradient-to-r ${theme.accentGradient}`
                                : 'bg-slate-500/20'
                            }`}
                          />
                          <div className={`text-[9px] capitalize text-center ${idx <= stepIdx ? 'font-bold' : 'opacity-45'}`}>
                            {st}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </motion.div>
              );
            })}
          </div>
        )}

        {/* Search & Categories */}
        <div className="mt-5 space-y-3">
          <div className={`flex items-center gap-2 rounded-2xl border px-3.5 py-2.5 ${theme.bgCard}`}>
            <Search className="h-4 w-4 opacity-50" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search dishes, drinks, desserts..."
              className="w-full bg-transparent text-xs outline-none"
            />
          </div>

          <div className="flex gap-2 overflow-x-auto pb-1">
            {[{ id: 'all', name: 'All' }, ...restCategories].map((cat) => {
              const active = activeCategoryId === cat.id;
              return (
                <button
                  key={cat.id}
                  onClick={() => setActiveCategoryId(cat.id)}
                  className={`relative shrink-0 rounded-full px-4 py-2 text-xs font-bold transition ${
                    active ? (theme.isLight ? 'text-white' : 'text-slate-950') : theme.textSecondary
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="custCatPill"
                      className={`absolute inset-0 rounded-full bg-gradient-to-r ${theme.accentGradient}`}
                    />
                  )}
                  <span className="relative z-10">{cat.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Menu Items */}
        <div className="mt-4 grid gap-3">
          {restMenu.map((item) => (
            <motion.div
              key={item.id}
              layout
              className={`flex items-center justify-between gap-3 rounded-3xl border p-4 ${theme.bgCard} ${
                !item.isAvailable ? 'opacity-55' : ''
              }`}
            >
              <div className="flex items-start gap-3.5">
                <div className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl text-3xl ${theme.bgSurface}`}>
                  {item.imageUrl ? (
                    <img src={item.imageUrl} alt={item.name} className="h-full w-full rounded-2xl object-cover" />
                  ) : (
                    item.emoji
                  )}
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h3 className="text-sm font-bold">{item.name}</h3>
                    {item.badge && (
                      <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${theme.accentSoft}`}>
                        {item.badge}
                      </span>
                    )}
                  </div>
                  <p className={`mt-1 text-xs line-clamp-2 ${theme.textSecondary}`}>{item.description}</p>
                  <div className="mt-2 flex items-center gap-3">
                    <span className="text-sm font-extrabold">PKR {item.pricePkr.toLocaleString()}</span>
                    <span className={`inline-flex items-center gap-1 text-[11px] ${theme.textSecondary}`}>
                      <Clock className="h-3 w-3" /> {item.prepMinutes}m
                    </span>
                  </div>
                </div>
              </div>

              <TactileButton
                disabled={!item.isAvailable}
                onClick={() => handleItemAddClick(item)}
                className={`shrink-0 rounded-2xl px-4 py-2.5 text-xs font-extrabold ${
                  item.isAvailable ? theme.accentSolid : 'bg-slate-700 text-slate-400'
                }`}
              >
                {item.isAvailable ? (item.variations.length || item.addons.length ? 'Customize' : '+ Add') : 'Sold Out'}
              </TactileButton>
            </motion.div>
          ))}
        </div>
      </div>

      {/* Floating Cart Bar */}
      <AnimatePresence>
        {cartCount > 0 && (
          <motion.div
            initial={{ y: 80, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 80, opacity: 0 }}
            className="fixed bottom-4 left-1/2 z-40 w-[calc(100%-2rem)] max-w-xl -translate-x-1/2"
          >
            <TactileButton
              onClick={() => setShowCart(true)}
              className={`flex w-full items-center justify-between rounded-2xl bg-gradient-to-r ${theme.accentGradient} px-5 py-3.5 text-slate-950 shadow-2xl`}
            >
              <div className="flex items-center gap-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-black/15 font-extrabold">
                  <AnimatedCounter value={cartCount} />
                </div>
                <div className="text-left">
                  <div className="text-xs font-extrabold uppercase">Review Order</div>
                  <div className="text-[11px] font-semibold opacity-80">Table {tableNumber}</div>
                </div>
              </div>
              <div className="flex items-center gap-2 text-sm font-extrabold">
                <span>PKR {cartGrandTotal.toLocaleString()}</span>
                <ShoppingBag className="h-4 w-4" />
              </div>
            </TactileButton>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Product Customization Modal */}
      <AnimatePresence>
        {customizingItem && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 p-0 sm:p-4 backdrop-blur-sm">
            <motion.div
              initial={{ y: 50, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 50, opacity: 0 }}
              className={`w-full max-w-md rounded-t-3xl sm:rounded-3xl border p-6 ${theme.bgCard}`}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold">{customizingItem.name}</h3>
                <button onClick={() => setCustomizingItem(null)}><X className="h-5 w-5" /></button>
              </div>

              {customizingItem.variations.length > 0 && (
                <div className="mt-4">
                  <div className="text-xs font-bold uppercase opacity-75">Choose Size / Option</div>
                  <div className="mt-2 space-y-2">
                    {customizingItem.variations.map((v) => (
                      <button
                        key={v.id}
                        onClick={() => setSelectedVariation(v.name)}
                        className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs font-bold ${
                          selectedVariation === v.name ? 'border-amber-400 bg-amber-400/15' : 'border-slate-500/20'
                        }`}
                      >
                        <span>{v.name}</span>
                        <span>+ PKR {v.priceDeltaPkr}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {customizingItem.addons.length > 0 && (
                <div className="mt-4">
                  <div className="text-xs font-bold uppercase opacity-75">Add-ons</div>
                  <div className="mt-2 space-y-2">
                    {customizingItem.addons.map((ad) => {
                      const checked = selectedAddons.some((a) => a.id === ad.id);
                      return (
                        <button
                          key={ad.id}
                          onClick={() =>
                            setSelectedAddons((prev) =>
                              checked ? prev.filter((a) => a.id !== ad.id) : [...prev, ad]
                            )
                          }
                          className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs font-bold ${
                            checked ? 'border-emerald-400 bg-emerald-400/15' : 'border-slate-500/20'
                          }`}
                        >
                          <span>{ad.name}</span>
                          <span>+ PKR {ad.pricePkr}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <TactileButton
                onClick={() => {
                  addToCart(customizingItem, selectedVariation, selectedAddons);
                  setCustomizingItem(null);
                }}
                className={`mt-5 w-full rounded-2xl bg-gradient-to-r ${theme.accentGradient} py-3 text-sm font-extrabold text-slate-950`}
              >
                Add to Cart
              </TactileButton>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Cart Drawer */}
      <AnimatePresence>
        {showCart && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 p-0 sm:p-4 backdrop-blur-sm">
            <motion.div
              initial={{ y: 50, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 50, opacity: 0 }}
              className={`w-full max-w-lg rounded-t-3xl sm:rounded-3xl border p-6 ${theme.bgCard}`}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold">Table {tableNumber} Order</h3>
                <button onClick={() => setShowCart(false)}><X className="h-5 w-5" /></button>
              </div>

              <div className="mt-4 max-h-56 space-y-2.5 overflow-y-auto">
                {cart.map((c) => {
                  const addonSum = c.selectedAddons.reduce((a, ad) => a + ad.pricePkr, 0);
                  const lineTotal = (c.unitPricePkr + addonSum) * c.quantity;
                  return (
                    <div key={c.key} className={`flex items-center justify-between rounded-2xl p-3 ${theme.bgSurface}`}>
                      <div>
                        <div className="text-xs font-bold">{c.name}</div>
                        {(c.selectedVariation || c.selectedAddons.length > 0) && (
                          <div className={`text-[10px] ${theme.textSecondary}`}>
                            {[c.selectedVariation, ...c.selectedAddons.map((a) => a.name)].filter(Boolean).join(' • ')}
                          </div>
                        )}
                        <div className="text-xs font-extrabold mt-0.5">PKR {lineTotal.toLocaleString()}</div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button onClick={() => updateCartQty(c.key, -1)} className="rounded-lg bg-black/20 p-1.5"><Minus className="h-3 w-3" /></button>
                        <span className="text-xs font-bold">{c.quantity}</span>
                        <button onClick={() => updateCartQty(c.key, 1)} className="rounded-lg bg-black/20 p-1.5"><Plus className="h-3 w-3" /></button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <input
                value={specialInstructions}
                onChange={(e) => setSpecialInstructions(e.target.value)}
                placeholder="Special instructions (e.g. less spicy, no onions)..."
                className={`mt-4 w-full rounded-xl border border-slate-500/30 px-3.5 py-2.5 text-xs outline-none ${theme.bgSurface}`}
              />

              <div className={`mt-4 space-y-1 rounded-2xl p-3 text-xs ${theme.bgSurface}`}>
                <div className="flex justify-between"><span>Subtotal</span><span>PKR {cartSubtotal.toLocaleString()}</span></div>
                {cartTax > 0 && <div className="flex justify-between"><span>Tax ({restaurant.taxRate}%)</span><span>PKR {cartTax.toLocaleString()}</span></div>}
                {cartService > 0 && <div className="flex justify-between"><span>Service ({restaurant.serviceChargeRate}%)</span><span>PKR {cartService.toLocaleString()}</span></div>}
                <div className="flex justify-between font-extrabold text-sm pt-1 border-t border-slate-500/20">
                  <span>Total</span><span>PKR {cartGrandTotal.toLocaleString()}</span>
                </div>
              </div>

              <TactileButton
                onClick={handleConfirmOrder}
                className={`mt-4 w-full rounded-2xl bg-gradient-to-r ${theme.accentGradient} py-3.5 text-sm font-extrabold text-slate-950`}
              >
                Confirm & Send Order • PKR {cartGrandTotal.toLocaleString()}
              </TactileButton>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Wi-Fi Modal */}
      {showWifi && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className={`w-full max-w-sm rounded-3xl border p-6 text-center ${theme.bgCard}`}>
            <div className="flex justify-end"><button onClick={() => setShowWifi(false)}><X className="h-5 w-5" /></button></div>
            <Wifi className="mx-auto h-8 w-8 text-cyan-400" />
            <h3 className="mt-2 text-lg font-bold">Guest Wi-Fi</h3>
            <p className={`text-xs ${theme.textSecondary}`}>Scan QR with camera or copy password below</p>
            <div className="mx-auto mt-4 inline-block rounded-2xl bg-white p-3">
              <QRCodeSVG value={wifiQrPayload} size={140} />
            </div>
            <div className={`mt-4 rounded-2xl p-3 text-left text-xs ${theme.bgSurface}`}>
              <div className="flex justify-between"><span>Network:</span><span className="font-bold">{restaurant.wifiSsid || 'Not configured'}</span></div>
              <div className="mt-1 flex justify-between"><span>Password:</span><span className="font-bold">{restaurant.wifiPassword || '—'}</span></div>
            </div>
            <TactileButton
              onClick={() => {
                navigator.clipboard?.writeText(restaurant.wifiPassword);
                setCopiedWifi(true);
                setTimeout(() => setCopiedWifi(false), 2000);
              }}
              className={`mt-4 flex w-full items-center justify-center gap-2 rounded-2xl py-3 text-xs font-extrabold ${theme.accentSolid}`}
            >
              {copiedWifi ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {copiedWifi ? 'Copied!' : 'Copy Password'}
            </TactileButton>
          </div>
        </div>
      )}

      {/* Quick Ask Modal */}
      {showQuickAsk && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className={`w-full max-w-sm rounded-3xl border p-6 ${theme.bgCard}`}>
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">Quick Table Request</h3>
              <button onClick={() => setShowQuickAsk(false)}><X className="h-5 w-5" /></button>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2.5">
              {[
                { type: 'water' as const, label: 'Drinking Water', icon: Droplets },
                { type: 'tissues' as const, label: 'Tissues', icon: Sparkles },
                { type: 'cutlery' as const, label: 'Extra Cutlery', icon: Utensils },
                { type: 'clean' as const, label: 'Clean Table', icon: BellRing },
              ].map((q) => (
                <TactileButton
                  key={q.type}
                  onClick={() => handleQuickAsk(q.type, q.label)}
                  className={`flex flex-col items-center gap-2 rounded-2xl p-4 text-xs font-bold ${theme.bgSurface}`}
                >
                  <q.icon className="h-5 w-5 text-amber-400" />
                  {q.label}
                </TactileButton>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Live Bill & Payment Submission Modal */}
      {showBill && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 p-0 sm:p-4 backdrop-blur-sm">
          <div className={`w-full max-w-md max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl border p-6 ${theme.bgCard}`}>
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold">Table {tableNumber} Live Bill</h3>
                <p className={`text-xs ${theme.textSecondary}`}>Outstanding balance & QR payment</p>
              </div>
              <button onClick={() => setShowBill(false)}><X className="h-5 w-5" /></button>
            </div>

            {outstandingBalance <= 0 ? (
              <div className={`mt-6 rounded-2xl p-6 text-center text-sm ${theme.bgSurface}`}>
                No outstanding balance for Table {tableNumber}.
              </div>
            ) : (
              <>
                <div className={`mt-4 rounded-2xl p-3.5 ${theme.bgSurface}`}>
                  <div className="flex justify-between text-xs">
                    <span>Outstanding Balance:</span>
                    <span className="text-sm font-extrabold text-emerald-400">
                      PKR {outstandingBalance.toLocaleString()}
                    </span>
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-3 gap-2">
                  {[
                    { id: 'full' as const, label: 'Full Bill' },
                    { id: 'equal' as const, label: 'Split Equal' },
                    { id: 'custom' as const, label: 'Custom PKR' },
                  ].map((m) => (
                    <TactileButton
                      key={m.id}
                      onClick={() => setSplitMode(m.id)}
                      className={`rounded-xl py-2 text-xs font-bold ${
                        splitMode === m.id ? theme.accentSolid : theme.bgSurface
                      }`}
                    >
                      {m.label}
                    </TactileButton>
                  ))}
                </div>

                {splitMode === 'equal' && (
                  <div className="mt-3 flex items-center justify-between rounded-xl border border-slate-500/20 px-3 py-2 text-xs">
                    <span className="flex items-center gap-1.5 font-semibold">
                      <Users className="h-4 w-4 text-amber-400" /> Split between:
                    </span>
                    <div className="flex gap-1.5">
                      {[2, 3, 4, 5].map((n) => (
                        <button
                          key={n}
                          onClick={() => setSplitCount(n)}
                          className={`h-7 w-7 rounded-lg font-bold ${
                            splitCount === n ? theme.accentSolid : theme.bgSurface
                          }`}
                        >
                          {n}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {splitMode === 'custom' && (
                  <input
                    type="number"
                    max={outstandingBalance}
                    min={1}
                    value={customPayAmount}
                    onChange={(e) => setCustomPayAmount(e.target.value)}
                    placeholder={`Max PKR ${outstandingBalance.toLocaleString()}`}
                    className={`mt-3 w-full rounded-xl border border-slate-500/30 px-3 py-2 text-xs outline-none ${theme.bgSurface}`}
                  />
                )}

                <div className="mt-4 flex flex-col items-center rounded-2xl bg-white p-4 text-slate-900">
                  <div className="text-[11px] font-bold uppercase text-slate-500">
                    {restaurant.paymentMethodLabel} • Exact Amount
                  </div>
                  <div className="mt-1 text-2xl font-extrabold text-emerald-600">
                    PKR {payableAmount.toLocaleString()}
                  </div>
                  <div className="my-2">
                    <QRCodeSVG value={paymentQrPayload} size={130} />
                  </div>
                  <div className="text-xs font-semibold text-slate-700">
                    {restaurant.paymentAccount}
                  </div>
                </div>

                {payError && (
                  <div className="mt-3 flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    {payError}
                  </div>
                )}

                <input
                  value={trxId}
                  onChange={(e) => setTrxId(e.target.value)}
                  placeholder="Transaction Reference / Trx ID"
                  className={`mt-3 w-full rounded-xl border border-slate-500/30 px-3 py-2 text-xs outline-none ${theme.bgSurface}`}
                />

                <div className="mt-2.5">
                  <label className={`block text-[11px] font-semibold mb-1 ${theme.textSecondary}`}>
                    Payment Screenshot (optional)
                  </label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      setUploadingProof(true);
                      try {
                        const url = await uploadAssetFile('payment-proofs', restaurant.id, file);
                        setScreenshotUrl(url);
                      } catch {
                        setPayError('Failed to upload screenshot.');
                      } finally {
                        setUploadingProof(false);
                      }
                    }}
                    className="w-full text-[11px] file:mr-2 file:rounded-lg file:border-0 file:bg-amber-500 file:px-2.5 file:py-1 file:text-[11px] file:font-bold file:text-slate-950"
                  />
                  {uploadingProof && <div className="mt-1 text-[10px] text-amber-400">Uploading screenshot...</div>}
                  {screenshotUrl && <div className="mt-1 text-[10px] text-emerald-400">Screenshot attached</div>}
                </div>

                <TactileButton
                  disabled={uploadingProof}
                  onClick={handleSubmitPayment}
                  className="mt-3 w-full rounded-2xl bg-emerald-500 py-3.5 text-sm font-extrabold text-slate-950"
                >
                  Submit Payment for Verification
                </TactileButton>
              </>
            )}

            {tablePayments.length > 0 && (
              <div className="mt-4 space-y-1.5">
                <div className="text-[11px] font-bold uppercase opacity-70">Recent Submissions</div>
                {tablePayments.slice(0, 3).map((p) => (
                  <div key={p.id} className={`flex justify-between rounded-xl px-3 py-2 text-xs ${theme.bgSurface}`}>
                    <span>PKR {p.amountPkr.toLocaleString()} {p.trxId ? `(${p.trxId})` : ''}</span>
                    <span className="font-bold uppercase">{p.status}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
