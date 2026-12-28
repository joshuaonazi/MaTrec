'use client';

import { STATUS_CLS, STATUS_LABEL, fmtQty, fmtTime, refOf } from '@/lib/requestUi';

export default function ReturnCard({ ret, lines = [], names, mats, children }) {
  const nm = (id) => (id ? names[id] || 'Unknown' : '');
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium">Return {refOf(ret.id)}</span>
        <span className={`rounded-full px-2 py-0.5 text-xs ${STATUS_CLS[ret.status] || ''}`}>
          {STATUS_LABEL[ret.status] || ret.status}
        </span>
      </div>
      <div className="mt-1 space-y-0.5 text-xs text-slate-500">
        <div>Technician: {nm(ret.technician_id)}</div>
        {ret.returned_by !== ret.technician_id && <div>Brought by helper {nm(ret.returned_by)}</div>}
        <div>Returned on {fmtTime(ret.created_at)}</div>
        {ret.decided_at && (
          <div>
            {ret.status === 'rejected' ? 'Rejected' : 'Validated'} by {nm(ret.decided_by)} on {fmtTime(ret.decided_at)}
          </div>
        )}
      </div>
      {ret.note && <div className="mt-2 text-sm text-slate-600">Note: {ret.note}</div>}
      {ret.decision_note && (
        <div className="mt-1 text-sm text-slate-600">
          {ret.status === 'validated' ? 'Store note' : 'Reason'}: {ret.decision_note}
        </div>
      )}
      <div className="mt-3">
        {lines.map((l) => (
          <div
            key={l.id}
            className="flex flex-wrap items-baseline justify-between gap-2 border-t border-slate-100 py-1.5 text-sm"
          >
            <span>{(mats[l.material_id] || {}).name || 'Material'}</span>
            <span className="text-slate-700">{fmtQty(l.quantity, mats[l.material_id])}</span>
          </div>
        ))}
      </div>
      {children && <div className="mt-3">{children}</div>}
    </div>
  );
}