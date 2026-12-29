import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  SubscriptionPlan,
  Restaurant,
  MenuCategory,
  MenuItem,
  RestaurantTable,
  Order,
  OrderStatus,
  ServiceRequest,
  ServiceRequestType,
  PaymentSubmission,
  StaffMember,
  StaffRole,
  StaffPermissions,
  AdminAuditLog,
  SubscriptionPaymentRecord,
  PlatformSettings,
  MenuAddon,
  SubscriptionStatus,
} from '../types/tablepulse';
import {
  DEFAULT_PLANS,
  DEFAULT_PLATFORM_SETTINGS,
  SEED_RESTAURANTS,
  SEED_CATEGORIES,
  SEED_MENU_ITEMS,
  SEED_TABLES,
  SEED_STAFF,
  SEED_ORDERS,
  SEED_SERVICE_REQUESTS,
  SEED_PAYMENTS,
  SEED_AUDIT_LOGS,
  SEED_SUBSCRIPTION_PAYMENTS,
} from '../data/seedRestaurants';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import {
  fetchAllPlatformData,
  uploadAssetFile,
  dbInsertOrder,
  dbUpdateOrderStatus,
  dbInsertServiceRequest,
  dbAcknowledgeServiceRequest,
  dbInsertPaymentSubmission,
  dbUpdatePaymentStatus,
  dbUpdateRestaurant,
  dbCreateCategory,
  dbDeleteCategory,
  dbUpsertMenuItem,
  dbDeleteMenuItem,
  dbCreateTable,
  dbUpdateTable,
  dbDeleteTable,
  dbInsertStaff,
  dbRemoveStaff,
  dbInsertAuditLog,
  dbUpdatePlan,
  dbUpdatePlatformSettings,
} from '../services/supabaseService';

function newUuid(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

const STORAGE_KEY = 'tablepulse_os_state_v3';
const SESSION_KEY = 'tablepulse_os_session_v3';
const CHANNEL_NAME = 'tablepulse_os_sync_v3';

interface LocalCredentialsMap {
  [email: string]: { password: string; restaurantId: string };
}

interface PlatformState {
  plans: SubscriptionPlan[];
  restaurants: Restaurant[];
  categories: MenuCategory[];
  menuItems: MenuItem[];
  tables: RestaurantTable[];
  staff: StaffMember[];
  orders: Order[];
  serviceRequests: ServiceRequest[];
  payments: PaymentSubmission[];
  auditLogs: AdminAuditLog[];
  subscriptionPayments: SubscriptionPaymentRecord[];
  platformSettings: PlatformSettings;
  localCreds: LocalCredentialsMap;
}

interface AuthSession {
  restaurantId: string | null;
  userEmail: string | null;
  staffRole: StaffRole | null;
  isMasterAdmin: boolean;
}

export interface LiveEventMeta {
  kind: 'new_order' | 'service_request' | 'payment_submitted' | 'order_updated';
  restaurantId: string;
  tableNumber: number;
  receivedAt: number;
}

export interface RegisterRestaurantInput {
  ownerName: string;
  ownerEmail: string;
  password: string;
  phone: string;
  address: string;
  name: string;
  tagline: string;
  logoEmoji: string;
  themeId: string;
  planId: string;
  wifiSsid: string;
  wifiPassword: string;
  paymentMethodLabel: string;
  paymentAccount: string;
}

export interface PlaceOrderInput {
  restaurantId: string;
  tableNumber: number;
  items: {
    menuItemId: string;
    name: string;
    unitPricePkr: number;
    quantity: number;
    selectedVariation: string;
    selectedAddons: MenuAddon[];
  }[];
  specialInstructions: string;
  priority?: 'normal' | 'rush';
}

const DEFAULT_LOCAL_CREDS: LocalCredentialsMap = {
  'owner@pizzahouse.pk': { password: 'password123', restaurantId: 'rest-pizza-house' },
  'owner@burgerstation.pk': { password: 'password123', restaurantId: 'rest-burger-station' },
  'owner@royalbiryani.pk': { password: 'password123', restaurantId: 'rest-royal-biryani' },
};

const initialPlatformState: PlatformState = {
  plans: DEFAULT_PLANS,
  restaurants: SEED_RESTAURANTS,
  categories: SEED_CATEGORIES,
  menuItems: SEED_MENU_ITEMS,
  tables: SEED_TABLES,
  staff: SEED_STAFF,
  orders: SEED_ORDERS,
  serviceRequests: SEED_SERVICE_REQUESTS,
  payments: SEED_PAYMENTS,
  auditLogs: SEED_AUDIT_LOGS,
  subscriptionPayments: SEED_SUBSCRIPTION_PAYMENTS,
  platformSettings: DEFAULT_PLATFORM_SETTINGS,
  localCreds: DEFAULT_LOCAL_CREDS,
};

function loadState(): PlatformState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return initialPlatformState;
    const parsed = JSON.parse(raw) as Partial<PlatformState>;
    return {
      ...initialPlatformState,
      ...parsed,
      localCreds: { ...DEFAULT_LOCAL_CREDS, ...(parsed.localCreds || {}) },
    };
  } catch {
    return initialPlatformState;
  }
}

function loadSession(): AuthSession {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return { restaurantId: null, userEmail: null, staffRole: null, isMasterAdmin: false };
    return JSON.parse(raw) as AuthSession;
  } catch {
    return { restaurantId: null, userEmail: null, staffRole: null, isMasterAdmin: false };
  }
}

interface PlatformContextValue extends PlatformState {
  auth: AuthSession;
  isCloudConnected: boolean;
  lastEvent: LiveEventMeta | null;
  // Auth
  registerRestaurant: (input: RegisterRestaurantInput) => Promise<{ ok: boolean; error?: string; restaurant?: Restaurant }>;
  loginRestaurant: (email: string, password: string) => Promise<{ ok: boolean; error?: string; restaurantId?: string }>;
  logoutRestaurant: () => Promise<void>;
  loginMasterAdmin: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  logoutMasterAdmin: () => Promise<void>;
  // Customer actions
  getTableOutstandingBalance: (restaurantId: string, tableNumber: number) => number;
  placeOrder: (input: PlaceOrderInput) => Promise<{ ok: boolean; order?: Order; error?: string }>;
  createServiceRequest: (restaurantId: string, tableNumber: number, requestType: ServiceRequestType, message: string) => Promise<void>;
  submitPayment: (input: {
    restaurantId: string;
    tableNumber: number;
    amountPkr: number;
    splitMode: 'full' | 'equal' | 'custom';
    trxId: string;
    screenshotUrl?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  // Restaurant OS actions
  updateRestaurant: (restaurantId: string, patch: Partial<Restaurant>) => Promise<void>;
  updateOrderStatus: (orderId: string, status: OrderStatus) => Promise<void>;
  acknowledgeServiceRequest: (requestId: string) => Promise<void>;
  verifyPayment: (paymentId: string) => Promise<void>;
  rejectPayment: (paymentId: string, reason: string) => Promise<void>;
  createCategory: (restaurantId: string, name: string) => Promise<void>;
  deleteCategory: (categoryId: string) => Promise<void>;
  upsertMenuItem: (item: Omit<MenuItem, 'id'> & { id?: string }) => Promise<void>;
  toggleMenuItemAvailability: (itemId: string) => Promise<void>;
  deleteMenuItem: (itemId: string) => Promise<void>;
  createTable: (restaurantId: string, tableNumber: number, label: string, seats: number) => Promise<{ ok: boolean; error?: string }>;
  updateTable: (tableId: string, patch: Partial<RestaurantTable>) => Promise<void>;
  deleteTable: (tableId: string) => Promise<void>;
  inviteStaff: (restaurantId: string, fullName: string, email: string, role: StaffRole, permissions: StaffPermissions) => Promise<void>;
  removeStaff: (staffId: string) => Promise<void>;
  // Master Admin actions
  adminUpdateRestaurantStatus: (restaurantId: string, status: SubscriptionStatus, reason?: string) => Promise<void>;
  adminChangeRestaurantPlan: (restaurantId: string, planId: string) => Promise<void>;
  adminUpdatePlan: (planId: string, patch: Partial<SubscriptionPlan>) => Promise<void>;
  adminUpdatePlatformSettings: (patch: Partial<PlatformSettings>) => Promise<void>;
  resetLocalSandbox: () => void;
}

const PlatformContext = createContext<PlatformContextValue | null>(null);

export function PlatformProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<PlatformState>(loadState);
  const [auth, setAuth] = useState<AuthSession>(loadSession);
  const [lastEvent, setLastEvent] = useState<LiveEventMeta | null>(null);

  const saveSession = useCallback((next: AuthSession) => {
    setAuth(next);
    try {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }, []);

  const commitState = useCallback(
    (updater: (prev: PlatformState) => PlatformState, eventMeta?: Omit<LiveEventMeta, 'receivedAt'>) => {
      setState((prev) => {
        const next = updater(prev);
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
          if (typeof BroadcastChannel !== 'undefined') {
            const ch = new BroadcastChannel(CHANNEL_NAME);
            ch.postMessage({ type: 'SYNC', payload: next, eventMeta });
            ch.close();
          }
        } catch {
          // ignore
        }
        return next;
      });
      if (eventMeta) {
        setLastEvent({ ...eventMeta, receivedAt: Date.now() });
      }
    },
    []
  );

  // Cross-tab BroadcastChannel sync
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const ch = new BroadcastChannel(CHANNEL_NAME);
    ch.onmessage = (e) => {
      if (e.data?.type === 'SYNC' && e.data.payload) {
        setState(e.data.payload);
        if (e.data.eventMeta) {
          setLastEvent({ ...e.data.eventMeta, receivedAt: Date.now() });
        }
      }
    };
    return () => ch.close();
  }, []);

  // Supabase initial hydration & Realtime sync when configured
  const hydrateCloud = useCallback(async () => {
    if (!supabase) return;
    const cloud = await fetchAllPlatformData();
    if (!cloud) return;
    setState((prev) => ({
      ...prev,
      plans: cloud.plans.length ? cloud.plans : prev.plans,
      restaurants: cloud.restaurants,
      categories: cloud.categories,
      menuItems: cloud.menuItems,
      tables: cloud.tables,
      staff: cloud.staff,
      orders: cloud.orders,
      serviceRequests: cloud.serviceRequests,
      payments: cloud.payments,
      auditLogs: cloud.auditLogs,
      subscriptionPayments: cloud.subscriptionPayments,
      platformSettings: cloud.platformSettings || prev.platformSettings,
    }));
  }, []);

  useEffect(() => {
    if (!supabase) return;
    hydrateCloud();
    const channel = supabase
      .channel('tablepulse-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, (payload) => {
        const rec = payload.new as { restaurant_id?: string; table_number?: number };
        hydrateCloud();
        if (rec?.restaurant_id) {
          setLastEvent({
            kind: payload.eventType === 'INSERT' ? 'new_order' : 'order_updated',
            restaurantId: rec.restaurant_id,
            tableNumber: rec.table_number || 1,
            receivedAt: Date.now(),
          });
        }
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'service_requests' }, (payload) => {
        const rec = payload.new as { restaurant_id?: string; table_number?: number };
        hydrateCloud();
        if (rec?.restaurant_id && payload.eventType === 'INSERT') {
          setLastEvent({
            kind: 'service_request',
            restaurantId: rec.restaurant_id,
            tableNumber: rec.table_number || 1,
            receivedAt: Date.now(),
          });
        }
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'payment_submissions' }, (payload) => {
        const rec = payload.new as { restaurant_id?: string; table_number?: number };
        hydrateCloud();
        if (rec?.restaurant_id && payload.eventType === 'INSERT') {
          setLastEvent({
            kind: 'payment_submitted',
            restaurantId: rec.restaurant_id,
            tableNumber: rec.table_number || 1,
            receivedAt: Date.now(),
          });
        }
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'restaurants' }, () => {
        hydrateCloud();
      })
      .subscribe();

    return () => {
      supabase?.removeChannel(channel);
    };
  }, [hydrateCloud]);

  const registerRestaurant = useCallback(
    async (input: RegisterRestaurantInput) => {
      const cleanEmail = input.ownerEmail.trim().toLowerCase();
      const slug =
        input.name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/(^-|-$)/g, '') || `rest-${Date.now()}`;

      if (state.restaurants.some((r) => r.slug === slug)) {
        return { ok: false, error: 'A restaurant with a similar name already exists.' };
      }
      if (state.localCreds[cleanEmail]) {
        return { ok: false, error: 'An account with this email is already registered.' };
      }

      const plan = state.plans.find((p) => p.id === input.planId) || state.plans[1];
      const newId = newUuid();
      const newRest: Restaurant = {
        id: newId,
        slug,
        name: input.name.trim(),
        ownerId: newUuid(),
        ownerName: input.ownerName.trim(),
        ownerEmail: cleanEmail,
        phone: input.phone.trim(),
        address: input.address.trim(),
        tagline: input.tagline.trim() || 'Freshly Crafted Dining & Table Service',
        logoUrl: '',
        logoEmoji: input.logoEmoji || '🍽️',
        themeId: input.themeId || 'ember',
        brandColor: '#f59e0b',
        planId: plan.id,
        monthlyFeePkr: plan.pricePkr,
        subscriptionStatus: 'pending', // Must NEVER auto-activate
        nextBillingDate: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
        wifiSsid: input.wifiSsid.trim(),
        wifiPassword: input.wifiPassword.trim(),
        paymentMethodLabel: input.paymentMethodLabel || 'Raast / JazzCash',
        paymentAccount: input.paymentAccount.trim(),
        raastId: '',
        taxRate: 0,
        serviceChargeRate: 0,
        soundNotifications: true,
        createdAt: new Date().toISOString(),
      };

      if (supabase) {
        const { data: authData, error: signUpErr } = await supabase.auth.signUp({
          email: cleanEmail,
          password: input.password,
        });
        if (signUpErr) return { ok: false, error: signUpErr.message };
        if (authData.user) {
          newRest.ownerId = authData.user.id;
          await supabase.from('restaurants').insert({
            id: newRest.id,
            slug: newRest.slug,
            name: newRest.name,
            owner_id: authData.user.id,
            owner_name: newRest.ownerName,
            owner_email: cleanEmail,
            phone: newRest.phone,
            address: newRest.address,
            tagline: newRest.tagline,
            logo_emoji: newRest.logoEmoji,
            theme_id: newRest.themeId,
            plan_id: plan.id,
            subscription_status: 'pending',
            wifi_ssid: newRest.wifiSsid,
            wifi_password: newRest.wifiPassword,
            payment_method_label: newRest.paymentMethodLabel,
            payment_account: newRest.paymentAccount,
          });
        }
      }

      const ownerStaff: StaffMember = {
        id: newUuid(),
        restaurantId: newRest.id,
        email: cleanEmail,
        fullName: newRest.ownerName,
        role: 'owner',
        permissions: { orders: true, kitchen: true, payments: true, menu: true, tables: true, analytics: true, settings: true },
        status: 'active',
        createdAt: new Date().toISOString(),
      };

      commitState((prev) => ({
        ...prev,
        restaurants: [newRest, ...prev.restaurants],
        staff: [ownerStaff, ...prev.staff],
        localCreds: {
          ...prev.localCreds,
          [cleanEmail]: { password: input.password, restaurantId: newRest.id },
        },
      }));

      saveSession({
        ...auth,
        restaurantId: newRest.id,
        userEmail: cleanEmail,
        staffRole: 'owner',
      });

      return { ok: true, restaurant: newRest };
    },
    [state.restaurants, state.localCreds, state.plans, commitState, saveSession, auth]
  );

  const loginRestaurant = useCallback(
    async (email: string, password: string) => {
      const cleanEmail = email.trim().toLowerCase();
      if (supabase) {
        const { data, error } = await supabase.auth.signInWithPassword({ email: cleanEmail, password });
        if (error) return { ok: false, error: error.message };
        const userId = data.user?.id;
        const { data: restRow } = await supabase
          .from('restaurants')
          .select('id')
          .eq('owner_id', userId)
          .maybeSingle();
        if (restRow?.id) {
          saveSession({ ...auth, restaurantId: restRow.id, userEmail: cleanEmail, staffRole: 'owner' });
          return { ok: true, restaurantId: restRow.id };
        }
      }

      const cred = state.localCreds[cleanEmail];
      if (!cred || cred.password !== password) {
        return { ok: false, error: 'Invalid restaurant email or password.' };
      }
      saveSession({
        ...auth,
        restaurantId: cred.restaurantId,
        userEmail: cleanEmail,
        staffRole: 'owner',
      });
      return { ok: true, restaurantId: cred.restaurantId };
    },
    [state.localCreds, auth, saveSession]
  );

  const logoutRestaurant = useCallback(async () => {
    if (supabase) await supabase.auth.signOut();
    saveSession({ ...auth, restaurantId: null, userEmail: null, staffRole: null });
  }, [auth, saveSession]);

  const loginMasterAdmin = useCallback(
    async (email: string, password: string) => {
      const cleanEmail = email.trim().toLowerCase();
      if (supabase) {
        const { error } = await supabase.auth.signInWithPassword({ email: cleanEmail, password });
        if (error) return { ok: false, error: error.message };
        const { data: isAdmin } = await supabase.rpc('is_platform_admin');
        if (!isAdmin) {
          await supabase.auth.signOut();
          return { ok: false, error: 'Access denied: Not a registered Platform Master Admin.' };
        }
        saveSession({ ...auth, isMasterAdmin: true, userEmail: cleanEmail });
        return { ok: true };
      }
      // Local sandbox mode (no .env configured): requires explicit sandbox pass from env or non-empty email + sandbox confirmation
      const envLocalPass = (import.meta.env.VITE_LOCAL_SANDBOX_ADMIN_PASS as string) || 'TablePulseAdmin!';
      if (cleanEmail === 'admin@tablepulse.pk' && password === envLocalPass) {
        saveSession({ ...auth, isMasterAdmin: true, userEmail: cleanEmail });
        return { ok: true };
      }
      return { ok: false, error: 'Invalid Master Admin credentials.' };
    },
    [auth, saveSession]
  );

  const logoutMasterAdmin = useCallback(async () => {
    if (supabase) await supabase.auth.signOut();
    saveSession({ ...auth, isMasterAdmin: false });
  }, [auth, saveSession]);

  const getTableOutstandingBalance = useCallback(
    (restaurantId: string, tableNumber: number) => {
      return state.orders
        .filter(
          (o) =>
            o.restaurantId === restaurantId &&
            o.tableNumber === tableNumber &&
            o.status !== 'rejected'
        )
        .reduce((sum, o) => sum + Math.max(o.totalPkr - o.paidPkr, 0), 0);
    },
    [state.orders]
  );

  const placeOrder = useCallback(
    async (input: PlaceOrderInput) => {
      const rest = state.restaurants.find((r) => r.id === input.restaurantId);
      if (!rest || rest.subscriptionStatus !== 'active') {
        return { ok: false, error: 'Restaurant ordering is currently unavailable.' };
      }
      const subtotalPkr = input.items.reduce((sum, it) => {
        const addonSum = it.selectedAddons.reduce((a, ad) => a + ad.pricePkr, 0);
        return sum + (it.unitPricePkr + addonSum) * it.quantity;
      }, 0);
      const taxPkr = Math.round((subtotalPkr * (rest.taxRate || 0)) / 100);
      const serviceChargePkr = Math.round((subtotalPkr * (rest.serviceChargeRate || 0)) / 100);
      const totalPkr = subtotalPkr + taxPkr + serviceChargePkr;
      const orderId = newUuid();
      const orderNumber = `ORD-${Math.floor(1000 + Math.random() * 9000)}`;

      const newOrder: Order = {
        id: orderId,
        orderNumber,
        restaurantId: input.restaurantId,
        tableNumber: input.tableNumber,
        status: 'pending',
        subtotalPkr,
        taxPkr,
        serviceChargePkr,
        totalPkr,
        paidPkr: 0,
        specialInstructions: input.specialInstructions.trim(),
        priority: input.priority || 'normal',
        items: input.items.map((it) => {
          const addonSum = it.selectedAddons.reduce((a, ad) => a + ad.pricePkr, 0);
          return {
            id: newUuid(),
            orderId,
            menuItemId: it.menuItemId,
            name: it.name,
            unitPricePkr: it.unitPricePkr,
            quantity: it.quantity,
            selectedVariation: it.selectedVariation,
            selectedAddons: it.selectedAddons,
            lineTotalPkr: (it.unitPricePkr + addonSum) * it.quantity,
          };
        }),
        createdAt: new Date().toISOString(),
      };

      if (supabase) {
        try {
          await dbInsertOrder(newOrder);
        } catch (err) {
          return { ok: false, error: (err as Error).message };
        }
      }

      commitState(
        (prev) => ({ ...prev, orders: [newOrder, ...prev.orders] }),
        { kind: 'new_order', restaurantId: input.restaurantId, tableNumber: input.tableNumber }
      );
      return { ok: true, order: newOrder };
    },
    [state.restaurants, commitState]
  );

  const createServiceRequest = useCallback(
    async (restaurantId: string, tableNumber: number, requestType: ServiceRequestType, message: string) => {
      const req: ServiceRequest = {
        id: newUuid(),
        restaurantId,
        tableNumber,
        requestType,
        message,
        status: 'open',
        createdAt: new Date().toISOString(),
      };
      if (supabase) await dbInsertServiceRequest(req);
      commitState(
        (prev) => ({ ...prev, serviceRequests: [req, ...prev.serviceRequests] }),
        { kind: 'service_request', restaurantId, tableNumber }
      );
    },
    [commitState]
  );

  const submitPayment = useCallback(
    async (input: {
      restaurantId: string;
      tableNumber: number;
      amountPkr: number;
      splitMode: 'full' | 'equal' | 'custom';
      trxId: string;
      screenshotUrl?: string;
    }) => {
      const outstanding = getTableOutstandingBalance(input.restaurantId, input.tableNumber);
      if (outstanding <= 0) {
        return { ok: false, error: 'No outstanding balance for this table.' };
      }
      if (input.amountPkr <= 0 || input.amountPkr > outstanding) {
        return {
          ok: false,
          error: `Amount cannot exceed outstanding balance of PKR ${outstanding.toLocaleString()}.`,
        };
      }
      const sub: PaymentSubmission = {
        id: newUuid(),
        restaurantId: input.restaurantId,
        tableNumber: input.tableNumber,
        amountPkr: input.amountPkr,
        splitMode: input.splitMode,
        trxId: input.trxId.trim(),
        screenshotUrl: input.screenshotUrl || '',
        status: 'pending',
        rejectionReason: '',
        createdAt: new Date().toISOString(),
      };
      if (supabase) {
        try {
          await dbInsertPaymentSubmission(sub);
        } catch (err) {
          return { ok: false, error: (err as Error).message };
        }
      }
      commitState(
        (prev) => ({ ...prev, payments: [sub, ...prev.payments] }),
        { kind: 'payment_submitted', restaurantId: input.restaurantId, tableNumber: input.tableNumber }
      );
      return { ok: true };
    },
    [getTableOutstandingBalance, commitState]
  );

  const updateRestaurant = useCallback(
    async (restaurantId: string, patch: Partial<Restaurant>) => {
      if (supabase) await dbUpdateRestaurant(restaurantId, patch);
      commitState((prev) => ({
        ...prev,
        restaurants: prev.restaurants.map((r) => (r.id === restaurantId ? { ...r, ...patch } : r)),
      }));
    },
    [commitState]
  );

  const updateOrderStatus = useCallback(
    async (orderId: string, status: OrderStatus) => {
      if (supabase) await dbUpdateOrderStatus(orderId, status);
      const now = new Date().toISOString();
      commitState((prev) => ({
        ...prev,
        orders: prev.orders.map((o) => {
          if (o.id !== orderId) return o;
          return {
            ...o,
            status,
            acceptedAt: status === 'accepted' ? now : o.acceptedAt,
            cookingStartedAt: status === 'cooking' ? now : o.cookingStartedAt,
            readyAt: status === 'ready' ? now : o.readyAt,
            servedAt: status === 'served' ? now : o.servedAt,
          };
        }),
      }));
    },
    [commitState]
  );

  const acknowledgeServiceRequest = useCallback(
    async (requestId: string) => {
      if (supabase) await dbAcknowledgeServiceRequest(requestId);
      commitState((prev) => ({
        ...prev,
        serviceRequests: prev.serviceRequests.map((s) =>
          s.id === requestId
            ? { ...s, status: 'acknowledged', acknowledgedAt: new Date().toISOString() }
            : s
        ),
      }));
    },
    [commitState]
  );

  const verifyPayment = useCallback(
    async (paymentId: string) => {
      if (supabase) await dbUpdatePaymentStatus(paymentId, 'verified');
      commitState((prev) => {
        const pay = prev.payments.find((p) => p.id === paymentId);
        if (!pay || pay.status === 'verified') return prev;
        let remaining = pay.amountPkr;
        const updatedOrders = prev.orders.map((o) => {
          if (
            o.restaurantId === pay.restaurantId &&
            o.tableNumber === pay.tableNumber &&
            o.status !== 'rejected' &&
            o.paidPkr < o.totalPkr &&
            remaining > 0
          ) {
            const apply = Math.min(remaining, o.totalPkr - o.paidPkr);
            remaining -= apply;
            return { ...o, paidPkr: o.paidPkr + apply };
          }
          return o;
        });
        return {
          ...prev,
          orders: updatedOrders,
          payments: prev.payments.map((p) =>
            p.id === paymentId
              ? { ...p, status: 'verified', verifiedAt: new Date().toISOString() }
              : p
          ),
        };
      });
    },
    [commitState]
  );

  const rejectPayment = useCallback(
    async (paymentId: string, reason: string) => {
      if (supabase) await dbUpdatePaymentStatus(paymentId, 'rejected', reason || 'Transaction not found');
      commitState((prev) => ({
        ...prev,
        payments: prev.payments.map((p) =>
          p.id === paymentId
            ? { ...p, status: 'rejected', rejectionReason: reason || 'Transaction not found' }
            : p
        ),
      }));
    },
    [commitState]
  );

  const createCategory = useCallback(
    async (restaurantId: string, name: string) => {
      const cat: MenuCategory = {
        id: newUuid(),
        restaurantId,
        name: name.trim(),
        sortOrder: state.categories.filter((c) => c.restaurantId === restaurantId).length + 1,
        isActive: true,
      };
      if (supabase) await dbCreateCategory(cat);
      commitState((prev) => ({ ...prev, categories: [...prev.categories, cat] }));
    },
    [state.categories, commitState]
  );

  const deleteCategory = useCallback(
    async (categoryId: string) => {
      if (supabase) await dbDeleteCategory(categoryId);
      commitState((prev) => ({
        ...prev,
        categories: prev.categories.filter((c) => c.id !== categoryId),
      }));
    },
    [commitState]
  );

  const upsertMenuItem = useCallback(
    async (item: Omit<MenuItem, 'id'> & { id?: string }) => {
      const targetId = item.id || newUuid();
      const fullItem: MenuItem = { ...item, id: targetId } as MenuItem;
      if (supabase) await dbUpsertMenuItem(fullItem);
      commitState((prev) => {
        if (item.id && prev.menuItems.some((m) => m.id === item.id)) {
          return {
            ...prev,
            menuItems: prev.menuItems.map((m) => (m.id === item.id ? fullItem : m)),
          };
        }
        return { ...prev, menuItems: [fullItem, ...prev.menuItems] };
      });
    },
    [commitState]
  );

  const toggleMenuItemAvailability = useCallback(
    async (itemId: string) => {
      const current = state.menuItems.find((m) => m.id === itemId);
      if (supabase && current) {
        await dbUpsertMenuItem({ ...current, isAvailable: !current.isAvailable });
      }
      commitState((prev) => ({
        ...prev,
        menuItems: prev.menuItems.map((m) =>
          m.id === itemId ? { ...m, isAvailable: !m.isAvailable } : m
        ),
      }));
    },
    [state.menuItems, commitState]
  );

  const deleteMenuItem = useCallback(
    async (itemId: string) => {
      if (supabase) await dbDeleteMenuItem(itemId);
      commitState((prev) => ({
        ...prev,
        menuItems: prev.menuItems.filter((m) => m.id !== itemId),
      }));
    },
    [commitState]
  );

  const createTable = useCallback(
    async (restaurantId: string, tableNumber: number, label: string, seats: number) => {
      const exists = state.tables.some(
        (t) => t.restaurantId === restaurantId && t.tableNumber === tableNumber
      );
      if (exists) {
        return { ok: false, error: `Table #${tableNumber} already exists.` };
      }
      const tbl: RestaurantTable = {
        id: newUuid(),
        restaurantId,
        tableNumber,
        label: label.trim() || `Table ${String(tableNumber).padStart(2, '0')}`,
        seats,
        isActive: true,
        qrToken: Math.random().toString(36).slice(2, 10),
      };
      if (supabase) {
        try {
          await dbCreateTable(tbl);
        } catch (err) {
          return { ok: false, error: (err as Error).message };
        }
      }
      commitState((prev) => ({ ...prev, tables: [...prev.tables, tbl] }));
      return { ok: true };
    },
    [state.tables, commitState]
  );

  const updateTable = useCallback(
    async (tableId: string, patch: Partial<RestaurantTable>) => {
      if (supabase) await dbUpdateTable(tableId, patch);
      commitState((prev) => ({
        ...prev,
        tables: prev.tables.map((t) => (t.id === tableId ? { ...t, ...patch } : t)),
      }));
    },
    [commitState]
  );

  const deleteTable = useCallback(
    async (tableId: string) => {
      if (supabase) await dbDeleteTable(tableId);
      commitState((prev) => ({
        ...prev,
        tables: prev.tables.filter((t) => t.id !== tableId),
      }));
    },
    [commitState]
  );

  const inviteStaff = useCallback(
    async (
      restaurantId: string,
      fullName: string,
      email: string,
      role: StaffRole,
      permissions: StaffPermissions
    ) => {
      const member: StaffMember = {
        id: newUuid(),
        restaurantId,
        fullName: fullName.trim(),
        email: email.trim().toLowerCase(),
        role,
        permissions,
        status: 'invited',
        createdAt: new Date().toISOString(),
      };
      if (supabase) await dbInsertStaff(member);
      commitState((prev) => ({ ...prev, staff: [member, ...prev.staff] }));
    },
    [commitState]
  );

  const removeStaff = useCallback(
    async (staffId: string) => {
      if (supabase) await dbRemoveStaff(staffId);
      commitState((prev) => ({
        ...prev,
        staff: prev.staff.filter((s) => s.id !== staffId),
      }));
    },
    [commitState]
  );

  const adminUpdateRestaurantStatus = useCallback(
    async (restaurantId: string, status: SubscriptionStatus, reason = '') => {
      if (supabase) {
        await dbUpdateRestaurant(restaurantId, { subscriptionStatus: status });
        await dbInsertAuditLog(`STATUS_${status.toUpperCase()}`, restaurantId, { reason });
      }
      commitState((prev) => {
        const rest = prev.restaurants.find((r) => r.id === restaurantId);
        const log: AdminAuditLog = {
          id: newUuid(),
          adminEmail: auth.userEmail || 'master-admin',
          action: `STATUS_${status.toUpperCase()}`,
          targetRestaurantId: restaurantId,
          targetRestaurantName: rest?.name || restaurantId,
          details: reason || `Subscription status changed to ${status}`,
          createdAt: new Date().toISOString(),
        };
        return {
          ...prev,
          restaurants: prev.restaurants.map((r) =>
            r.id === restaurantId ? { ...r, subscriptionStatus: status } : r
          ),
          auditLogs: [log, ...prev.auditLogs],
        };
      });
    },
    [auth.userEmail, commitState]
  );

  const adminChangeRestaurantPlan = useCallback(
    async (restaurantId: string, planId: string) => {
      if (supabase) {
        await dbUpdateRestaurant(restaurantId, { planId });
        await dbInsertAuditLog('PLAN_CHANGED', restaurantId, { planId });
      }
      commitState((prev) => {
        const plan = prev.plans.find((p) => p.id === planId);
        const rest = prev.restaurants.find((r) => r.id === restaurantId);
        if (!plan) return prev;
        const log: AdminAuditLog = {
          id: newUuid(),
          adminEmail: auth.userEmail || 'master-admin',
          action: 'PLAN_CHANGED',
          targetRestaurantId: restaurantId,
          targetRestaurantName: rest?.name || restaurantId,
          details: `Plan changed to ${plan.name} (PKR ${plan.pricePkr.toLocaleString()}/mo)`,
          createdAt: new Date().toISOString(),
        };
        return {
          ...prev,
          restaurants: prev.restaurants.map((r) =>
            r.id === restaurantId
              ? { ...r, planId: plan.id, monthlyFeePkr: plan.pricePkr }
              : r
          ),
          auditLogs: [log, ...prev.auditLogs],
        };
      });
    },
    [auth.userEmail, commitState]
  );

  const adminUpdatePlan = useCallback(
    async (planId: string, patch: Partial<SubscriptionPlan>) => {
      if (supabase) {
        await dbUpdatePlan(planId, patch);
        await dbInsertAuditLog('PLAN_UPDATED', undefined, { planId, ...patch });
      }
      commitState((prev) => ({
        ...prev,
        plans: prev.plans.map((p) => (p.id === planId ? { ...p, ...patch } : p)),
        auditLogs: [
          {
            id: newUuid(),
            adminEmail: auth.userEmail || 'master-admin',
            action: 'PLAN_UPDATED',
            details: `Updated plan ${planId}`,
            createdAt: new Date().toISOString(),
          },
          ...prev.auditLogs,
        ],
      }));
    },
    [auth.userEmail, commitState]
  );

  const adminUpdatePlatformSettings = useCallback(
    async (patch: Partial<PlatformSettings>) => {
      if (supabase) {
        await dbUpdatePlatformSettings(patch);
        await dbInsertAuditLog('PLATFORM_SETTINGS_UPDATED', undefined, patch as Record<string, unknown>);
      }
      commitState((prev) => ({
        ...prev,
        platformSettings: { ...prev.platformSettings, ...patch },
        auditLogs: [
          {
            id: newUuid(),
            adminEmail: auth.userEmail || 'master-admin',
            action: 'PLATFORM_SETTINGS_UPDATED',
            details: 'Updated global platform settings',
            createdAt: new Date().toISOString(),
          },
          ...prev.auditLogs,
        ],
      }));
    },
    [auth.userEmail, commitState]
  );

  const resetLocalSandbox = useCallback(() => {
    commitState(() => initialPlatformState);
  }, [commitState]);

  return (
    <PlatformContext.Provider
      value={{
        ...state,
        auth,
        isCloudConnected: isSupabaseConfigured,
        lastEvent,
        registerRestaurant,
        loginRestaurant,
        logoutRestaurant,
        loginMasterAdmin,
        logoutMasterAdmin,
        getTableOutstandingBalance,
        placeOrder,
        createServiceRequest,
        submitPayment,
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
        adminUpdateRestaurantStatus,
        adminChangeRestaurantPlan,
        adminUpdatePlan,
        adminUpdatePlatformSettings,
        resetLocalSandbox,
      }}
    >
      {children}
    </PlatformContext.Provider>
  );
}

export function usePlatform() {
  const ctx = useContext(PlatformContext);
  if (!ctx) throw new Error('usePlatform must be used within PlatformProvider');
  return ctx;
}
