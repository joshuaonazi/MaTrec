'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import AppShell from '@/components/AppShell';
import { useAuth } from '@/components/AuthProvider';
import { supabase } from '@/lib/supabase';
import { inputCls, btnCls, friendlyError } from '@/components/ui';
import { formatQty, fmt, stockLevel, LEVEL_LABEL, LEVEL_CLS } from '@/lib/qty';

function StockBody() {
  const { profile } = useAuth();
  const canManage = ['owner', 'admin', 'storekeeper'].includes(profile.role);
  const [materials, setMaterials] = useState([]);
  const [categories, setCategories] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [balances, setBalances] = useState([]);
  const [pending, setPending] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [wh, setWh] = useState('all');
  const [catFilter, setCatFilter] = useState('');
  const [q, setQ] = useState('');
  const [onlyLow, setOnlyLow] = useState(false);

  const load = useCallback(async () => {
    const [m, c, w, b, p] = await Promise.all([
      supabase.from('materials').select('*').eq('is_active', true).order('name'),
      supabase.from('categories').select('*').order('name'),
      supabase.from('warehouses').select('*').eq('is_active', true).order('name'),
      supabase.from('stock_balances').select('*'),
      supabase.from('stock_documents').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
    ]);
    const err = m.error || c.error || w.error || b.error;
    if (err) setError(friendlyError(err));
    else {
      setMaterials(m.data);
      setCategories(c.data);
      setWarehouses(w.data);
      setBalances(b.data);
      setPending(p.count || 0);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return <p className="text-slate-500">Loading…</p>;
  if (error) return <p className="text-red-600">{error}</p>;

  const balanceOf = {};
  for (const b of balances) {
    if (wh === 'all' || b.warehouse_id === wh) {
      balanceOf[b.material_id] = (balanceOf[b.material_id] || 0) + Number(b.balance);
    }
  }
  const catName = Object.fromEntries(categories.map((c) => [c.id, c.name]));

  const rows = materials
    .map((m) => ({ m, bal: balanceOf[m.id] || 0, level: stockLevel(balanceOf[m.id] || 0, m) }))
    .filter(
      ({ m, level }) =>
        (catFilter === '' || (catFilter === '__none' ? !m.category_id : m.category_id === catFilter)) &&
        (q === '' || `${m.name} ${m.code || ''}`.toLowerCase().includes(q.toLowerCase())) &&
        (!onlyLow || level !== 'ok')
    );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Stock</h1>
          <p className="text-sm text-slate-500">
            Balances are calculated from validated stock entries. They can never be typed in.
          </p>
        </div>
        {canManage && (
          <div className="flex flex-wrap gap-2">
            <Link href="/stock/receive" className={btnCls}>Receive goods</Link>
            <Link href="/stock/opening" className={btnCls}>Opening stock</Link>
          </div>
        )}
      </div>

      {pending > 0 && (
        <Link href="/stock/documents" className="block rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
          {pending} stock document{pending === 1 ? '' : 's'} waiting for validation. Balances do not include them yet.
        </Link>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <input className={inputCls + ' max-w-xs'} placeholder="Search name or code" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className={inputCls + ' max-w-xs'} value={catFilter} onChange={(e) => setCatFilter(e.target.value)}>
          <option value="">All categories</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          <option value="__none">No category</option>
        </select>
        {warehouses.length > 1 && (
          <select className={inputCls + ' max-w-xs'} value={wh} onChange={(e) => setWh(e.target.value)}>
            <option value="all">All warehouses</option>
            {warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
          </select>
        )}
        <label className="flex items-center gap-2 text-sm text-slate-600">
          <input type="checkbox" checked={onlyLow} onChange={(e) => setOnlyLow(e.target.checked)} />
          Only low or critical
        </label>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-slate-500">
            <tr>
              <th className="px-4 py-2 font-medium">Material</th>
              <th className="px-4 py-2 font-medium">Category</th>
              <th className="px-4 py-2 font-medium">In store</th>
              <th className="px-4 py-2 font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ m, bal, level }) => (
              <tr key={m.id} className="border-t border-slate-100">
                <td className="px-4 py-2 font-medium">{m.name}</td>
                <td className="px-4 py-2 text-slate-600">{catName[m.category_id] || '—'}</td>
                <td className="px-4 py-2">
                  {formatQty(bal, m)}
                  {m.pack_size ? <span className="ml-2 text-xs text-slate-400">({fmt(bal)} {m.base_unit})</span> : null}
                </td>
                <td className="px-4 py-2">
                  <span className={'rounded-full px-2 py-0.5 text-xs ' + LEVEL_CLS[level]}>{LEVEL_LABEL[level]}</span>
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr><td colSpan={4} className="px-4 py-6 text-center text-slate-500">No materials to show.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function StockPage() {
  return (
    <AppShell allow={['owner', 'admin', 'storekeeper', 'supervisor']}>
      <StockBody />
    </AppShell>
  );
}