'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/components/AuthProvider';
import { supabase } from '@/lib/supabase';
import { Field, inputCls, btnCls, btnGhostCls, friendlyError } from '@/components/ui';
import { fmt } from '@/lib/qty';

const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Lagos' });
let keySeed = 1;
const newLine = () => ({ key: keySeed++, material_id: '', packs: '', loose: '' });

export default function StockDocForm({ type }) {
  const { profile } = useAuth();
  const router = useRouter();
  const isReceive = type === 'received';
  const [warehouses, setWarehouses] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [loading, setLoading] = useState(true);
  const [warehouseId, setWarehouseId] = useState('');
  const [supplierId, setSupplierId] = useState('');
  const [reference, setReference] = useState('');
  const [date, setDate] = useState(today());
  const [notes, setNotes] = useState('');
  const [lines, setLines] = useState([newLine()]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      const [w, s, m] = await Promise.all([
        supabase.from('warehouses').select('*').eq('is_active', true).order('name'),
        supabase.from('suppliers').select('*').eq('is_active', true).order('name'),
        supabase.from('materials').select('*').eq('is_active', true).order('name'),
      ]);
      if (w.error || s.error || m.error) setError(friendlyError(w.error || s.error || m.error));
      else {
        setWarehouses(w.data);
        setSuppliers(s.data);
        setMaterials(m.data);
        if (w.data.length === 1) setWarehouseId(w.data[0].id);
      }
      setLoading(false);
    })();
  }, []);

  const matById = Object.fromEntries(materials.map((m) => [m.id, m]));
  const totalOf = (l) => {
    const m = matById[l.material_id];
    if (!m) return 0;
    const loose = Number(l.loose || 0);
    return m.pack_size ? Number(l.packs || 0) * Number(m.pack_size) + loose : loose;
  };
  const setLine = (key, patch) => setLines(lines.map((l) => (l.key === key ? { ...l, ...patch } : l)));

  async function submit(e) {
    e.preventDefault();
    setError('');
    if (!warehouseId) return setError('Choose the warehouse.');
    if (isReceive && !supplierId) return setError('Choose the supplier.');
    const filled = lines.filter((l) => l.material_id);
    if (filled.length === 0) return setError('Add at least one material.');
    const seen = new Set();
    for (const l of filled) {
      if (seen.has(l.material_id)) return setError('A material appears twice. Combine it into one line.');
      seen.add(l.material_id);
      const t = totalOf(l);
      if (!(t > 0)) return setError(`Enter a quantity for ${matById[l.material_id].name}.`);
    }
    setBusy(true);
    const { error } = await supabase.rpc('create_stock_document', {
      p_type: type,
      p_warehouse: warehouseId,
      p_supplier: isReceive ? supplierId : null,
      p_reference: reference,
      p_date: date,
      p_notes: notes,
      p_lines: filled.map((l) => ({ material_id: l.material_id, quantity: totalOf(l) })),
    });
    setBusy(false);
    if (error) return setError(friendlyError(error));
    router.push('/stock/documents');
  }

  if (loading) return <p className="text-slate-500">Loading…</p>;

  return (
    <form onSubmit={submit} className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold">{isReceive ? 'Receive goods' : 'Opening stock'}</h1>
        <p className="text-sm text-slate-500">
          {isReceive
            ? 'Record what a supplier delivered. It counts in the store only after an Admin or the Owner validates it.'
            : 'Count what is physically in the store and enter it. It counts only after an Admin or the Owner validates it.'}
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Warehouse *">
            <select className={inputCls} value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)}>
              <option value="">Choose…</option>
              {warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
            </select>
          </Field>
          {isReceive && (
            <Field label="Supplier *" hint={suppliers.length === 0 ? 'Add a supplier first.' : ''}>
              <select className={inputCls} value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
                <option value="">Choose…</option>
                {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </Field>
          )}
          <Field label={isReceive ? 'Delivery note / reference' : 'Reference (optional)'}>
            <input className={inputCls} value={reference} onChange={(e) => setReference(e.target.value)} />
          </Field>
          <Field label={isReceive ? 'Date received *' : 'Date counted *'}>
            <input className={inputCls} type="date" value={date} max={today()} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <Field label="Notes (optional)">
            <input className={inputCls} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </Field>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <h2 className="mb-3 font-medium">Materials</h2>
        <div className="space-y-3">
          {lines.map((l) => {
            const m = matById[l.material_id];
            const chosenElsewhere = new Set(lines.filter((x) => x.key !== l.key).map((x) => x.material_id));
            return (
              <div key={l.key} className="flex flex-wrap items-end gap-3 border-t border-slate-100 pt-3 first:border-0 first:pt-0">
                <div className="min-w-[14rem] flex-1">
                  <Field label="Material">
                    <select className={inputCls} value={l.material_id} onChange={(e) => setLine(l.key, { material_id: e.target.value, packs: '', loose: '' })}>
                      <option value="">Choose…</option>
                      {materials.filter((x) => !chosenElsewhere.has(x.id)).map((x) => (
                        <option key={x.id} value={x.id}>{x.name} ({x.base_unit})</option>
                      ))}
                    </select>
                  </Field>
                </div>
                {m && m.pack_size ? (
                  <>
                    <div className="w-32">
                      <Field label={`${m.pack_name}s`}>
                        <input className={inputCls} type="number" min="0" step="1" value={l.packs} onChange={(e) => setLine(l.key, { packs: e.target.value })} />
                      </Field>
                    </div>
                    <div className="w-32">
                      <Field label={`Loose ${m.base_unit}`}>
                        <input className={inputCls} type="number" min="0" step="any" value={l.loose} onChange={(e) => setLine(l.key, { loose: e.target.value })} />
                      </Field>
                    </div>
                  </>
                ) : (
                  m && (
                    <div className="w-40">
                      <Field label={`Quantity (${m.base_unit})`}>
                        <input className={inputCls} type="number" min="0" step="any" value={l.loose} onChange={(e) => setLine(l.key, { loose: e.target.value })} />
                      </Field>
                    </div>
                  )
                )}
                {m && <span className="pb-2 text-sm text-slate-500">= {fmt(totalOf(l))} {m.base_unit}</span>}
                {lines.length > 1 && (
                  <button type="button" className={btnGhostCls} onClick={() => setLines(lines.filter((x) => x.key !== l.key))}>
                    Remove
                  </button>
                )}
              </div>
            );
          })}
        </div>
        <button type="button" className={btnGhostCls + ' mt-4'} onClick={() => setLines([...lines, newLine()])}>
          Add another material
        </button>
      </div>

      <div className="flex items-center gap-3">
        <button className={btnCls} disabled={busy}>{busy ? 'Saving…' : 'Submit for validation'}</button>
        <button type="button" className={btnGhostCls} onClick={() => router.push('/stock')}>Cancel</button>
        {error && <span className="text-sm text-red-600">{error}</span>}
      </div>
    </form>
  );
}