export type SubscriptionStatus = 'pending' | 'active' | 'paused' | 'rejected';

export type OrderStatus =
  | 'pending'
  | 'accepted'
  | 'cooking'
  | 'ready'
  | 'served'
  | 'rejected';

export type StaffRole = 'owner' | 'manager' | 'cashier' | 'kitchen' | 'waiter';

export type ServiceRequestType = 'waiter' | 'water' | 'tissues' | 'cutlery' | 'clean';

export interface StaffPermissions {
  orders: boolean;
  kitchen: boolean;
  payments: boolean;
  menu: boolean;
  tables: boolean;
  analytics: boolean;
  settings: boolean;
}

export interface SubscriptionPlan {
  id: string;
  slug: string;
  name: string;
  pricePkr: number;
  maxTables: number;
  features: string[];
  isActive: boolean;
}

export interface Restaurant {
  id: string;
  slug: string;
  name: string;
  ownerId: string;
  ownerName: string;
  ownerEmail: string;
  phone: string;
  address: string;
  tagline: string;
  logoUrl: string;
  logoEmoji: string;
  themeId: string;
  brandColor: string;
  planId: string;
  monthlyFeePkr: number;
  subscriptionStatus: SubscriptionStatus;
  nextBillingDate: string;
  wifiSsid: string;
  wifiPassword: string;
  paymentMethodLabel: string;
  paymentAccount: string;
  raastId: string;
  taxRate: number;
  serviceChargeRate: number;
  soundNotifications: boolean;
  createdAt: string;
}

export interface StaffMember {
  id: string;
  restaurantId: string;
  userId?: string;
  email: string;
  fullName: string;
  role: StaffRole;
  permissions: StaffPermissions;
  status: 'invited' | 'active' | 'removed';
  createdAt: string;
}

export interface MenuCategory {
  id: string;
  restaurantId: string;
  name: string;
  sortOrder: number;
  isActive: boolean;
}

export interface MenuVariation {
  id: string;
  name: string;
  priceDeltaPkr: number;
}

export interface MenuAddon {
  id: string;
  name: string;
  pricePkr: number;
}

export interface MenuItem {
  id: string;
  restaurantId: string;
  categoryId: string;
  name: string;
  description: string;
  pricePkr: number;
  prepMinutes: number;
  imageUrl: string;
  emoji: string;
  badge: string;
  variations: MenuVariation[];
  addons: MenuAddon[];
  isAvailable: boolean;
}

export interface RestaurantTable {
  id: string;
  restaurantId: string;
  tableNumber: number;
  label: string;
  seats: number;
  isActive: boolean;
  qrToken: string;
}

export interface OrderItem {
  id: string;
  orderId: string;
  menuItemId: string;
  name: string;
  unitPricePkr: number;
  quantity: number;
  selectedVariation: string;
  selectedAddons: MenuAddon[];
  lineTotalPkr: number;
}

export interface Order {
  id: string;
  orderNumber: string;
  restaurantId: string;
  tableId?: string;
  tableNumber: number;
  status: OrderStatus;
  subtotalPkr: number;
  taxPkr: number;
  serviceChargePkr: number;
  totalPkr: number;
  paidPkr: number;
  specialInstructions: string;
  priority: 'normal' | 'rush';
  items: OrderItem[];
  acceptedAt?: string;
  cookingStartedAt?: string;
  readyAt?: string;
  servedAt?: string;
  createdAt: string;
}

export interface ServiceRequest {
  id: string;
  restaurantId: string;
  tableNumber: number;
  requestType: ServiceRequestType;
  message: string;
  status: 'open' | 'acknowledged' | 'resolved';
  createdAt: string;
  acknowledgedAt?: string;
}

export interface PaymentSubmission {
  id: string;
  restaurantId: string;
  tableNumber: number;
  amountPkr: number;
  splitMode: 'full' | 'equal' | 'custom';
  trxId: string;
  screenshotUrl: string;
  status: 'pending' | 'verified' | 'rejected';
  rejectionReason: string;
  createdAt: string;
  verifiedAt?: string;
}

export interface AdminAuditLog {
  id: string;
  adminEmail: string;
  action: string;
  targetRestaurantId?: string;
  targetRestaurantName?: string;
  details: string;
  createdAt: string;
}

export interface SubscriptionPaymentRecord {
  id: string;
  restaurantId: string;
  restaurantName: string;
  planName: string;
  amountPkr: number;
  billingPeriod: string;
  status: 'paid' | 'pending' | 'failed';
  createdAt: string;
}

export interface PlatformSettings {
  platformName: string;
  supportEmail: string;
  supportPhone: string;
  autoApproveRestaurants: boolean;
}
