'use client';

import { useCallback, useEffect, useState } from 'react';
import AppShell from '@/components/AppShell';
import { useAuth } from '@/components/AuthProvider';
import QtyInput from '@/components/QtyInput';
import ReturnCard from '@/components/ReturnCard';
import { Field, Spinner, btnCls, btnGhostCls, inputCls, friendlyError } from '@/components/ui';
import { db, fmtQty, lineQty } from '@/lib/requestUi';
import { loadCustody, loadMaterials, loadReturns } from '@/lib/usageUi';

const EMPTY = { packs: '', loose: '' };

function CancelReturn({ id, onDone }) {
  const [asking, setAsking] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  async function go() {
    setBusy(true);
    setMsg('');
    const { error } = await db.rpc('cancel_return', { p_return: id, p_reason: reason });
    setBusy(false);
    if (error) return setMsg(friendlyError(error));
    onDone();
  }

  if (!asking) {
    return (
      <button className={btnGhostCls} onClick={() => setAsking(true)}>
        Cancel return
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

function Content() {
  const { session, profile } = useAuth();
  const uid = session.user.id;
  const holder = profile.role === 'helper' ? profile.sponsor_id : uid;

  const [ready, setReady] = useState(false);
  const [held, setHeld] = useState([]);
  const [mats, setMats] = useState({});
  const [bundle, setBundle] = useState(null);
  const [vals, setVals] = useState({});
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  const load = useCallback(async () => {
    try {
      if (!holder) throw new Error('Your account has no sponsor technician yet. Ask an admin to set one.');
      const [h, m, b] = await Promise.all([loadCustody(holder), loadMaterials(), loadReturns('all')]);
      setHeld(h);
      setMats(m);
      setBundle(b);
    } catch (e) {
      setErr(friendlyError(e));
    }
    setReady(true);
  }, [holder]);

  useEffect(() => {
    load();
  }, [load]);

  async function submit(e) {
    e.preventDefault();
    setErr('');
    setMsg('');
    const lines = [];
    for (const h of held) {
      const v = vals[h.material_id];
      if (!v) continue;
      const m = mats[h.material_id];
      const q = lineQty(v, m);
      if (q <= 0) continue;
      if (q > h.balance) return setErr(`You hold only ${fmtQty(h.balance, m)} of ${m.name}.`);
      lines.push({ material_id: h.material_id, qty: q });
    }
    if (!lines.length) return setErr('Enter the quantity you are returning.');

    setBusy(true);
    const { error } = await db.rpc('create_return', { p_lines: lines, p_note: note || null });
    setBusy(false);
    if (error) return setErr(friendlyError(error));
    setVals({});
    setNote('');
    setMsg('Return sent. The store must validate it before the stock is added back.');
    load();
  }

  if (!ready) return <Spinner />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Return materials</h1>
        <p className="text-sm text-slate-500">
          Hand unused, usable materials back to the store. They leave your custody only after the store validates.
        </p>
      </div>

      {err && <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{err}</div>}
      {msg && <div className="rounded-lg bg-green-50 p-3 text-sm text-green-700">{msg}</div>}

      {held.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
          You are not holding any materials to return.
        </div>
      ) : (
        <form onSubmit={submit} className="max-w-2xl space-y-4">
          <div className="space-y-3">
            {held.map((h) => {
              const m = mats[h.material_id];
              const v = vals[h.material_id] || EMPTY;
              return (
                <div key={h.material_id} className="rounded-lg border border-slate-200 bg-white p-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="font-medium">{m ? m.name : 'Material'}</span>
                    <span className="text-xs text-slate-500">You hold {fmtQty(h.balance, m)}</span>
                  </div>
                  <div className="mt-2">
                    <div className="mb-1 text-xs text-slate-500">Returning</div>
                    <QtyInput
                      material={m}
                      packs={v.packs}
                      loose={v.loose}
                      onChange={(q) => setVals((s) => ({ ...s, [h.material_id]: q }))}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          <Field label="Note (optional)">
            <input className={inputCls} value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
          <button className={btnCls} disabled={busy}>
            {busy ? 'Sending…' : 'Send return'}
          </button>
        </form>
      )}

      <div>
        <h2 className="mb-3 text-lg font-semibold">My returns</h2>
        {bundle && bundle.returns.length === 0 && (
          <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
            No returns yet.
          </div>
        )}
        <div className="space-y-3">
          {bundle &&
            bundle.returns.map((r) => (
              <ReturnCard key={r.id} ret={r} lines={bundle.lines[r.id]} names={bundle.names} mats={bundle.mats}>
                {r.status === 'pending' && <CancelReturn id={r.id} onDone={load} />}
              </ReturnCard>
            ))}
        </div>
      </div>
    </div>
  );
}

export default function ReturnsPage() {
  return (
    <AppShell allow={['technician', 'helper']}>
      <Content />
    </AppShell>
  );
}