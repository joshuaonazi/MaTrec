'use client';

import { useState } from 'react';
import { btnCls, inputCls, friendlyError } from '@/components/ui';
import { db, fmtDay, fmtQty, fmtTime } from '@/lib/requestUi';

export function CancelReport({ id, onDone }) {
  const [asking, setAsking] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  async function go() {
    setBusy(true);
    setMsg('');
    const { error } = await db.rpc('cancel_usage_report', { p_report: id, p_reason: reason });
    setBusy(false);
    if (error) return setMsg(friendlyError(error));
    onDone();
  }

  if (!asking) {
    return (
      <button className="text-sm text-red-600 hover:underline" onClick={() => setAsking(true)}>
        Cancel this report
      </button>
    );
  }
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <input
          className={inputCls + ' max-w-sm'}
          placeholder="Reason for cancelling"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
        <button className={btnCls} disabled={busy || !reason.trim()} onClick={go}>
          Confirm cancel
        </button>
      </div>
      {msg && <div className="text-sm text-red-600">{msg}</div>}
    </div>
  );
}

export default function ReportCard({ rep, lines = [], names, mats, children }) {
  const nm = (id) => (id ? names[id] || 'Unknown' : '');
  const cancelled = rep.status === 'cancelled';
  return (
    <div className={'rounded-xl border border-slate-200 bg-white p-4 shadow-sm ' + (cancelled ? 'opacity-75' : '')}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium">Usage report · {fmtDay(rep.report_date)}</span>
        {cancelled && (
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">cancelled</span>
        )}
        {rep.is_late && (
          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-800">late</span>
        )}
      </div>

      <div className="mt-1 space-y-0.5 text-xs text-slate-500">
        <div>Technician (holds the materials): {nm(rep.technician_id)}</div>
        {rep.reported_by !== rep.technician_id && <div>Reported by helper {nm(rep.reported_by)}</div>}
        {rep.worked_under_id && <div>Worked under the Praxedo account of: {nm(rep.worked_under_id)}</div>}
        <div>Submitted on {fmtTime(rep.created_at)}</div>
        {cancelled && (
          <div>
            Cancelled by {nm(rep.cancelled_by)} on {fmtTime(rep.cancelled_at)} — {rep.cancel_reason}
          </div>
        )}
      </div>

      {rep.note && <div className="mt-2 text-sm text-slate-600">Note: {rep.note}</div>}

      <div className="mt-3">
        {lines.map((l) => {
          const m = mats[l.material_id];
          return (
            <div key={l.id} className="border-t border-slate-100 py-1.5 text-sm">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span>{m ? m.name : 'Material'}</span>
                <span className="text-slate-700">
                  {Number(l.qty_used) > 0 && <>Used {fmtQty(l.qty_used, m)}</>}
                  {Number(l.qty_damaged) > 0 && (
                    <span className="ml-2 rounded bg-red-100 px-1.5 py-0.5 text-xs text-red-800">
                      Damaged {fmtQty(l.qty_damaged, m)}
                    </span>
                  )}
                </span>
              </div>
              {l.damage_note && <div className="text-xs text-slate-500">Damage: {l.damage_note}</div>}
            </div>
          );
        })}
      </div>

      {children && <div className="mt-3">{children}</div>}
    </div>
  );
}