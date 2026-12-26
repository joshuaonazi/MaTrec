'use client';

import { useCallback, useEffect, useState } from 'react';
import AppShell from '@/components/AppShell';
import { useAuth } from '@/components/AuthProvider';
import { supabase } from '@/lib/supabase';
import { inputCls, btnCls, btnGhostCls, friendlyError } from '@/components/ui';

const LISTS = [
  {
    table: 'categories',
    label: 'Material categories',
    hint: 'Group your materials, for example OSP, ISP, Cables, Connectors.',
    manage: ['owner', 'admin', 'storekeeper'],
  },
  {
    table: 'teams',
    label: 'Teams',
    hint: 'Label technicians by team, for example OSP team, ISP team. Assign people on the People page.',
    manage: ['owner', 'admin'],
  },
  {
    table: 'kit_types',
    label: 'Kit types',
    hint: 'Items issued to a person and returned when they leave, for example Helmet, Boots.',
    manage: ['owner', 'admin', 'storekeeper'],
    extra: 'needs_size',
  },
  {
    table: 'warehouses',
    label: 'Warehouses',
    hint: 'Your stores. One was created for you; add more when you need them.',
    manage: ['owner', 'admin'],
    extra: 'location',
  },
];

function draftOf(item, extra) {
  const d = { name: item.name, is_active: item.is_active };
  if (extra === 'location') d.location = item.location || '';
  if (extra === 'needs_size') d.needs_size = item.needs_size;
  return d;
}

function ItemRow({ table, item, extra, canManage, onSaved }) {
  const [d, setD] = useState(draftOf(item, extra));
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setD(draftOf(item, extra));
  }, [item, extra]);

  const dirty = JSON.stringify(d) !== JSON.stringify(draftOf(item, extra));
  const set = (k) => (e) => {
    setMsg(null);
    setD({ ...d, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  };

  async function save() {
    if (!d.name.trim()) return setMsg({ ok: false, text: 'Name cannot be empty.' });
    setBusy(true);
    const patch = { ...d, name: d.name.trim() };
    if (extra === 'location') patch.location = d.location.trim() || null;
    const { error } = await supabase.from(table).update(patch).eq('id', item.id);
    setBusy(false);
    if (error) setMsg({ ok: false, text: friendlyError(error) });
    else {
      setMsg({ ok: true, text: 'Saved' });
      onSaved();
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-3 border-t border-slate-100 py-3">
      <input className={inputCls + ' max-w-xs'} value={d.name} onChange={set('name')} disabled={!canManage} />
      {extra === 'location' && (
        <input className={inputCls + ' max-w-xs'} placeholder="Location" value={d.location} onChange={set('location')} disabled={!canManage} />
      )}
      {extra === 'needs_size' && (
        <label className="flex items-center gap-2 text-sm text-slate-600">
          <input type="checkbox" checked={d.needs_size} onChange={set('needs_size')} disabled={!canManage} />
          Has sizes
        </label>
      )}
      <label className="flex items-center gap-2 text-sm text-slate-600">
        <input type="checkbox" checked={d.is_active} onChange={set('is_active')} disabled={!canManage} />
        Active
      </label>
      {canManage && (
        <button className={btnCls} onClick={save} disabled={!dirty || busy}>
          {busy ? 'Saving…' : 'Save'}
        </button>
      )}
      {msg && <span className={'text-sm ' + (msg.ok ? 'text-green-600' : 'text-red-600')}>{msg.text}</span>}
    </div>
  );
}

function AddForm({ cfg, onAdded }) {
  const { profile } = useAuth();
  const [name, setName] = useState('');
  const [extraVal, setExtraVal] = useState(cfg.extra === 'needs_size' ? true : '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function add(e) {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    setError('');
    const row = { company_id: profile.company_id, name: name.trim() };
    if (cfg.extra === 'location') row.location = String(extraVal).trim() || null;
    if (cfg.extra === 'needs_size') row.needs_size = !!extraVal;
    const { error } = await supabase.from(cfg.table).insert(row);
    setBusy(false);
    if (error) return setError(friendlyError(error));
    setName('');
    if (cfg.extra === 'location') setExtraVal('');
    onAdded();
  }

  return (
    <form onSubmit={add} className="flex flex-wrap items-center gap-3">
      <input className={inputCls + ' max-w-xs'} placeholder="New name" value={name} onChange={(e) => setName(e.target.value)} />
      {cfg.extra === 'location' && (
        <input className={inputCls + ' max-w-xs'} placeholder="Location (optional)" value={extraVal} onChange={(e) => setExtraVal(e.target.value)} />
      )}
      {cfg.extra === 'needs_size' && (
        <label className="flex items-center gap-2 text-sm text-slate-600">
          <input type="checkbox" checked={!!extraVal} onChange={(e) => setExtraVal(e.target.checked)} />
          Has sizes
        </label>
      )}
      <button className={btnCls} disabled={busy || !name.trim()}>{busy ? 'Adding…' : 'Add'}</button>
      {error && <span className="text-sm text-red-600">{error}</span>}
    </form>
  );
}

function ListPanel({ cfg }) {
  const { profile } = useAuth();
  const canManage = cfg.manage.includes(profile.role);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const { data, error } = await supabase.from(cfg.table).select('*').order('name');
    if (error) setError(friendlyError(error));
    else setItems(data);
    setLoading(false);
  }, [cfg.table]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return <p className="text-slate-500">Loading…</p>;
  if (error) return <p className="text-red-600">{error}</p>;

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <p className="mb-3 text-sm text-slate-500">{cfg.hint}</p>
      {canManage ? (
        <AddForm cfg={cfg} onAdded={load} />
      ) : (
        <p className="text-sm text-amber-700">You can view this list but not change it.</p>
      )}
      <div className="mt-4">
        {items.length === 0 && <p className="border-t border-slate-100 py-3 text-sm text-slate-500">Nothing here yet.</p>}
        {items.map((it) => (
          <ItemRow key={it.id} table={cfg.table} item={it} extra={cfg.extra} canManage={canManage} onSaved={load} />
        ))}
      </div>
    </div>
  );
}

function ListsBody() {
  const [active, setActive] = useState(LISTS[0].table);
  const cfg = LISTS.find((l) => l.table === active);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold">Setup lists</h1>
        <p className="text-sm text-slate-500">Your company decides what goes in each list. Items are made inactive, never deleted, so history stays intact.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {LISTS.map((l) => (
          <button
            key={l.table}
            onClick={() => setActive(l.table)}
            className={l.table === active ? 'rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white' : btnGhostCls}
          >
            {l.label}
          </button>
        ))}
      </div>
      <ListPanel key={cfg.table} cfg={cfg} />
    </div>
  );
}

export default function ListsPage() {
  return (
    <AppShell allow={['owner', 'admin', 'storekeeper']}>
      <ListsBody />
    </AppShell>
  );
}