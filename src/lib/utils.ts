import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
  }).format(amount);
}

export function calculateProfitMetrics(buyingCost: number, sellingPrice: number, stockQty = 0) {
  const profitPerUnit = Number((sellingPrice - buyingCost).toFixed(2));
  const grossMarginPct = sellingPrice > 0 ? Number(((profitPerUnit / sellingPrice) * 100).toFixed(1)) : 0;
  const expectedGrossProfit = Number((profitPerUnit * stockQty).toFixed(2));
  return { profitPerUnit, grossMarginPct, expectedGrossProfit };
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)+/g, '');
}

