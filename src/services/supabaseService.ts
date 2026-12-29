import { supabase } from '../lib/supabase';
import {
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
  SubscriptionPlan,
  AdminAuditLog,
  SubscriptionPaymentRecord,
  PlatformSettings,
  SubscriptionStatus,
  MenuAddon,
} from '../types/tablepulse';

export async function uploadAssetFile(
  bucket: 'restaurant-assets' | 'payment-proofs',
  pathPrefix: string,
  file: File
): Promise<string> {
  if (!supabase) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Failed to read file'));
      reader.readAsDataURL(file);
    });
  }
  const ext = file.name.split('.').pop() || 'png';
  const filePath = `${pathPrefix}/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`;
  const { error } = await supabase.storage.from(bucket).upload(filePath, file, {
    upsert: true,
  });
  if (error) throw error;
  const { data } = supabase.storage.from(bucket).getPublicUrl(filePath);
  return data.publicUrl;
}

export async function fetchAllPlatformData() {
  if (!supabase) return null;

  const [
    plansRes,
    restRes,
    catRes,
    menuRes,
    tblRes,
    staffRes,
    ordRes,
    srvRes,
    payRes,
    logsRes,
    subPayRes,
    settingsRes,
  ] = await Promise.all([
    supabase.from('subscription_plans').select('*').order('price_pkr', { ascending: true }),
    supabase.from('restaurants').select('*').order('created_at', { ascending: false }),
    supabase.from('menu_categories').select('*').order('sort_order', { ascending: true }),
    supabase.from('menu_items').select('*').order('created_at', { ascending: false }),
    supabase.from('restaurant_tables').select('*').order('table_number', { ascending: true }),
    supabase.from('restaurant_staff').select('*').order('created_at', { ascending: false }),
    supabase.from('orders').select('*, order_items(*)').order('created_at', { ascending: false }),
    supabase.from('service_requests').select('*').order('created_at', { ascending: false }),
    supabase.from('payment_submissions').select('*').order('created_at', { ascending: false }),
    supabase.from('admin_audit_logs').select('*').order('created_at', { ascending: false }).limit(100),
    supabase.from('subscription_payments').select('*').order('created_at', { ascending: false }),
    supabase.from('platform_settings').select('*').eq('id', 1).maybeSingle(),
  ]);

  const plans: SubscriptionPlan[] = (plansRes.data || []).map((p) => ({
    id: p.id,
    slug: p.slug,
    name: p.name,
    pricePkr: p.price_pkr,
    maxTables: p.max_tables,
    features: p.features || [],
    isActive: p.is_active,
  }));

  const planMap = new Map(plans.map((p) => [p.id, p]));

  const restaurants: Restaurant[] = (restRes.data || []).map((r) => ({
    id: r.id,
    slug: r.slug,
    name: r.name,
    ownerId: r.owner_id || '',
    ownerName: r.owner_name,
    ownerEmail: r.owner_email,
    phone: r.phone || '',
    address: r.address || '',
    tagline: r.tagline || '',
    logoUrl: r.logo_url || '',
    logoEmoji: r.logo_emoji || '🍽️',
    themeId: r.theme_id || 'ember',
    brandColor: r.brand_color || '#f59e0b',
    planId: r.plan_id || '',
    monthlyFeePkr: planMap.get(r.plan_id)?.pricePkr || 0,
    subscriptionStatus: r.subscription_status,
    nextBillingDate: r.next_billing_date,
    wifiSsid: r.wifi_ssid || '',
    wifiPassword: r.wifi_password || '',
    paymentMethodLabel: r.payment_method_label || 'Raast / JazzCash',
    paymentAccount: r.payment_account || '',
    raastId: r.raast_id || '',
    taxRate: Number(r.tax_rate || 0),
    serviceChargeRate: Number(r.service_charge_rate || 0),
    soundNotifications: Boolean(r.sound_notifications),
    createdAt: r.created_at,
  }));

  const categories: MenuCategory[] = (catRes.data || []).map((c) => ({
    id: c.id,
    restaurantId: c.restaurant_id,
    name: c.name,
    sortOrder: c.sort_order,
    isActive: c.is_active,
  }));

  const menuItems: MenuItem[] = (menuRes.data || []).map((m) => ({
    id: m.id,
    restaurantId: m.restaurant_id,
    categoryId: m.category_id || '',
    name: m.name,
    description: m.description || '',
    pricePkr: m.price_pkr,
    prepMinutes: m.prep_minutes,
    imageUrl: m.image_url || '',
    emoji: m.emoji || '🍽️',
    badge: m.badge || '',
    variations: m.variations || [],
    addons: m.addons || [],
    isAvailable: m.is_available,
  }));

  const tables: RestaurantTable[] = (tblRes.data || []).map((t) => ({
    id: t.id,
    restaurantId: t.restaurant_id,
    tableNumber: t.table_number,
    label: t.label || `Table ${t.table_number}`,
    seats: t.seats,
    isActive: t.is_active,
    qrToken: t.qr_token,
  }));

  const staff: StaffMember[] = (staffRes.data || []).map((s) => ({
    id: s.id,
    restaurantId: s.restaurant_id,
    userId: s.user_id || undefined,
    email: s.email,
    fullName: s.full_name,
    role: s.role,
    permissions: s.permissions,
    status: s.status,
    createdAt: s.created_at,
  }));

  const orders: Order[] = (ordRes.data || []).map((o) => ({
    id: o.id,
    orderNumber: o.order_number,
    restaurantId: o.restaurant_id,
    tableId: o.table_id || undefined,
    tableNumber: o.table_number,
    status: o.status,
    subtotalPkr: o.subtotal_pkr,
    taxPkr: o.tax_pkr,
    serviceChargePkr: o.service_charge_pkr,
    totalPkr: o.total_pkr,
    paidPkr: o.paid_pkr,
    specialInstructions: o.special_instructions || '',
    priority: o.priority || 'normal',
    items: (o.order_items || []).map((oi: Record<string, unknown>) => ({
      id: String(oi.id),
      orderId: String(oi.order_id),
      menuItemId: String(oi.menu_item_id || ''),
      name: String(oi.name),
      unitPricePkr: Number(oi.unit_price_pkr),
      quantity: Number(oi.quantity),
      selectedVariation: String(oi.selected_variation || ''),
      selectedAddons: (oi.selected_addons as MenuAddon[]) || [],
      lineTotalPkr: Number(oi.line_total_pkr),
    })),
    acceptedAt: o.accepted_at || undefined,
    cookingStartedAt: o.cooking_started_at || undefined,
    readyAt: o.ready_at || undefined,
    servedAt: o.served_at || undefined,
    createdAt: o.created_at,
  }));

  const serviceRequests: ServiceRequest[] = (srvRes.data || []).map((s) => ({
    id: s.id,
    restaurantId: s.restaurant_id,
    tableNumber: s.table_number,
    requestType: s.request_type,
    message: s.message,
    status: s.status,
    createdAt: s.created_at,
    acknowledgedAt: s.acknowledged_at || undefined,
  }));

  const payments: PaymentSubmission[] = (payRes.data || []).map((p) => ({
    id: p.id,
    restaurantId: p.restaurant_id,
    tableNumber: p.table_number,
    amountPkr: p.amount_pkr,
    splitMode: p.split_mode,
    trxId: p.trx_id || '',
    screenshotUrl: p.screenshot_url || '',
    status: p.status,
    rejectionReason: p.rejection_reason || '',
    createdAt: p.created_at,
    verifiedAt: p.verified_at || undefined,
  }));

  const auditLogs: AdminAuditLog[] = (logsRes.data || []).map((l) => ({
    id: l.id,
    adminEmail: l.admin_user_id || 'admin',
    action: l.action,
    targetRestaurantId: l.target_restaurant_id || undefined,
    details: JSON.stringify(l.details || {}),
    createdAt: l.created_at,
  }));

  const subscriptionPayments: SubscriptionPaymentRecord[] = (subPayRes.data || []).map((sp) => ({
    id: sp.id,
    restaurantId: sp.restaurant_id,
    restaurantName: restaurants.find((r) => r.id === sp.restaurant_id)?.name || 'Restaurant',
    planName: planMap.get(sp.plan_id)?.name || 'Plan',
    amountPkr: sp.amount_pkr,
    billingPeriod: sp.billing_period,
    status: sp.status,
    createdAt: sp.created_at,
  }));

  const platformSettings: PlatformSettings | null = settingsRes.data
    ? {
        platformName: settingsRes.data.platform_name,
        supportEmail: settingsRes.data.support_email,
        supportPhone: settingsRes.data.support_phone,
        autoApproveRestaurants: settingsRes.data.auto_approve_restaurants,
      }
    : null;

  return {
    plans,
    restaurants,
    categories,
    menuItems,
    tables,
    staff,
    orders,
    serviceRequests,
    payments,
    auditLogs,
    subscriptionPayments,
    platformSettings,
  };
}

export async function dbInsertOrder(order: Order) {
  if (!supabase) return;
  const { error } = await supabase.from('orders').insert({
    id: order.id,
    order_number: order.orderNumber,
    restaurant_id: order.restaurantId,
    table_number: order.tableNumber,
    status: order.status,
    subtotal_pkr: order.subtotalPkr,
    tax_pkr: order.taxPkr,
    service_charge_pkr: order.serviceChargePkr,
    total_pkr: order.totalPkr,
    paid_pkr: order.paidPkr,
    special_instructions: order.specialInstructions,
    priority: order.priority,
  });
  if (error) throw error;
  if (order.items.length > 0) {
    const { error: itemsErr } = await supabase.from('order_items').insert(
      order.items.map((it) => ({
        id: it.id,
        order_id: order.id,
        menu_item_id: it.menuItemId || null,
        name: it.name,
        unit_price_pkr: it.unitPricePkr,
        quantity: it.quantity,
        selected_variation: it.selectedVariation,
        selected_addons: it.selectedAddons,
        line_total_pkr: it.lineTotalPkr,
      }))
    );
    if (itemsErr) throw itemsErr;
  }
}

export async function dbUpdateOrderStatus(orderId: string, status: OrderStatus) {
  if (!supabase) return;
  const now = new Date().toISOString();
  const patch: Record<string, unknown> = { status };
  if (status === 'accepted') patch.accepted_at = now;
  if (status === 'cooking') patch.cooking_started_at = now;
  if (status === 'ready') patch.ready_at = now;
  if (status === 'served') patch.served_at = now;
  await supabase.from('orders').update(patch).eq('id', orderId);
}

export async function dbInsertServiceRequest(req: ServiceRequest) {
  if (!supabase) return;
  await supabase.from('service_requests').insert({
    id: req.id,
    restaurant_id: req.restaurantId,
    table_number: req.tableNumber,
    request_type: req.requestType,
    message: req.message,
    status: req.status,
  });
}

export async function dbAcknowledgeServiceRequest(requestId: string) {
  if (!supabase) return;
  await supabase
    .from('service_requests')
    .update({ status: 'acknowledged', acknowledged_at: new Date().toISOString() })
    .eq('id', requestId);
}

export async function dbInsertPaymentSubmission(pay: PaymentSubmission) {
  if (!supabase) return;
  const { error } = await supabase.from('payment_submissions').insert({
    id: pay.id,
    restaurant_id: pay.restaurantId,
    table_number: pay.tableNumber,
    amount_pkr: pay.amountPkr,
    split_mode: pay.splitMode,
    trx_id: pay.trxId,
    screenshot_url: pay.screenshotUrl,
    status: pay.status,
  });
  if (error) throw error;
}

export async function dbUpdatePaymentStatus(
  paymentId: string,
  status: 'verified' | 'rejected',
  reason = ''
) {
  if (!supabase) return;
  await supabase
    .from('payment_submissions')
    .update({
      status,
      rejection_reason: reason,
      verified_at: status === 'verified' ? new Date().toISOString() : null,
    })
    .eq('id', paymentId);
}

export async function dbUpdateRestaurant(restaurantId: string, patch: Partial<Restaurant>) {
  if (!supabase) return;
  const dbPatch: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (patch.name !== undefined) dbPatch.name = patch.name;
  if (patch.tagline !== undefined) dbPatch.tagline = patch.tagline;
  if (patch.address !== undefined) dbPatch.address = patch.address;
  if (patch.phone !== undefined) dbPatch.phone = patch.phone;
  if (patch.logoUrl !== undefined) dbPatch.logo_url = patch.logoUrl;
  if (patch.logoEmoji !== undefined) dbPatch.logo_emoji = patch.logoEmoji;
  if (patch.themeId !== undefined) dbPatch.theme_id = patch.themeId;
  if (patch.brandColor !== undefined) dbPatch.brand_color = patch.brandColor;
  if (patch.wifiSsid !== undefined) dbPatch.wifi_ssid = patch.wifiSsid;
  if (patch.wifiPassword !== undefined) dbPatch.wifi_password = patch.wifiPassword;
  if (patch.paymentAccount !== undefined) dbPatch.payment_account = patch.paymentAccount;
  if (patch.taxRate !== undefined) dbPatch.tax_rate = patch.taxRate;
  if (patch.serviceChargeRate !== undefined) dbPatch.service_charge_rate = patch.serviceChargeRate;
  if (patch.soundNotifications !== undefined) dbPatch.sound_notifications = patch.soundNotifications;
  if (patch.subscriptionStatus !== undefined) dbPatch.subscription_status = patch.subscriptionStatus;
  if (patch.planId !== undefined) dbPatch.plan_id = patch.planId;
  await supabase.from('restaurants').update(dbPatch).eq('id', restaurantId);
}

export async function dbCreateCategory(cat: MenuCategory) {
  if (!supabase) return;
  await supabase.from('menu_categories').insert({
    id: cat.id,
    restaurant_id: cat.restaurantId,
    name: cat.name,
    sort_order: cat.sortOrder,
    is_active: cat.isActive,
  });
}

export async function dbDeleteCategory(categoryId: string) {
  if (!supabase) return;
  await supabase.from('menu_categories').delete().eq('id', categoryId);
}

export async function dbUpsertMenuItem(item: MenuItem) {
  if (!supabase) return;
  await supabase.from('menu_items').upsert({
    id: item.id,
    restaurant_id: item.restaurantId,
    category_id: item.categoryId || null,
    name: item.name,
    description: item.description,
    price_pkr: item.pricePkr,
    prep_minutes: item.prepMinutes,
    image_url: item.imageUrl,
    emoji: item.emoji,
    badge: item.badge,
    variations: item.variations,
    addons: item.addons,
    is_available: item.isAvailable,
  });
}

export async function dbDeleteMenuItem(itemId: string) {
  if (!supabase) return;
  await supabase.from('menu_items').delete().eq('id', itemId);
}

export async function dbCreateTable(tbl: RestaurantTable) {
  if (!supabase) return;
  const { error } = await supabase.from('restaurant_tables').insert({
    id: tbl.id,
    restaurant_id: tbl.restaurantId,
    table_number: tbl.tableNumber,
    label: tbl.label,
    seats: tbl.seats,
    is_active: tbl.isActive,
    qr_token: tbl.qrToken,
  });
  if (error) throw error;
}

export async function dbUpdateTable(tableId: string, patch: Partial<RestaurantTable>) {
  if (!supabase) return;
  const dbPatch: Record<string, unknown> = {};
  if (patch.label !== undefined) dbPatch.label = patch.label;
  if (patch.seats !== undefined) dbPatch.seats = patch.seats;
  if (patch.isActive !== undefined) dbPatch.is_active = patch.isActive;
  await supabase.from('restaurant_tables').update(dbPatch).eq('id', tableId);
}

export async function dbDeleteTable(tableId: string) {
  if (!supabase) return;
  await supabase.from('restaurant_tables').delete().eq('id', tableId);
}

export async function dbInsertStaff(member: StaffMember) {
  if (!supabase) return;
  await supabase.from('restaurant_staff').insert({
    id: member.id,
    restaurant_id: member.restaurantId,
    email: member.email,
    full_name: member.fullName,
    role: member.role,
    permissions: member.permissions,
    status: member.status,
  });
}

export async function dbRemoveStaff(staffId: string) {
  if (!supabase) return;
  await supabase.from('restaurant_staff').delete().eq('id', staffId);
}

export async function dbInsertAuditLog(action: string, targetRestaurantId?: string, details?: Record<string, unknown>) {
  if (!supabase) return;
  await supabase.from('admin_audit_logs').insert({
    action,
    target_restaurant_id: targetRestaurantId || null,
    details: details || {},
  });
}

export async function dbUpdatePlan(planId: string, patch: Partial<SubscriptionPlan>) {
  if (!supabase) return;
  const dbPatch: Record<string, unknown> = {};
  if (patch.pricePkr !== undefined) dbPatch.price_pkr = patch.pricePkr;
  if (patch.maxTables !== undefined) dbPatch.max_tables = patch.maxTables;
  await supabase.from('subscription_plans').update(dbPatch).eq('id', planId);
}

export async function dbUpdatePlatformSettings(patch: Partial<PlatformSettings>) {
  if (!supabase) return;
  const dbPatch: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (patch.platformName !== undefined) dbPatch.platform_name = patch.platformName;
  if (patch.supportEmail !== undefined) dbPatch.support_email = patch.supportEmail;
  if (patch.supportPhone !== undefined) dbPatch.support_phone = patch.supportPhone;
  if (patch.autoApproveRestaurants !== undefined) dbPatch.auto_approve_restaurants = patch.autoApproveRestaurants;
  await supabase.from('platform_settings').update(dbPatch).eq('id', 1);
}
