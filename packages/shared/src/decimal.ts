import Decimal from 'decimal.js';

export type QtyInput = string | number | Decimal;

export function toDecimal(value: QtyInput): Decimal {
  return new Decimal(value);
}

export function formatQty(value: QtyInput): string {
  return new Decimal(value).toFixed(4);
}

export function formatDisplayQty(value: QtyInput): string {
  const num = new Decimal(value);
  return num.toFixed(4).replace(/\.?0+$/, '') || '0';
}

export function addQty(a: QtyInput, b: QtyInput): string {
  return new Decimal(a).plus(b).toFixed(4);
}

export function subQty(a: QtyInput, b: QtyInput): string {
  return new Decimal(a).minus(b).toFixed(4);
}

export function cmpQty(a: QtyInput, b: QtyInput): number {
  return new Decimal(a).comparedTo(b);
}

export function generateOrderNo(prefix: string): string {
  const now = new Date();
  const pad = (n: number, len = 2) => String(n).padStart(len, '0');
  const datePart = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}`;
  const timePart = `${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
  const rand = Math.floor(Math.random() * 10000)
    .toString()
    .padStart(4, '0');
  return `${prefix}${datePart}${timePart}${rand}`;
}
