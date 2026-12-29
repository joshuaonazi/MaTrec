'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import AppShell from '@/components/AppShell';
import { useAuth } from '@/components/AuthProvider';
import QtyInput from '@/components/QtyInput';
import { Field, inputCls, btnCls, btnGhostCls, Spinner, friendlyError } from '@/components/ui';
import { db, todayLagos, addDays, lineQty, splitQty, fmtDay, refOf } from '@/lib/requestUi';

let keySeq = 0;
const blank = () => ({ key: ++keySeq, material_id: '', packs: '', loose: '' });

function Form() {
  const router = useRouter();
  const { session, profile } = useAuth();
  const uid = session.user.id;
  const [ready, setReady] = useState(false);
  const [mats, setMats] = useState([]);
  const [techs, setTechs] = useState([]);
  const [maxDays, setMaxDays] = useState(7);
  const [mode, setMode] = useState('new'); // new | topup | edit
  const [ref, setRef] = useState(null);
  const [start, setStart] = useState(todayLagos());
  const [end, setEnd] = useState('');
  const [note, setNote] = useState('');
  const [reason, setReason] = useState('');
  const [wu, setWu] = useState(profile.works_under_id || '');
  const [lines, setLines] = useState([blank()]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const sp = new URLSearchParams(window.location.search);
        const topup = sp.get('topup');
        const edit = sp.get('edit');
        const [m, s, t] = await Promise.all([
          db
            .from('materials')
            .select('id, name, code, base_unit, pack_name, pack_size, is_active')
            .eq('is_active', true)
            .order('name'),
          db.from('settings').select('max_holding_days').maybeSingle(),
          db.from('technician_names').select('id, full_name').order('full_name'),
        ]);
        if (m.error) throw m.error;
        const list = m.data || [];
        setMats(list);
        setTechs(t.data || []);
        const max = (s.data && s.data.max_holding_days) || 7;
        setMaxDays(max);
        setEnd(addDays(todayLagos(), Math.min(7, max) - 1));

        const refId = topup || edit;
        if (refId) {
          const { data: r, error } = await db.from('material_requests').select('*').eq('id', refId).single();
          if (error) throw error;
          setRef(r);
          setWu(r.worked_under_id || '');
          if (edit) {
            const { data: ls } = await db.from('material_request_lines').select('*').eq('request_id', edit);
            const byId = Object.fromEntries(list.map((x) => [x.id, x]));
            setMode('edit');
            setStart(r.period_start);
            setEnd(r.period_end);
            setNote(r.note || '');
            setLines(
              (ls || []).map((l) => ({
                key: ++keySeq,
                material_id: l.material_id,
                ...splitQty(l.qty_requested, byId[l.material_id]),
              }))
            );
          } else {
            setMode('topup');
          }
        }
      } catch (e) {
        setErr(friendlyError(e));
      }
      setReady(true);
    })();
  }, []);

  const byId = Object.fromEntries(mats.map((x) => [x.id, x]));
  const datesLocked = mode === 'topup' || (mode === 'edit' && ref && ref.parent_request_id);
  const days = start && end ? Math.round((new Date(end) - new Date(start)) / 86400000) + 1 : 0;

  function setLine(key, patch) {
    setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  }

  async function submit(e) {
    e.preventDefault();
    setErr('');
    const used = lines.filter((l) => l.material_id);
    const payload = used.map((l) => ({ material_id: l.material_id, qty: lineQty(l, byId[l.material_id]) }));
    if (!payload.length) return setErr('Add at least one material.');
    if (payload.some((p) => !(p.qty > 0))) return setErr('Enter a quantity for every material.');
    if (mode === 'edit' && !reason.trim()) return setErr('Please give a reason for the change.');

    setBusy(true);
    let res;
    if (mode === 'edit') {
      res = await db.rpc('amend_material_request', {
        p_request: ref.id,
        p_lines: payload,
        p_start: start,
        p_end: end,
        p_note: note || null,
        p_reason: reason,
      });
      if (!res.error && wu !== (ref.worked_under_id || '')) {
        res = await db.rpc('set_request_worked_under', { p_request: ref.id, p_user: wu || null });
      }
    } else {
      res = await db.rpc('create_material_request', {
        p_lines: payload,
        p_start: mode === 'topup' ? todayLagos() : start,
        p_end: mode === 'topup' ? ref.period_end : end,
        p_note: note || null,
        p_parent: mode === 'topup' ? ref.id : null,
      });
      if (!res.error && res.data && wu !== (profile.works_under_id || '')) {
        res = await db.rpc('set_request_worked_under', { p_request: res.data, p_user: wu || null });
      }
    }
    setBusy(false);
    if (res.error) return setErr(friendlyError(res.error));
    router.push('/requests');
  }

  if (!ready) return <Spinner />;

  const title = mode === 'topup' ? 'Add a top-up' : mode === 'edit' ? 'Change request' : 'New request';

  return (
    <form onSubmit={submit} className="max-w-2xl space-y-4">
      <div>
        <h1 className="text-2xl font-semibold">{title}</h1>
        {mode === 'topup' && ref && (
          <p className="text-sm text-slate-500">
            Extra materials for {refOf(ref.id)}. It starts today and ends with the original period (
            {fmtDay(ref.period_end)}).
          </p>
        )}
        {mode === 'new' && (
          <p className="text-sm text-slate-500">A request can cover up to {maxDays} days.</p>
        )}
      </div>

      {err && <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{err}</div>}

      {mode !== 'topup' && (
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="From">
            <input
              type="date"
              className={inputCls}
              value={start}
              disabled={datesLocked}
              min={todayLagos()}
              onChange={(e) => setStart(e.target.value)}
              required
            />
          </Field>
          <Field label="Until" hint={days > 0 ? `${days} day${days === 1 ? '' : 's'}` : ''}>
            <input
              type="date"
              className={inputCls}
              value={end}
              disabled={datesLocked}
              min={start}
              onChange={(e) => setEnd(e.target.value)}
              required
            />
          </Field>
        </div>
      )}

      <Field
        label="Praxedo account used"
        hint="Choose a technician only if you will work under that technician's Praxedo account. They will see this request."
      >
        <select className={inputCls} value={wu} onChange={(e) => setWu(e.target.value)}>
          <option value="">My own account</option>
          {techs
            .filter((t) => t.id !== uid)
            .map((t) => (
              <option key={t.id} value={t.id}>
                {t.full_name}
              </option>
            ))}
        </select>
      </Field>

      <div className="space-y-3">
        <div className="text-sm font-medium text-slate-700">Materials</div>
        {lines.map((l) => {
          const chosen = new Set(lines.filter((x) => x.key !== l.key).map((x) => x.material_id));
          return (
            <div key={l.key} className="rounded-lg border border-slate-200 bg-white p-3">
              <div className="flex flex-wrap items-center gap-3">
                <select
                  className={inputCls + ' !w-64'}
                  value={l.material_id}
                  onChange={(e) => setLine(l.key, { material_id: e.target.value, packs: '', loose: '' })}
                >
                  <option value="">Choose material…</option>
                  {mats
                    .filter((m) => !chosen.has(m.id))
                    .map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                </select>
                {l.material_id && (
                  <QtyInput
                    material={byId[l.material_id]}
                    packs={l.packs}
                    loose={l.loose}
                    onChange={(v) => setLine(l.key, v)}
                  />
                )}
                {lines.length > 1 && (
                  <button
                    type="button"
                    className="text-sm text-red-600 hover:underline"
                    onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))}
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>
          );
        })}
        <button type="button" className={btnGhostCls} onClick={() => setLines((ls) => [...ls, blank()])}>
          Add another material
        </button>
      </div>

      <Field label="Note (optional)" hint="For example the site or job this is for.">
        <input className={inputCls} value={note} onChange={(e) => setNote(e.target.value)} />
      </Field>

      {mode === 'edit' && (
        <Field label="Reason for the change" hint="This is recorded in the request history.">
          <input className={inputCls} value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
      )}

      <div className="flex gap-2">
        <button className={btnCls} disabled={busy}>
          {busy ? 'Saving…' : mode === 'edit' ? 'Save changes' : 'Send request'}
        </button>
        <Link href="/requests" className={btnGhostCls}>
          Back
        </Link>
      </div>
    </form>
  );
}

export default function NewRequestPage() {
  return (
    <AppShell allow={['technician', 'helper']}>
      <Form />
    </AppShell>
  );
}