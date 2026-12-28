'use client';

import { useCallback, useEffect, useState } from 'react';
import AppShell from '@/components/AppShell';
import { useAuth } from '@/components/AuthProvider';
import ReturnCard from '@/components/ReturnCard';
import { Spinner, btnCls, btnGhostCls, inputCls, friendlyError } from '@/components/ui';
import { db } from '@/lib/requestUi';
import { loadReturns } from '@/lib/usageUi';

function Decide({ id, onDone }) {
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  async function validate() {
    setBusy(true);
    setMsg('');
    const { error } = await db.rpc('validate_return', { p_return: id, p_note: note || null });
    setBusy(false);
    if (error) return setMsg(friendlyError(error));
    onDone();
  }

  async function reject() {
    setMsg('');
    if (!note.trim()) return setMsg('Please type the reason for rejecting in the note box.');
    setBusy(true);
    const { error } = await db.rpc('reject_return', { p_return: id, p_reason: note });
    setBusy(false);
    if (error) return setMsg(friendlyError(error));
    onDone();
  }

  return (
    <div className="space-y-2">
      <input
        className={inputCls}
        placeholder="Note (required to reject). Check the items physically before validating."
        value={note}
        onChange={(e) => setNote(e.target.value)}
      />
      <div className="flex gap-2">
        <button className={btnCls} disabled={busy} onClick={validate}>
          Validate return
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
  const { session, profile } = useAuth();
  const uid = session.user.id;
  const canDecide = ['owner', 'admin', 'storekeeper'].includes(profile.role);
  const [filter, setFilter] = useState('pending');
  const [bundle, setBundle] = useState(null);
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    try {
      setBundle(await loadReturns(filter));
      setErr('');
    } catch (e) {
      setErr(friendlyError(e));
    }
  }, [filter]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Return approvals</h1>
          <p className="text-sm text-slate-500">
            Validating a return adds the stock back to the store and removes it from the technician's custody.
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
      {bundle && bundle.returns.length === 0 && (
        <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
          Nothing here.
        </div>
      )}
      <div className="space-y-3">
        {bundle &&
          bundle.returns.map((r) => {
            const mine = r.returned_by === uid || r.technician_id === uid;
            return (
              <ReturnCard key={r.id} ret={r} lines={bundle.lines[r.id]} names={bundle.names} mats={bundle.mats}>
                {r.status === 'pending' && canDecide && !mine && <Decide id={r.id} onDone={load} />}
                {r.status === 'pending' && mine && (
                  <div className="text-sm text-slate-500">You cannot validate a return you are part of.</div>
                )}
              </ReturnCard>
            );
          })}
      </div>
    </div>
  );
}

export default function ReturnApprovalsPage() {
  return (
    <AppShell allow={['owner', 'admin', 'storekeeper', 'supervisor']}>
      <Content />
    </AppShell>
  );
}