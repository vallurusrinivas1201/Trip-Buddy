/**
 * Standard Indian Rupee (INR) currency formatting utility for Trip Buddy.
 * 
 * Rules:
 * - Uses Indian number grouping (Lakhs and Crores, e.g. ₹1,20,000, ₹10,00,000).
 * - Safely handles null, undefined, empty string, NaN, and non-finite inputs by returning '₹0'.
 * - Preserves whole rupees without decimals (e.g. ₹1,20,000, ₹42,000, ₹0) unless forced.
 * - Formats fractional rupees with exactly 2 decimal places (e.g. ₹1,400.50, ₹35,599.50).
 * - Correctly handles negative amounts (e.g. -₹500 or -₹500.50).
 */
export function formatINR(
  amount: number | string | null | undefined,
  options?: {
    forceDecimals?: boolean;
    minimumFractionDigits?: number;
    maximumFractionDigits?: number;
  }
): string {
  if (amount === null || amount === undefined || amount === '') {
    return '₹0';
  }

  const num = typeof amount === 'string' ? parseFloat(amount) : Number(amount);
  if (!Number.isFinite(num)) {
    return '₹0';
  }

  const isNegative = num < 0;
  const absNum = Math.abs(num);

  const hasFraction =
    options?.forceDecimals || Math.abs(absNum - Math.round(absNum)) > 1e-6;

  const minFraction = options?.minimumFractionDigits ?? (hasFraction ? 2 : 0);
  const maxFraction = options?.maximumFractionDigits ?? (hasFraction ? 2 : 0);

  const formatted = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: minFraction,
    maximumFractionDigits: maxFraction,
  }).format(absNum);

  return isNegative ? `-${formatted}` : formatted;
}
