import { describe, it, expect } from 'vitest';
import { residentMonthlyRent } from '../src/lib/rentAmount';

describe('residentMonthlyRent', () => {
  it('uses the agreed ₹4000 instead of the room rate ₹6000', () => {
    expect(residentMonthlyRent({ rentAmount: 4000 }, { rentAmount: 6000 })).toBe(4000);
  });
  it('preserves an explicitly agreed zero rather than showing room rate', () => {
    expect(residentMonthlyRent({ rentAmount: 0 }, { rentAmount: 6000 })).toBe(0);
  });
  it('falls back only when the override is absent', () => {
    expect(residentMonthlyRent({}, { rentAmount: 6000 })).toBe(6000);
    expect(residentMonthlyRent({ rentAmount: null }, { rentAmount: 6000 })).toBe(6000);
  });
  it('handles an unassigned room', () => {
    expect(residentMonthlyRent(undefined, undefined)).toBe(0);
  });
});
