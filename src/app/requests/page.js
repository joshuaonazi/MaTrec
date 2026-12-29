'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import AppShell from '@/components/AppShell';
import { useAuth } from '@/components/AuthProvider';
import RequestCard from '@/components/RequestCard';
import { btnCls, btnGhostCls, inputCls, Spinner, friendlyError } from '@/components/ui';
import { db, loadBundle, todayLagos } from '@/lib/requestUi';

function Actions({ r, onDone }) {
  const [asking, setAsking] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  async function call(fn, args) {
    setBusy(true);
    setMsg('');
    const { error } = await db.rpc(fn, args);
    setBusy(false);
    if (error) {
      setMsg(friendlyError(error));
      return;
    }
    setAsking(false);
    setReason('');
    onDone();
  }

  const canTopUp = r.status === 'validated' && !r.parent_request_id && todayLagos() <= r.period_end;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {r.status === 'pending' && (
          <>
            <Link href={`/requests/new?edit=${r.id}`} className={btnGhostCls}>
              Change
            </Link>
            <button className={btnGhostCls} onClick={() => setAsking(!asking)}>
              Cancel request
            </button>
          </>
        )}
        {r.status === 'validated' && !r.received_at && (
          <button
            className={btnCls}
            disabled={busy}
            onClick={() => call('confirm_material_receipt', { p_request: r.id })}
          >
            I received these materials
          </button>
        )}
        {canTopUp && (
          <Link href={`/requests/new?topup=${r.id}`} className={btnGhostCls}>
            Add a top-up
          </Link>
        )}
      </div>
      {asking && (
        <div className="flex flex-wrap items-center gap-2">
          <input
            className={inputCls + ' max-w-sm'}
            placeholder="Reason for cancelling"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
          <button
            className={btnCls}
            disabled={busy || !reason.trim()}
            onClick={() => call('cancel_material_request', { p_request: r.id, p_reason: reason })}
          >
            Confirm cancel
          </button>
        </div>
      )}
      {msg && <div className="text-sm text-red-600">{msg}</div>}
    </div>
  );
}

function Content() {
  const { session } = useAuth();
  const uid = session.user.id;
  const [bundle, setBundle] = useState(null);
  const [filter, setFilter] = useState('all');
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    try {
      setBundle(await loadBundle(filter));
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
          <h1 className="text-2xl font-semibold">My requests</h1>
          <p className="text-sm text-slate-500">
            Ask the store for materials for a period. Stock moves to you only after the store validates.
          </p>
        </div>
        <div className="flex gap-2">
          <select className={inputCls + ' !w-auto'} value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="all">All statuses</option>
            <option value="pending">Pending</option>
            <option value="validated">Validated</option>
            <option value="rejected">Rejected</option>
            <option value="cancelled">Cancelled</option>
          </select>
          <Link href="/requests/new" className={btnCls}>
            New request
          </Link>
        </div>
      </div>

      {err && <div className="mb-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">{err}</div>}
      {!bundle && !err && <Spinner />}
      {bundle && bundle.requests.length === 0 && (
        <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
          No requests yet.
        </div>
      )}
      <div className="space-y-3">
        {bundle &&
          bundle.requests.map((r) => {
            const mine = r.requested_by === uid || r.technician_id === uid;
            return (
              <RequestCard
                key={r.id}
                r={r}
                lines={bundle.lines[r.id]}
                events={bundle.events[r.id]}
                names={bundle.names}
                mats={bundle.mats}
              >
                {mine ? (
                  <Actions r={r} onDone={load} />
                ) : (
                  <div className="text-xs text-amber-700">Made under your Praxedo account.</div>
                )}
              </RequestCard>
            );
          })}
      </div>
    </div>
  );
}

export default function MyRequestsPage() {
  return (
    <AppShell allow={['technician', 'helper']}>
      <Content />
    </AppShell>
  );
}