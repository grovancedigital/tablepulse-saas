import { Order } from '../types/tablepulse';

export function computeTableOutstandingBalance(
  orders: Pick<Order, 'restaurantId' | 'tableNumber' | 'status' | 'totalPkr' | 'paidPkr'>[],
  restaurantId: string,
  tableNumber: number
): number {
  return orders
    .filter(
      (o) =>
        o.restaurantId === restaurantId &&
        o.tableNumber === tableNumber &&
        o.status !== 'rejected'
    )
    .reduce((sum, o) => sum + Math.max(o.totalPkr - o.paidPkr, 0), 0);
}

export function validatePaymentAmount(amountPkr: number, outstandingPkr: number): { ok: boolean; error?: string } {
  if (outstandingPkr <= 0) {
    return { ok: false, error: 'No outstanding balance for this table.' };
  }
  if (!Number.isFinite(amountPkr) || amountPkr <= 0) {
    return { ok: false, error: 'Payment amount must be greater than zero.' };
  }
  if (amountPkr > outstandingPkr) {
    return {
      ok: false,
      error: `Amount cannot exceed outstanding balance of PKR ${outstandingPkr}.`,
    };
  }
  return { ok: true };
}
