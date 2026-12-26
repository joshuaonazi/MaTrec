'use client';

import { useCallback, useEffect, useState } from 'react';
import AppShell from '@/components/AppShell';
import { useAuth } from '@/components/AuthProvider';
import { supabase } from '@/lib/supabase';
import { Field, inputCls, btnCls, btnGhostCls, friendlyError } from '@/components/ui';

const EMPTY = {
  name: '', code: '', category_id: '', base_unit: '',
  pack_name: '', pack_size: '',
  low_stock_level: '', critical_stock_level: '',
  damage_warning_pct: '', damage_critical_pct: '',
  default_supplier_id: '', is_active: true,
};

function toForm(m) {
  return Object.fromEntries(Object.keys(EMPTY).map((k) => [k, m[k] ?? EMPTY[k]]));
}

function build(d) {
  const num = (v) => (v === '' || v === null ? null : Number(v));
  const row = {
    name: d.name.trim(),
    code: d.code.trim() || null,
    category_id: d.category_id || null,
    base_unit: d.base_unit.trim(),
    pack_name: d.pack_name.trim() || null,
    pack_size: num(d.pack_size),
    low_stock_level: num(d.low_stock_level),
    critical_stock_level: num(d.critical_stock_level),
    damage_warning_pct: num(d.damage_warning_pct),
    damage_critical_pct: num(d.damage_critical_pct),
    default_supplier_id: d.default_supplier_id || null,
    is_active: d.is_active,
  };
  if (!row.name) return { error: 'Please enter the material name.' };
  if (!row.base_unit) return { error: 'Please enter the unit (for example pcs, m, kg).' };

  const nums = [row.pack_size, row.low_stock_level, row.critical_stock_level, row.damage_warning_pct, row.damage_critical_pct];
  if (nums.some((n) => n !== null && (!Number.isFinite(n) || n < 0)))
    return { error: 'Numbers must be valid and not negative.' };
  if ((row.pack_name === null) !== (row.pack_size === null))
    return { error: 'Enter both the pack name and the pack size, or leave both empty.' };
  if (row.pack_size !== null && row.pack_size <= 0) return { error: 'Pack size must be more than zero.' };
  if (row.low_stock_level !== null && row.critical_stock_level !== null && row.critical_stock_level > row.low_stock_level)
    return { error: 'The critical level must not be higher than the low level.' };
  if ((row.damage_warning_pct !== null && row.damage_warning_pct > 100) || (row.damage_critical_pct !== null && row.damage_critical_pct > 100))
    return { error: 'Damage percentages cannot be more than 100.' };
  if (row.damage_warning_pct !== null && row.damage_critical_pct !== null && row.damage_warning_pct > row.damage_critical_pct)
    return { error: 'The damage warning % must not be higher than the critical %.' };
  return { row };
}

function MaterialForm({ initial, categories, suppliers, onDone, onCancel }) {
  const { profile } = useAuth();
  const isNew = !initial.id;
  const [d, setD] = useState(toForm(initial));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (k) => (e) => setD({ ...d, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const catOptions = categories.filter((c) => c.is_active || c.id === d.category_id);
  const supOptions = suppliers.filter((s) => s.is_active || s.id === d.default_supplier_id);

  async function save(e) {
    e.preventDefault();
    setError('');
    const { row, error: msg } = build(d);
    if (msg) return setError(msg);
    setBusy(true);
    const { error } = isNew
      ? await supabase.from('materials').insert({ ...row, company_id: profile.company_id })
      : await supabase.from('materials').update(row).eq('id', initial.id);
    setBusy(false);
    if (error) return setError(friendlyError(error));
    onDone();
  }

  return (
    <form onSubmit={save} className="rounded-xl border border-blue-200 bg-white p-4">
      <h2 className="mb-3 font-medium">{isNew ? 'Add a material' : `Edit ${initial.name}`}</h2>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Material name *"><input className={inputCls} value={d.name} onChange={set('name')} /></Field>
        <Field label="Code (optional)"><input className={inputCls} value={d.code} onChange={set('code')} /></Field>
        <Field label="Category" hint={categories.length === 0 ? 'Add categories under Setup lists first.' : ''}>
          <select className={inputCls} value={d.category_id} onChange={set('category_id')}>
            <option value="">No category</option>
            {catOptions.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </Field>
        <Field label="Unit *" hint="Smallest unit, e.g. pcs, m, kg">
          <input className={inputCls} value={d.base_unit} onChange={set('base_unit')} />
        </Field>
        <Field label="Pack name" hint="e.g. box, roll (optional)">
          <input className={inputCls} value={d.pack_name} onChange={set('pack_name')} />
        </Field>
        <Field label="Units in one pack" hint="e.g. 100">
          <input className={inputCls} type="number" min="0" step="any" value={d.pack_size} onChange={set('pack_size')} />
        </Field>
        <Field label="Low stock level (amber)" hint="In units">
          <input className={inputCls} type="number" min="0" step="any" value={d.low_stock_level} onChange={set('low_stock_level')} />
        </Field>
        <Field label="Critical stock level (red)" hint="In units">
          <input className={inputCls} type="number" min="0" step="any" value={d.critical_stock_level} onChange={set('critical_stock_level')} />
        </Field>
        <Field label="Damage warning (%)" hint="Amber when damage passes this share of what was used">
          <input className={inputCls} type="number" min="0" max="100" step="any" value={d.damage_warning_pct} onChange={set('damage_warning_pct')} />
        </Field>
        <Field label="Damage critical (%)">
          <input className={inputCls} type="number" min="0" max="100" step="any" value={d.damage_critical_pct} onChange={set('damage_critical_pct')} />
        </Field>
        <Field label="Usual supplier">
          <select className={inputCls} value={d.default_supplier_id} onChange={set('default_supplier_id')}>
            <option value="">None</option>
            {supOptions.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </Field>
        <Field label="Status">
          <label className="flex items-center gap-2 py-2">
            <input type="checkbox" checked={d.is_active} onChange={set('is_active')} />
            <span className="text-slate-600">Active</span>
          </label>
        </Field>
      </div>
      <div className="mt-4 flex items-center gap-3">
        <button className={btnCls} disabled={busy}>{busy ? 'Saving…' : 'Save material'}</button>
        <button type="button" className={btnGhostCls} onClick={onCancel}>Cancel</button>
        {error && <span className="text-sm text-red-600">{error}</span>}
      </div>
    </form>
  );
}

const qty = (n) => (n === null || n === undefined ? '—' : Number(n).toLocaleString('en-GB'));

function MaterialsBody() {
  const { profile } = useAuth();
  const canManage = ['owner', 'admin', 'storekeeper'].includes(profile.role);
  const [materials, setMaterials] = useState([]);
  const [categories, setCategories] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null);
  const [q, setQ] = useState('');
  const [catFilter, setCatFilter] = useState('');
  const [showInactive, setShowInactive] = useState(false);

  const load = useCallback(async () => {
    const [m, c, s] = await Promise.all([
      supabase.from('materials').select('*').order('name'),
      supabase.from('categories').select('*').order('name'),
      supabase.from('suppliers').select('*').order('name'),
    ]);
    const err = m.error || c.error || s.error;
    if (err) setError(friendlyError(err));
    else {
      setMaterials(m.data);
      setCategories(c.data);
      setSuppliers(s.data);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return <p className="text-slate-500">Loading…</p>;
  if (error) return <p className="text-red-600">{error}</p>;

  const catName = Object.fromEntries(categories.map((c) => [c.id, c.name]));
  const supName = Object.fromEntries(suppliers.map((s) => [s.id, s.name]));

  const shown = materials.filter(
    (m) =>
      (showInactive || m.is_active) &&
      (catFilter === '' || (catFilter === '__none' ? !m.category_id : m.category_id === catFilter)) &&
      (q === '' || `${m.name} ${m.code || ''}`.toLowerCase().includes(q.toLowerCase()))
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Materials</h1>
          <p className="text-sm text-slate-500">Your materials list. Stock is always counted in the smallest unit.</p>
        </div>
        {canManage && !editing && <button className={btnCls} onClick={() => setEditing({})}>Add material</button>}
      </div>

      {editing && (
        <MaterialForm
          key={editing.id || 'new'}
          initial={editing}
          categories={categories}
          suppliers={suppliers}
          onCancel={() => setEditing(null)}
          onDone={() => {
            setEditing(null);
            load();
          }}
        />
      )}

      <div className="flex flex-wrap items-center gap-3">
        <input className={inputCls + ' max-w-xs'} placeholder="Search name or code" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className={inputCls + ' max-w-xs'} value={catFilter} onChange={(e) => setCatFilter(e.target.value)}>
          <option value="">All categories</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          <option value="__none">No category</option>
        </select>
        <label className="flex items-center gap-2 text-sm text-slate-600">
          <input type="checkbox" checked={showInactive} onChange={(e) => setShowInactive(e.target.checked)} />
          Show inactive
        </label>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-slate-500">
            <tr>
              <th className="px-4 py-2 font-medium">Material</th>
              <th className="px-4 py-2 font-medium">Category</th>
              <th className="px-4 py-2 font-medium">Unit / pack</th>
              <th className="px-4 py-2 font-medium">Low / critical</th>
              <th className="px-4 py-2 font-medium">Damage warn / critical</th>
              <th className="px-4 py-2 font-medium">Supplier</th>
              <th className="px-4 py-2 font-medium">Status</th>
              <th className="px-4 py-2" />
            </tr>
          </thead>
          <tbody>
            {shown.map((m) => (
              <tr key={m.id} className="border-t border-slate-100 align-top">
                <td className="px-4 py-2">
                  <div className="font-medium">{m.name}</div>
                  {m.code && <div className="text-xs text-slate-500">{m.code}</div>}
                </td>
                <td className="px-4 py-2 text-slate-600">{catName[m.category_id] || '—'}</td>
                <td className="px-4 py-2 text-slate-600">
                  {m.base_unit}
                  {m.pack_name ? ` · 1 ${m.pack_name} = ${qty(m.pack_size)} ${m.base_unit}` : ''}
                </td>
                <td className="px-4 py-2 text-slate-600">{qty(m.low_stock_level)} / {qty(m.critical_stock_level)}</td>
                <td className="px-4 py-2 text-slate-600">
                  {m.damage_warning_pct === null ? '—' : `${m.damage_warning_pct}%`} / {m.damage_critical_pct === null ? '—' : `${m.damage_critical_pct}%`}
                </td>
                <td className="px-4 py-2 text-slate-600">{supName[m.default_supplier_id] || '—'}</td>
                <td className="px-4 py-2">
                  <span className={'rounded-full px-2 py-0.5 text-xs ' + (m.is_active ? 'bg-green-100 text-green-800' : 'bg-slate-100 text-slate-600')}>
                    {m.is_active ? 'Active' : 'Inactive'}
                  </span>
                </td>
                <td className="px-4 py-2 text-right">
                  {canManage && <button className={btnGhostCls} onClick={() => setEditing(m)}>Edit</button>}
                </td>
              </tr>
            ))}
            {shown.length === 0 && (
              <tr><td colSpan={8} className="px-4 py-6 text-center text-slate-500">No materials yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function MaterialsPage() {
  return (
    <AppShell allow={['owner', 'admin', 'storekeeper', 'supervisor']}>
      <MaterialsBody />
    </AppShell>
  );
}