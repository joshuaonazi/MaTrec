import { supabase } from '@/lib/supabase';

export const db = supabase;

const n = (x) => String(Number(Number(x).toFixed(3)));

// ---- company time zone (set from Settings and refreshed on Home) ----
const DEFAULT_TZ = 'Africa/Lagos';

export function getTimezone() {
  try {
    if (typeof window !== 'undefined') return window.localStorage.getItem('mp_tz') || DEFAULT_TZ;
  } catch {}
  return DEFAULT_TZ;
}

export function setTimezone(z) {
  try {
    if (z && typeof window !== 'undefined') window.localStorage.setItem('mp_tz', z);
  } catch {}
}

export const refOf = (id) => 'REQ-' + String(id).slice(0, 6).toUpperCase();

// "3 Pack + 5 pcs (65 pcs)"
export function fmtQty(q, m) {
  const qty = Number(q) || 0;
  const unit = (m && m.base_unit) || 'pcs';
  const size = m ? Number(m.pack_size) || 0 : 0;
  if (size > 0 && qty >= size) {
    const packs = Math.floor(qty / size);
    const loose = Math.round((qty - packs * size) * 1000) / 1000;
    return `${packs} ${m.pack_name || 'Pack'}${loose ? ` + ${n(loose)} ${unit}` : ''} (${n(qty)} ${unit})`;
  }
  return `${n(qty)} ${unit}`;
}

// base quantity -> {packs, loose} strings for the inputs
export function splitQty(q, m) {
  const qty = Number(q) || 0;
  const size = m ? Number(m.pack_size) || 0 : 0;
  if (size > 0) {
    const packs = Math.floor(qty / size);
    const loose = Math.round((qty - packs * size) * 1000) / 1000;
    return { packs: packs ? String(packs) : '', loose: loose ? String(loose) : '' };
  }
  return { packs: '', loose: qty ? String(qty) : '' };
}

// {packs, loose} -> base quantity
export function lineQty(l, m) {
  const size = m ? Number(m.pack_size) || 0 : 0;
  const packs = Number(l.packs) || 0;
  const loose = Number(l.loose) || 0;
  return (size > 0 ? packs * size : 0) + loose;
}

export function fmtTime(ts) {
  if (!ts) return '';
  return new Date(ts).toLocaleString('en-GB', {
    timeZone: getTimezone(),
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

export function fmtDay(d) {
  if (!d) return '';
  return new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', {
    timeZone: 'UTC',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

// today's date in the COMPANY's time zone (name kept so existing pages keep working)
export function todayLagos() {
  return new Date().toLocaleDateString('en-CA', { timeZone: getTimezone() });
}
export const todayLocal = todayLagos;

export function addDays(dateStr, days) {
  const d = new Date(dateStr + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export const STATUS_LABEL = {
  pending: 'pending',
  validated: 'validated',
  rejected: 'rejected',
  cancelled: 'cancelled',
  closed: 'closed',
};

export const STATUS_CLS = {
  pending: 'bg-amber-100 text-amber-800',
  validated: 'bg-green-100 text-green-800',
  rejected: 'bg-red-100 text-red-800',
  cancelled: 'bg-slate-100 text-slate-600',
  closed: 'bg-slate-200 text-slate-700',
};

export const EVENT_LABEL = {
  created: 'Request made',
  top_up_created: 'Top-up made',
  amended: 'Changed',
  validated: 'Validated',
  rejected: 'Rejected',
  cancelled: 'Cancelled',
  received: 'Receipt confirmed',
};

const group = (rows, key) => {
  const o = {};
  (rows || []).forEach((r) => {
    (o[r[key]] = o[r[key]] || []).push(r);
  });
  return o;
};

// loads requests (newest first) with their lines, history, names and materials
export async function loadBundle(status) {
  let q = db.from('material_requests').select('*').order('created_at', { ascending: false }).limit(200);
  if (status && status !== 'all') q = q.eq('status', status);
  const { data: requests, error } = await q;
  if (error) throw error;
  const ids = (requests || []).map((r) => r.id);

  const empty = Promise.resolve({ data: [] });
  const [lines, events, names, mats] = await Promise.all([
    ids.length ? db.from('material_request_lines').select('*').in('request_id', ids) : empty,
    ids.length
      ? db.from('request_events').select('*').in('request_id', ids).order('created_at')
      : empty,
    db.from('people_names').select('id, full_name'),
    db.from('materials').select('id, name, code, base_unit, pack_name, pack_size, is_active'),
  ]);
  for (const x of [lines, events, names, mats]) if (x.error) throw x.error;

  return {
    requests: requests || [],
    lines: group(lines.data, 'request_id'),
    events: group(events.data, 'request_id'),
    names: Object.fromEntries((names.data || []).map((p) => [p.id, p.full_name])),
    mats: Object.fromEntries((mats.data || []).map((m) => [m.id, m])),
  };
}