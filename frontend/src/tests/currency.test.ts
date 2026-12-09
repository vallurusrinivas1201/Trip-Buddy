import { describe, it, expect } from 'vitest';
import { formatINR } from '../utils/currency';

describe('formatINR currency utility', () => {
  it('formats whole numbers with Indian grouping without decimals', () => {
    expect(formatINR(120000)).toBe('₹1,20,000');
    expect(formatINR(42000)).toBe('₹42,000');
    expect(formatINR(5000)).toBe('₹5,000');
    expect(formatINR(500)).toBe('₹500');
  });

  it('formats fractional rupees with exactly 2 decimal places', () => {
    expect(formatINR(1400.5)).toBe('₹1,400.50');
    expect(formatINR(84400.5)).toBe('₹84,400.50');
    expect(formatINR(35599.5)).toBe('₹35,599.50');
    expect(formatINR(12.75)).toBe('₹12.75');
  });

  it('formats zero correctly', () => {
    expect(formatINR(0)).toBe('₹0');
    expect(formatINR(0.0)).toBe('₹0');
    expect(formatINR('0')).toBe('₹0');
  });

  it('formats negative numbers correctly', () => {
    expect(formatINR(-6000)).toBe('-₹6,000');
    expect(formatINR(-1400.5)).toBe('-₹1,400.50');
  });

  it('formats large INR numbers (Crores and Lakhs)', () => {
    expect(formatINR(10000000)).toBe('₹1,00,00,000');
    expect(formatINR(2500000)).toBe('₹25,00,000');
  });

  it('safely handles null, undefined, empty string, NaN, and invalid inputs', () => {
    expect(formatINR(null)).toBe('₹0');
    expect(formatINR(undefined)).toBe('₹0');
    expect(formatINR('')).toBe('₹0');
    expect(formatINR(NaN)).toBe('₹0');
    expect(formatINR(Infinity)).toBe('₹0');
    expect(formatINR('not-a-number')).toBe('₹0');
  });

  it('supports forceDecimals option when needed', () => {
    expect(formatINR(120000, { forceDecimals: true })).toBe('₹1,20,000.00');
  });
});
