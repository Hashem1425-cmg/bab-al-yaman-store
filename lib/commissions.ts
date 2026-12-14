export const COMMISSION_RATE = 0.05;

export interface CommissionOrderLike {
  id: string;
  created_at?: string;
  store_id?: string | null;
  referral_code?: string | null;
  marketing_commission?: number | null;
  commission_status?: string | null;
  total_amount?: number | null;
  items?: Array<{
    unitPrice?: number;
    quantity?: number;
  }>;
}

export function getOrderStoreSubtotal(order: CommissionOrderLike): number {
  if (order.items && order.items.length > 0) {
    return order.items.reduce(
      (sum, it) => sum + Number(it.unitPrice || 0) * Number(it.quantity || 0),
      0
    );
  }
  return Number(order.total_amount || 0);
}

export function getOrderCommissionAmount(order: CommissionOrderLike): number {
  if (!order.referral_code || !order.referral_code.trim()) {
    return 0;
  }
  if (
    typeof order.marketing_commission === 'number' &&
    !Number.isNaN(order.marketing_commission) &&
    order.marketing_commission > 0
  ) {
    return Number(order.marketing_commission.toFixed(2));
  }
  const subtotal = getOrderStoreSubtotal(order);
  return Number((subtotal * COMMISSION_RATE).toFixed(2));
}

export function getVendorPendingCommission(orders: CommissionOrderLike[]): {
  pendingTotal: number;
  settledTotal: number;
  pendingCount: number;
} {
  let pendingTotal = 0;
  let settledTotal = 0;
  let pendingCount = 0;

  for (const ord of orders) {
    const amt = getOrderCommissionAmount(ord);
    if (amt <= 0) continue;
    if (ord.commission_status === 'paid' || ord.commission_status === 'settled') {
      settledTotal += amt;
    } else {
      pendingTotal += amt;
      pendingCount += 1;
    }
  }

  return {
    pendingTotal: Number(pendingTotal.toFixed(2)),
    settledTotal: Number(settledTotal.toFixed(2)),
    pendingCount,
  };
}

export function groupCommissionsByMarketer(orders: CommissionOrderLike[]) {
  const map = new Map<
    string,
    {
      referralCode: string;
      ordersCount: number;
      pendingAmount: number;
      settledAmount: number;
      totalAmount: number;
    }
  >();

  for (const ord of orders) {
    const code = ord.referral_code?.trim();
    if (!code) continue;
    const amt = getOrderCommissionAmount(ord);
    if (amt <= 0) continue;

    const current = map.get(code) || {
      referralCode: code,
      ordersCount: 0,
      pendingAmount: 0,
      settledAmount: 0,
      totalAmount: 0,
    };

    current.ordersCount += 1;
    current.totalAmount += amt;
    if (ord.commission_status === 'paid' || ord.commission_status === 'settled') {
      current.settledAmount += amt;
    } else {
      current.pendingAmount += amt;
    }

    map.set(code, {
      ...current,
      pendingAmount: Number(current.pendingAmount.toFixed(2)),
      settledAmount: Number(current.settledAmount.toFixed(2)),
      totalAmount: Number(current.totalAmount.toFixed(2)),
    });
  }

  return Array.from(map.values());
}
