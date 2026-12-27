'use client';

import { useCallback, useEffect, useState } from 'react';
import AppShell from '@/components/AppShell';
import QtyInput from '@/components/QtyInput';
import RequestCard from '@/components/RequestCard';
import { btnCls, btnGhostCls, inputCls, Spinner, friendlyError } from '@/components/ui';
import { db, loadBundle, fmtQty, lineQty, splitQty } from '@/lib/requestUi';

function DecideBox({ r, lines, mats, balances, onDone }) {
  const [vals, setVals] = useState(() =>
    Object.fromEntries(lines.map((l) => [l.id, splitQty(l.qty_requested, mats[l.material_id])]))
  );
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const qtyOf = (l) => lineQty(vals[l.id], mats[l.material_id]);
  const changed = lines.some((l) => Math.abs(qtyOf(l) - Number(l.qty_requested)) > 1e-9);

  async function validate() {
    setMsg('');
    if (changed && !note.trim()) return setMsg('You changed quantities. Please give a reason in the note.');
    setBusy(true);
    const { error } = await db.rpc('validate_material_request', {
      p_request: r.id,
      p_lines: lines.map((l) => ({ material_id: l.material_id, qty: qtyOf(l) })),
      p_note: note || null,
    });
    setBusy(false);
    if (error) return setMsg(friendlyError(error));
    onDone();
  }

  async function reject() {
    setMsg('');
    if (!note.trim()) return setMsg('Please type the reason for rejecting in the note box.');
    setBusy(true);
    const { error } = await db.rpc('reject_material_request', { p_request: r.id, p_reason: note });
    setBusy(false);
    if (error) return setMsg(friendlyError(error));
    onDone();
  }

  return (
    <div className="space-y-3">
      {lines.map((l) => {
        const m = mats[l.material_id];
        const inStore = balances[`${r.warehouse_id}:${l.material_id}`] ?? 0;
        const over = qtyOf(l) > inStore;
        return (
          <div key={l.id} className="rounded-lg border border-slate-100 bg-slate-50 p-3 text-sm">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="font-medium">{m ? m.name : 'Material'}</span>
              <span className="text-xs text-slate-500">
                Requested {fmtQty(l.qty_requested, m)} · In store {fmtQty(inStore, m)}
              </span>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="text-xs text-slate-500">Approve:</span>
              <QtyInput
                material={m}
                packs={vals[l.id].packs}
                loose={vals[l.id].loose}
                onChange={(v) => setVals((s) => ({ ...s, [l.id]: v }))}
              />
            </div>
            {over && <div className="mt-1 text-xs text-red-600">More than is in the store.</div>}
          </div>
        );
      })}

      <input
        className={inputCls}
        placeholder="Note (required if you change a quantity, or to reject)"
        value={note}
        onChange={(e) => setNote(e.target.value)}
      />
      <div className="flex flex-wrap gap-2">
        <button className={btnCls} disabled={busy} onClick={validate}>
          Validate
        </button>
        <button className={btnGhostCls} disabled={busy} onClick={reject}>
          Reject
        </button>
      </div>
      {msg && <div className="text-sm text-red-600">{msg}</div>}
    </div>
  );
}

function Content() {
  const [bundle, setBundle] = useState(null);
  const [balances, setBalances] = useState({});
  const [filter, setFilter] = useState('pending');
  const [me, setMe] = useState({ id: null, role: null });
  const [err, setErr] = useState('');

  useEffect(() => {
    (async () => {
      const { data } = await db.auth.getUser();
      const id = data && data.user ? data.user.id : null;
      if (!id) return;
      const { data: p } = await db.from('profiles').select('role').eq('id', id).single();
      setMe({ id, role: p ? p.role : null });
    })();
  }, []);

  const load = useCallback(async () => {
    try {
      const b = await loadBundle(filter);
      const { data: bal, error } = await db.from('stock_balances').select('warehouse_id, material_id, balance');
      if (error) throw error;
      setBalances(Object.fromEntries((bal || []).map((x) => [`${x.warehouse_id}:${x.material_id}`, Number(x.balance)])));
      setBundle(b);
      setErr('');
    } catch (e) {
      setErr(friendlyError(e));
    }
  }, [filter]);

  useEffect(() => {
    load();
  }, [load]);

  const canDecide = ['owner', 'admin', 'storekeeper'].includes(me.role);

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Approvals</h1>
          <p className="text-sm text-slate-500">
            Technicians' requests. Validating moves the stock from the store into the technician's custody.
          </p>
        </div>
        <select className={inputCls + ' !w-auto'} value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="pending">Pending</option>
          <option value="validated">Validated</option>
          <option value="rejected">Rejected</option>
          <option value="cancelled">Cancelled</option>
          <option value="all">All statuses</option>
        </select>
      </div>

      {err && <div className="mb-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">{err}</div>}
      {!bundle && !err && <Spinner />}
      {bundle && bundle.requests.length === 0 && (
        <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
          Nothing here.
        </div>
      )}

      <div className="space-y-3">
        {bundle &&
          bundle.requests.map((r) => {
            const mine = me.id && (r.requested_by === me.id || r.technician_id === me.id);
            const showDecide = r.status === 'pending' && canDecide && !mine;
            return (
              <RequestCard
                key={r.id}
                r={r}
                lines={bundle.lines[r.id]}
                events={bundle.events[r.id]}
                names={bundle.names}
                mats={bundle.mats}
                hideLines={showDecide}
              >
                {showDecide && (
                  <DecideBox
                    r={r}
                    lines={bundle.lines[r.id] || []}
                    mats={bundle.mats}
                    balances={balances}
                    onDone={load}
                  />
                )}
                {r.status === 'pending' && mine && (
                  <div className="text-sm text-slate-500">You cannot validate a request you are part of.</div>
                )}
              </RequestCard>
            );
          })}
      </div>
    </div>
  );
}

export default function ApprovalsPage() {
  return (
    <AppShell allow={['owner', 'admin', 'storekeeper', 'supervisor']}>
      <Content />
    </AppShell>
  );
}