export const ORDER_STATUS_OPTIONS = [
  'PLACED',
  'PENDING_PAYMENT',
  'CONFIRMED',
  'PROCESSING',
  'SHIPPED',
  'DELIVERED',
  'CANCELLED',
] as const;

export type OrderStatus = (typeof ORDER_STATUS_OPTIONS)[number];


/**
 * Statuses staff can pick for an order, its current one first.
 * Keep in sync with canChangeOrderStatus in the backend (order.utils.ts).
 */
export function getSelectableOrderStatuses(current: OrderStatus): OrderStatus[] {
  if (current === 'CANCELLED' || current === 'DELIVERED') {
    return [current];
  }

  return [
    current,
    ...ORDER_STATUS_OPTIONS.filter(
      (status) => status !== current && status !== 'PENDING_PAYMENT',
    ),
  ];
}

/** Whether the customer can still pay this order online. */
export function canPayOrder(order: {
  paymentMethod: string;
  paymentStatus: string;
  status: string;
}) {
  if (order.paymentMethod !== 'PORTPOS') return false;

  return (
    (order.status === 'PENDING_PAYMENT' && order.paymentStatus === 'UNPAID') ||
    (order.status === 'CANCELLED' &&
      ['FAILED', 'CANCELLED'].includes(order.paymentStatus))
  );
}
