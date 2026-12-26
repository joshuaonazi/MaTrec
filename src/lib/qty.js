export const fmt = (n) => Number(n).toLocaleString('en-GB', { maximumFractionDigits: 3 });

// total is always in the smallest unit; show it as packs + loose units when the material has a pack
export function formatQty(total, m) {
  const n = Number(total || 0);
  if (!m) return fmt(n);
  const unit = m.base_unit || '';
  if (!m.pack_size || !m.pack_name) return `${fmt(n)} ${unit}`.trim();
  const p = Number(m.pack_size);
  const sign = n < 0 ? '-' : '';
  const abs = Math.abs(n);
  const packs = Math.floor(abs / p + 1e-9);
  const rest = Math.round((abs - packs * p) * 1000) / 1000;
  const parts = [];
  if (packs > 0) parts.push(`${fmt(packs)} ${m.pack_name}`);
  if (rest > 0 || packs === 0) parts.push(`${fmt(rest)} ${unit}`);
  return sign + parts.join(' + ');
}

export function stockLevel(balance, m) {
  const b = Number(balance || 0);
  if (b <= 0) return 'out';
  if (m.critical_stock_level !== null && b <= Number(m.critical_stock_level)) return 'critical';
  if (m.low_stock_level !== null && b <= Number(m.low_stock_level)) return 'low';
  return 'ok';
}

export const LEVEL_LABEL = { ok: 'OK', low: 'Low', critical: 'Critical', out: 'Out of stock' };
export const LEVEL_CLS = {
  ok: 'bg-green-100 text-green-800',
  low: 'bg-amber-100 text-amber-800',
  critical: 'bg-red-100 text-red-800',
  out: 'bg-red-200 text-red-900',
};