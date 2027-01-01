import { describe, expect, it } from 'vitest';
import { calculateFulfillmentSummary } from './fulfillment';

describe('calculateFulfillmentSummary', () => {
  it('treats a missing or 0 weight as 1 kg, like the backend', () => {
    for (const weightKg of [0, undefined]) {
      const summary = calculateFulfillmentSummary({
        items: [{ unitPrice: 24050, quantity: 2, weightKg }],
        city: 'Dhaka',
      });

      expect(summary.totalWeightKg).toBe(2);
      expect(summary.shippingCharge).toBe(100);
    }
  });
});
