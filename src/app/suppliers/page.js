'use client';

import { useCallback, useEffect, useState } from 'react';
import AppShell from '@/components/AppShell';
import { useAuth } from '@/components/AuthProvider';
import { supabase } from '@/lib/supabase';
import { Field, inputCls, btnCls, btnGhostCls, friendlyError } from '@/components/ui';

const EMPTY = {
  name: '', country: '', city: '', address: '',
  contact_person: '', phone: '', email: '', notes: '', is_active: true,
};

function SupplierForm({ initial, onDone, onCancel }) {
  const { profile } = useAuth();
  const isNew = !initial.id;
  const [d, setD] = useState(
    Object.fromEntries(Object.keys(EMPTY).map((k) => [k, initial[k] ?? EMPTY[k]]))
  );
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (k) => (e) => setD({ ...d, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const clean = (v) => (v.trim() === '' ? null : v.trim());

  async function save(e) {
    e.preventDefault();
    setError('');
    if (!d.name.trim()) return setError('Please enter the supplier name.');
    const row = {
      name: d.name.trim(),
      country: clean(d.country),
      city: clean(d.city),
      address: clean(d.address),
      contact_person: clean(d.contact_person),
      phone: clean(d.phone),
      email: clean(d.email),
      notes: clean(d.notes),
      is_active: d.is_active,
    };
    setBusy(true);
    const { error } = isNew
      ? await supabase.from('suppliers').insert({ ...row, company_id: profile.company_id })
      : await supabase.from('suppliers').update(row).eq('id', initial.id);
    setBusy(false);
    if (error) return setError(friendlyError(error));
    onDone();
  }

  return (
    <form onSubmit={save} className="rounded-xl border border-blue-200 bg-white p-4">
      <h2 className="mb-3 font-medium">{isNew ? 'Add a supplier' : `Edit ${initial.name}`}</h2>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Field label="Supplier name *"><input className={inputCls} value={d.name} onChange={set('name')} /></Field>
        <Field label="Country"><input className={inputCls} value={d.country} onChange={set('country')} /></Field>
        <Field label="City"><input className={inputCls} value={d.city} onChange={set('city')} /></Field>
        <Field label="Address"><input className={inputCls} value={d.address} onChange={set('address')} /></Field>
        <Field label="Contact person"><input className={inputCls} value={d.contact_person} onChange={set('contact_person')} /></Field>
        <Field label="Phone"><input className={inputCls} value={d.phone} onChange={set('phone')} /></Field>
        <Field label="Email"><input className={inputCls} type="email" value={d.email} onChange={set('email')} /></Field>
        <Field label="Notes"><input className={inputCls} value={d.notes} onChange={set('notes')} /></Field>
        <Field label="Status">
          <label className="flex items-center gap-2 py-2">
            <input type="checkbox" checked={d.is_active} onChange={set('is_active')} />
            <span className="text-slate-600">Active</span>
          </label>
        </Field>
      </div>
      <div className="mt-4 flex items-center gap-3">
        <button className={btnCls} disabled={busy}>{busy ? 'Saving…' : 'Save supplier'}</button>
        <button type="button" className={btnGhostCls} onClick={onCancel}>Cancel</button>
        {error && <span className="text-sm text-red-600">{error}</span>}
      </div>
    </form>
  );
}

function SuppliersBody() {
  const { profile } = useAuth();
  const canManage = ['owner', 'admin', 'storekeeper'].includes(profile.role);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null);
  const [q, setQ] = useState('');
  const [showInactive, setShowInactive] = useState(false);

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('suppliers').select('*').order('name');
    if (error) setError(friendlyError(error));
    else setRows(data);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return <p className="text-slate-500">Loading…</p>;
  if (error) return <p className="text-red-600">{error}</p>;

  const shown = rows.filter(
    (r) =>
      (showInactive || r.is_active) &&
      (q === '' || `${r.name} ${r.city || ''} ${r.country || ''}`.toLowerCase().includes(q.toLowerCase()))
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Suppliers</h1>
          <p className="text-sm text-slate-500">Who supplies your materials, and from where. Any country.</p>
        </div>
        {canManage && !editing && (
          <button className={btnCls} onClick={() => setEditing({})}>Add supplier</button>
        )}
      </div>

      {editing && (
        <SupplierForm
          key={editing.id || 'new'}
          initial={editing}
          onCancel={() => setEditing(null)}
          onDone={() => {
            setEditing(null);
            load();
          }}
        />
      )}

      <div className="flex flex-wrap items-center gap-3">
        <input className={inputCls + ' max-w-xs'} placeholder="Search name, city or country" value={q} onChange={(e) => setQ(e.target.value)} />
        <label className="flex items-center gap-2 text-sm text-slate-600">
          <input type="checkbox" checked={showInactive} onChange={(e) => setShowInactive(e.target.checked)} />
          Show inactive
        </label>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-slate-500">
            <tr>
              <th className="px-4 py-2 font-medium">Supplier</th>
              <th className="px-4 py-2 font-medium">Location</th>
              <th className="px-4 py-2 font-medium">Contact</th>
              <th className="px-4 py-2 font-medium">Status</th>
              <th className="px-4 py-2" />
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r.id} className="border-t border-slate-100 align-top">
                <td className="px-4 py-2 font-medium">{r.name}</td>
                <td className="px-4 py-2 text-slate-600">{[r.city, r.country].filter(Boolean).join(', ') || '—'}</td>
                <td className="px-4 py-2 text-slate-600">
                  {[r.contact_person, r.phone, r.email].filter(Boolean).join(' · ') || '—'}
                </td>
                <td className="px-4 py-2">
                  <span className={'rounded-full px-2 py-0.5 text-xs ' + (r.is_active ? 'bg-green-100 text-green-800' : 'bg-slate-100 text-slate-600')}>
                    {r.is_active ? 'Active' : 'Inactive'}
                  </span>
                </td>
                <td className="px-4 py-2 text-right">
                  {canManage && <button className={btnGhostCls} onClick={() => setEditing(r)}>Edit</button>}
                </td>
              </tr>
            ))}
            {shown.length === 0 && (
              <tr><td colSpan={5} className="px-4 py-6 text-center text-slate-500">No suppliers yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function SuppliersPage() {
  return (
    <AppShell allow={['owner', 'admin', 'storekeeper', 'supervisor']}>
      <SuppliersBody />
    </AppShell>
  );
}