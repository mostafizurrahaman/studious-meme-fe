import { describe, expect, it } from 'vitest';
import { canPayOrder, getSelectableOrderStatuses } from './order-status';

describe('getSelectableOrderStatuses', () => {
  it('keeps finished orders final', () => {
    expect(getSelectableOrderStatuses('CANCELLED')).toEqual(['CANCELLED']);
    expect(getSelectableOrderStatuses('DELIVERED')).toEqual(['DELIVERED']);
  });

  it('offers the current status first and never a return to payment', () => {
    expect(getSelectableOrderStatuses('PENDING_PAYMENT')[0]).toBe(
      'PENDING_PAYMENT',
    );
    expect(getSelectableOrderStatuses('PLACED')).not.toContain(
      'PENDING_PAYMENT',
    );
  });
});

describe('canPayOrder', () => {
  const order = {
    paymentMethod: 'PORTPOS',
    paymentStatus: 'UNPAID',
    status: 'PENDING_PAYMENT',
  };

  it('allows unpaid, failed and expired online orders', () => {
    expect(canPayOrder(order)).toBe(true);
    for (const paymentStatus of ['FAILED', 'CANCELLED']) {
      expect(canPayOrder({ ...order, status: 'CANCELLED', paymentStatus })).toBe(
        true,
      );
    }
  });

  it('refuses paid, staff-cancelled and cash on delivery orders', () => {
    expect(
      canPayOrder({ ...order, status: 'CONFIRMED', paymentStatus: 'PAID' }),
    ).toBe(false);
    expect(canPayOrder({ ...order, status: 'CANCELLED' })).toBe(false);
    expect(canPayOrder({ ...order, paymentMethod: 'CASH_ON_DELIVERY' })).toBe(
      false,
    );
  });
});
