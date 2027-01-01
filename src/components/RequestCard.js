'use client';

import { useState } from 'react';
import { EVENT_LABEL, STATUS_CLS, STATUS_LABEL, fmtDay, fmtQty, fmtTime, refOf } from '@/lib/requestUi';

const OLD_KEYS = ['old', 'old_qty', 'before', 'from', 'was', 'qty_before', 'previous'];
const NEW_KEYS = ['new', 'new_qty', 'after', 'to', 'now', 'qty_after', 'qty'];
const pick = (d, keys) => keys.find((k) => d[k] !== undefined && d[k] !== null);

// one stored line of a "created" or "validated" entry
function lineText(d, m) {
  const q = (v) => fmtQty(v, m);
  if (d.approved !== undefined && d.requested !== undefined) {
    const same = Number(d.approved) === Number(d.requested);
    return {
      text: same
        ? `${q(d.requested)} (approved as requested)`
        : `requested ${q(d.requested)} → approved ${q(d.approved)}`,
      changed: !same,
    };
  }
  const ok = pick(d, OLD_KEYS);
  const nk = pick(d, NEW_KEYS);
  if (ok && nk) return { text: `${q(d[ok])} → ${q(d[nk])}`, changed: Number(d[ok]) !== Number(d[nk]) };
  if (ok) return { text: `${q(d[ok])} → removed`, changed: true };
  if (nk) return { text: q(d[nk]), changed: false };
  const rest = Object.entries(d)
    .filter(([k, v]) => k !== 'material_id' && typeof v === 'number')
    .map(([k, v]) => `${k.replace(/_/g, ' ')}: ${v}`)
    .join(', ');
  return { text: rest, changed: false };
}

// an "amended" entry: {before:[...], after:[...], old_start, new_start, old_end, new_end}
function changeLines(d, mats) {
  const before = Array.isArray(d.before) ? d.before : [];
  const after = Array.isArray(d.after) ? d.after : [];
  const ids = [...new Set([...before.map((x) => x.material_id), ...after.map((x) => x.material_id)])];
  const out = [];
  ids.forEach((id) => {
    const b = before.find((x) => x.material_id === id);
    const a = after.find((x) => x.material_id === id);
    const m = mats[id];
    const name = (m || {}).name || 'Material';
    if (b && a) {
      if (Number(b.qty) !== Number(a.qty))
        out.push({ text: `${name}: ${fmtQty(b.qty, m)} → ${fmtQty(a.qty, m)}`, changed: true });
    } else if (a) out.push({ text: `${name}: added ${fmtQty(a.qty, m)}`, changed: true });
    else if (b) out.push({ text: `${name}: removed (was ${fmtQty(b.qty, m)})`, changed: true });
  });
  if (d.old_start && d.new_start && (d.old_start !== d.new_start || d.old_end !== d.new_end)) {
    out.push({
      text: `Period: ${fmtDay(d.old_start)} → ${fmtDay(d.old_end)} became ${fmtDay(d.new_start)} → ${fmtDay(d.new_end)}`,
      changed: true,
    });
  }
  if (out.length === 0) out.push({ text: 'No quantity or date change', changed: false });
  return out;
}

function detailRows(e, mats) {
  const d = e.detail;
  if (Array.isArray(d)) {
    return d.map((x) => {
      const m = mats[x.material_id];
      const t = lineText(x, m);
      return { text: `${(m || {}).name || 'Material'}: ${t.text}`, changed: t.changed };
    });
  }
  if (d && (d.before || d.after)) return changeLines(d, mats);
  return [];
}

export default function RequestCard({ r, lines = [], events = [], names, mats, hideLines, children }) {
  const [open, setOpen] = useState(false);
  const nm = (id) => (id ? names[id] || 'Unknown' : '');
  const isTop = !!r.parent_request_id;
  const showApproved = r.status === 'validated' || r.status === 'closed';

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium">
          {isTop ? 'Top-up' : 'Request'} {refOf(r.id)}
        </span>
        <span className={`rounded-full px-2 py-0.5 text-xs ${STATUS_CLS[r.status] || ''}`}>
          {STATUS_LABEL[r.status] || r.status}
        </span>
        <span className="text-sm text-slate-500">
          {fmtDay(r.period_start)} → {fmtDay(r.period_end)}
        </span>
      </div>

      <div className="mt-1 space-y-0.5 text-xs text-slate-500">
        <div>
          Technician: {nm(r.technician_id)}
          {r.requested_by !== r.technician_id && <> · Entered by helper {nm(r.requested_by)}</>}
        </div>
        {r.worked_under_id && <div>Worked under the Praxedo account of: {nm(r.worked_under_id)}</div>}
        <div>Requested on {fmtTime(r.created_at)}</div>
        {r.decided_at && (
          <div>
            {r.status === 'rejected' ? 'Rejected' : 'Validated'} by {nm(r.decided_by)} on {fmtTime(r.decided_at)}
          </div>
        )}
        {r.received_at && (
          <div>
            Receipt confirmed by {nm(r.received_by)} on {fmtTime(r.received_at)}
          </div>
        )}
      </div>

      {r.note && <div className="mt-2 text-sm text-slate-600">Note: {r.note}</div>}
      {r.decision_note && (
        <div className="mt-1 text-sm text-slate-600">
          {r.status === 'rejected' || r.status === 'cancelled' ? 'Reason' : 'Store note'}: {r.decision_note}
        </div>
      )}

      {!hideLines && (
        <div className="mt-3">
          {lines.map((l) => (
            <div
              key={l.id}
              className="flex flex-wrap items-baseline justify-between gap-2 border-t border-slate-100 py-1.5 text-sm"
            >
              <span>{(mats[l.material_id] || {}).name || 'Material'}</span>
              <span className="text-slate-700">
                {fmtQty(l.qty_requested, mats[l.material_id])}
                {showApproved && l.qty_approved !== null && Number(l.qty_approved) !== Number(l.qty_requested) && (
                  <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-xs text-amber-800">
                    approved {fmtQty(l.qty_approved, mats[l.material_id])}
                  </span>
                )}
              </span>
            </div>
          ))}
        </div>
      )}

      {children && <div className="mt-3">{children}</div>}

      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="mt-3 text-xs text-blue-600 hover:underline"
      >
        {open ? 'Hide history' : `Show history (${events.length})`}
      </button>
      {open && (
        <ul className="mt-2 space-y-2 border-l-2 border-slate-100 pl-3 text-xs text-slate-600">
          {events.map((e) => {
            const rows = detailRows(e, mats);
            return (
              <li key={e.id}>
                <span className="font-medium">{EVENT_LABEL[e.event_type] || e.event_type}</span> · {nm(e.actor)} ·{' '}
                {fmtTime(e.created_at)}
                {e.note ? <> — {e.note}</> : null}
                {rows.length > 0 && (
                  <ul className="ml-3 mt-0.5 space-y-0.5">
                    {rows.map((t, i) => (
                      <li key={i} className={t.changed ? 'text-amber-800' : 'text-slate-500'}>
                        {t.text}
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}