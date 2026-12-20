import { describe, expect, it } from 'vitest';
import { authFormSchemas, dashboardFormSchemas } from './form-validation';

describe('form validation schemas', () => {
  it('validates forgot password flow fields', () => {
    expect(
      authFormSchemas.forgotPassword.safeParse({ identifier: 'USER@EXAMPLE.COM' })
        .success,
    ).toBe(true);
    expect(
      authFormSchemas.forgotPasswordOtp.safeParse({ otp: '123456' }).success,
    ).toBe(true);
    expect(
      authFormSchemas.forgotPasswordReset.safeParse({
        newPassword: '123456',
        confirmPassword: '123456',
      }).success,
    ).toBe(true);
  });

  it('uses the simplified password rule', () => {
    const validPassword = authFormSchemas.signUp.safeParse({
      name: 'Amina',
      phone: '01712345678',
      email: 'amina@example.com',
      password: '123456',
      confirmPassword: '123456',
    });

    const shortPassword = authFormSchemas.signUp.safeParse({
      name: 'Amina',
      phone: '01712345678',
      email: 'amina@example.com',
      password: '12345',
      confirmPassword: '12345',
    });

    expect(validPassword.success).toBe(true);
    expect(shortPassword.success).toBe(false);
    if (!shortPassword.success) {
      expect(shortPassword.error.issues[0]?.message).toBe(
        'Password must be at least 6 characters long.',
      );
    }
  });

  it('requires a phone on signup but not an email', () => {
    const base = {
      name: 'Amina',
      password: '123456',
      confirmPassword: '123456',
    };

    expect(authFormSchemas.signUp.safeParse(base).success).toBe(false);

    const phoneOnly = authFormSchemas.signUp.safeParse({
      ...base,
      phone: '+8801712345678',
    });
    expect(phoneOnly.success).toBe(true);
    if (phoneOnly.success) {
      expect(phoneOnly.data.phone).toBe('01712345678');
      expect(phoneOnly.data.email).toBe('');
    }

    expect(
      authFormSchemas.signUp.safeParse({
        ...base,
        phone: '01712345678',
        email: 'not-an-email',
      }).success,
    ).toBe(false);
  });

  it('accepts phone or email as the login identifier', () => {
    expect(
      authFormSchemas.signIn.safeParse({
        identifier: '01712345678',
        password: '123456',
      }).success,
    ).toBe(true);
    expect(
      authFormSchemas.signIn.safeParse({
        identifier: 'a@b.com',
        password: '123456',
      }).success,
    ).toBe(true);
    expect(
      authFormSchemas.signIn.safeParse({
        identifier: '12345',
        password: '123456',
      }).success,
    ).toBe(false);
  });

  it('rejects mismatched reset passwords', () => {
    const result = authFormSchemas.forgotPasswordReset.safeParse({
      newPassword: '123456',
      confirmPassword: '123457',
    });

    expect(result.success).toBe(false);
  });

  it('accepts stock values on dashboard products', () => {
    expect(
      dashboardFormSchemas.product.safeParse({
        title: 'Test',
        slug: 'test',
        sku: 'SKU-1',
        price: '100',
        oldPrice: '',
        brand: 'Brand',
        category: 'Category',
        stock: '12',
        rating: '5',
        isFeatured: false,
        isActive: true,
      }).success,
    ).toBe(true);
  });
});
