'use client';

import { useState } from 'react';
import { EVENT_LABEL, STATUS_CLS, STATUS_LABEL, fmtDay, fmtQty, fmtTime, refOf } from '@/lib/requestUi';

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
        <ul className="mt-2 space-y-1 border-l-2 border-slate-100 pl-3 text-xs text-slate-600">
          {events.map((e) => (
            <li key={e.id}>
              <span className="font-medium">{EVENT_LABEL[e.event_type] || e.event_type}</span> · {nm(e.actor)} ·{' '}
              {fmtTime(e.created_at)}
              {e.note ? <> — {e.note}</> : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}