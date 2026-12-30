'use client';

import { useCallback, useEffect, useState } from 'react';
import AppShell from '@/components/AppShell';
import { useAuth } from '@/components/AuthProvider';
import { supabase } from '@/lib/supabase';
import { Spinner, btnCls, btnGhostCls, inputCls, friendlyError } from '@/components/ui';
import { fmtQty, fmtTime } from '@/lib/requestUi';
import { loadMaterials, loadNames } from '@/lib/usageUi';

const STATUS_CLS = {
  open: 'bg-amber-100 text-amber-800',
  explained: 'bg-blue-100 text-blue-800',
  accepted: 'bg-green-100 text-green-800',
  rejected: 'bg-red-100 text-red-800',
};
const RESOLUTION = { written_off: 'Written off (shortage accepted)', found_extra: 'Extra found (added to custody)' };

function dueText(v) {
  const h = Math.round((new Date(v.due_at) - Date.now()) / 36e5);
  return h >= 0 ? `Explain within ${h} h` : `Overdue by ${-h} h`;
}

function Card({ v, mats, names, roles, me, holder, profile, canResolve, reload }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const m = mats[v.material_id];
  const diff = Number(v.variance);
  const overdue = v.status === 'open' && new Date(v.due_at) < new Date();

  const canExplain =
    v.status === 'open' && v.technician_id === holder && ['technician', 'helper'].includes(profile.role);
  const canReview =
    canResolve &&
    v.technician_id !== me &&
    v.explained_by !== me &&
    (v.status === 'explained' || overdue);
  const byStorekeeper = v.status === 'accepted' && roles[v.reviewed_by] === 'storekeeper';

  async function run(fn, args) {
    setBusy(true);
    setErr('');
    try {
      const { error } = await supabase.rpc(fn, args);
      if (error) throw error;
      setText('');
      await reload();
    } catch (e) {
      setErr(friendlyError(e));
    }
    setBusy(false);
  }

  return (
    <div className={'rounded-xl border bg-white p-4 ' + (byStorekeeper ? 'border-amber-400' : 'border-slate-200')}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="font-medium">
            {(m || {}).name || 'Material'} <span className="font-normal text-slate-500">· {names[v.technician_id] || 'Technician'}</span>
          </div>
          <div className="text-sm text-slate-600">
            Expected {fmtQty(v.expected, m)}, counted {fmtQty(v.counted, m)} →{' '}
            <b className={diff < 0 ? 'text-red-700' : 'text-green-700'}>
              {diff < 0 ? 'Missing ' : 'Extra '}
              {fmtQty(Math.abs(diff), m)}
            </b>
          </div>
          <div className="text-xs text-slate-500">Found {fmtTime(v.created_at)}</div>
        </div>
        <div className="flex flex-col items-end gap-1">
          <span className={'rounded-full px-2 py-0.5 text-xs ' + (STATUS_CLS[v.status] || '')}>{v.status}</span>
          {v.status === 'open' && (
            <span className={'text-xs ' + (overdue ? 'font-medium text-red-700' : 'text-slate-500')}>{dueText(v)}</span>
          )}
          {byStorekeeper && (
            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-800">Approved by a storekeeper</span>
          )}
        </div>
      </div>

      {v.explanation && (
        <div className="mt-3 rounded-lg bg-slate-50 p-3 text-sm">
          <div className="text-xs text-slate-500">
            Explanation by {names[v.explained_by] || 'technician'}, {fmtTime(v.explained_at)}
            {v.explained_late && <span className="ml-2 rounded bg-red-100 px-1.5 text-red-700">late</span>}
          </div>
          {v.explanation}
        </div>
      )}

      {v.reviewed_at && (
        <div className="mt-3 rounded-lg bg-slate-50 p-3 text-sm">
          <div className="text-xs text-slate-500">
            Decided by {names[v.reviewed_by] || 'reviewer'}, {fmtTime(v.reviewed_at)}
            {v.resolution && ` · ${RESOLUTION[v.resolution] || v.resolution}`}
          </div>
          {v.review_note}
        </div>
      )}

      {err && <div className="mt-3 rounded-lg bg-red-50 p-2 text-sm text-red-700">{err}</div>}

      {canExplain && (
        <div className="mt-3">
          <textarea
            className={inputCls}
            rows={3}
            placeholder="What happened to the difference? Be specific."
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <button
            className={btnCls + ' mt-2'}
            disabled={busy || !text.trim()}
            onClick={() => run('explain_variance', { p_variance: v.id, p_text: text.trim() })}
          >
            Send explanation
          </button>
        </div>
      )}

      {canReview && (
        <div className="mt-3">
          <textarea
            className={inputCls}
            rows={2}
            placeholder="Your decision note (required)"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <div className="mt-2 flex gap-2">
            <button
              className={btnCls}
              disabled={busy || !text.trim()}
              onClick={() => run('resolve_variance', { p_variance: v.id, p_accept: true, p_note: text.trim() })}
            >
              {diff < 0 ? 'Accept and write off' : 'Accept extra'}
            </button>
            <button
              className={btnGhostCls}
              disabled={busy || !text.trim()}
              onClick={() => run('resolve_variance', { p_variance: v.id, p_accept: false, p_note: text.trim() })}
            >
              Reject
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function Content() {
  const { session, profile } = useAuth();
  const me = session.user.id;
  const holder = profile.role === 'helper' ? profile.sponsor_id : me;
  const [items, setItems] = useState(null);
  const [mats, setMats] = useState({});
  const [names, setNames] = useState({});
  const [roles, setRoles] = useState({});
  const [canResolve, setCanResolve] = useState(false);
  const [tab, setTab] = useState('action');
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    try {
      const [v, m, n, c, p] = await Promise.all([
        supabase.from('variances').select('*').order('created_at', { ascending: false }).limit(200),
        loadMaterials(),
        loadNames(),
        supabase.rpc('_can_write_off'),
        supabase.from('profiles').select('id, role'),
      ]);
      if (v.error) throw v.error;
      setItems(v.data || []);
      setMats(m);
      setNames(n);
      setCanResolve(!c.error && c.data === true);
      setRoles(Object.fromEntries(((!p.error && p.data) || []).map((x) => [x.id, x.role])));
    } catch (e) {
      setErr(friendlyError(e));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const shown = (items || []).filter((v) => {
    if (tab === 'action') return v.status === 'open' || v.status === 'explained';
    if (tab === 'writeoffs') return v.status === 'accepted' && Number(v.variance) < 0;
    return true;
  });

  const tabs = [
    ['action', 'Needs action'],
    ['writeoffs', 'Write-offs'],
    ['all', 'All'],
  ];

  return (
    <div>
      <h1 className="text-2xl font-semibold">Variances</h1>
      <p className="mb-4 text-sm text-slate-500">
        Differences found between a physical count and the records. The technician explains within 24 hours, then
        someone who is allowed to write off decides.
      </p>
      <div className="mb-4 flex gap-2">
        {tabs.map(([k, label]) => (
          <button key={k} className={tab === k ? btnCls : btnGhostCls} onClick={() => setTab(k)}>
            {label}
          </button>
        ))}
      </div>
      {err && <div className="mb-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">{err}</div>}
      {!items && !err && <Spinner />}
      {items && shown.length === 0 && (
        <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
          Nothing here.
        </div>
      )}
      <div className="space-y-3">
        {shown.map((v) => (
          <Card
            key={v.id}
            v={v}
            mats={mats}
            names={names}
            roles={roles}
            me={me}
            holder={holder}
            profile={profile}
            canResolve={canResolve}
            reload={load}
          />
        ))}
      </div>
    </div>
  );
}

export default function VariancesPage() {
  return (
    <AppShell allow={['owner', 'admin', 'storekeeper', 'supervisor', 'technician', 'helper']}>
      <Content />
    </AppShell>
  );
}