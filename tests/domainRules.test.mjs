import test from 'node:test';
import assert from 'node:assert/strict';

function computeTableOutstandingBalance(orders, restaurantId, tableNumber) {
  return orders
    .filter(
      (o) =>
        o.restaurantId === restaurantId &&
        o.tableNumber === tableNumber &&
        o.status !== 'rejected'
    )
    .reduce((sum, o) => sum + Math.max(o.totalPkr - o.paidPkr, 0), 0);
}

function validatePaymentAmount(amountPkr, outstandingPkr) {
  if (outstandingPkr <= 0) return { ok: false, error: 'No outstanding balance' };
  if (!Number.isFinite(amountPkr) || amountPkr <= 0) return { ok: false, error: 'Invalid amount' };
  if (amountPkr > outstandingPkr) return { ok: false, error: 'Exceeds outstanding balance' };
  return { ok: true };
}

test('Tenant isolation: outstanding balance only counts matching restaurant and table', () => {
  const orders = [
    { restaurantId: 'rest-a', tableNumber: 5, status: 'cooking', totalPkr: 2000, paidPkr: 500 },
    { restaurantId: 'rest-a', tableNumber: 5, status: 'rejected', totalPkr: 1000, paidPkr: 0 },
    { restaurantId: 'rest-b', tableNumber: 5, status: 'pending', totalPkr: 3000, paidPkr: 0 },
  ];
  assert.equal(computeTableOutstandingBalance(orders, 'rest-a', 5), 1500);
  assert.equal(computeTableOutstandingBalance(orders, 'rest-b', 5), 3000);
  assert.equal(computeTableOutstandingBalance(orders, 'rest-a', 2), 0);
});

test('Overpayment guard: rejects payment exceeding outstanding balance', () => {
  assert.equal(validatePaymentAmount(1501, 1500).ok, false);
  assert.equal(validatePaymentAmount(0, 1500).ok, false);
  assert.equal(validatePaymentAmount(500, 0).ok, false);
  assert.equal(validatePaymentAmount(1500, 1500).ok, true);
  assert.equal(validatePaymentAmount(750, 1500).ok, true);
});
