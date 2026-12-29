// ts/src/core/sheet.ts: core/sheet, implemented. Its contract: api/core/sheet.d.ts.

import type { Sheets } from '../../api/core/sheet.js';

function letter(column: number): string {
  const last = String.fromCharCode(65 + (column % 26));
  return column >= 26 ? letter(Math.floor(column / 26) - 1) + last : last;
}

function shown(value: number, digits?: number, percent?: boolean): string {
  if (!Number.isFinite(value)) return '–';
  if (percent) return `${Math.round(value * 1000) / 10}%`;
  return value.toLocaleString('en-GB', digits === undefined ? { maximumFractionDigits: 3 }
    : { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

export const sheets: Sheets = { letter, shown };
