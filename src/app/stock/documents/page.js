'use client';

import { useCallback, useEffect, useState } from 'react';
import AppShell from '@/components/AppShell';
import { useAuth } from '@/components/AuthProvider';
import { supabase } from '@/lib/supabase';
import { inputCls, btnCls, btnGhostCls, friendlyError } from '@/components/ui';
import { formatQty } from '@/lib/qty';

const STATUS_CLS = {
  pending: 'bg-amber-100 text-amber-800',
  validated: 'bg-green-100 text-green-800',
  rejected: 'bg-red-100 text-red-800',
  cancelled: 'bg-slate-100 text-slate-600',
};

const when = (t) =>
  new Date(t).toLocaleString('en-GB', { timeZone: 'Africa/Lagos', dateStyle: 'medium', timeStyle: 'short' });

function DocCard({ d, lines, maps, me, onChanged }) {
  const isAdmin = ['owner', 'admin'].includes(me.role);
  const iEntered = d.created_by === me.id;
  const [mode, setMode] = useState(null); // 'reject' | 'cancel'
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  async function run(fn, args) {
    setBusy(true);
    setErr('');
    const { error } = await supabase.rpc(fn, args);
    setBusy(false);
    if (error) return setErr(friendlyError(error));
    setMode(null);
    setReason('');
    onChanged();
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="font-medium">{d.doc_type === 'received' ? 'Goods received' : 'Opening stock'}</span>
        <span className={'rounded-full px-2 py-0.5 text-xs ' + STATUS_CLS[d.status]}>{d.status}</span>
        <span className="text-sm text-slate-500">{d.doc_date}</span>
        {d.reference && <span className="text-sm text-slate-500">Ref: {d.reference}</span>}
      </div>
      <div className="mt-1 text-sm text-slate-600">
        {d.supplier_id && <>Supplier: {maps.suppliers[d.supplier_id] || '—'} · </>}
        Warehouse: {maps.warehouses[d.warehouse_id] || '—'}
      </div>
      <div className="mt-1 text-xs text-slate-500">
        Entered by {maps.names[d.created_by] || 'unknown'} on {when(d.created_at)}
        {d.decided_at && (
          <> · {d.status === 'validated' ? 'Validated' : d.status === 'rejected' ? 'Rejected' : 'Cancelled'} by {maps.names[d.decided_by] || 'unknown'} on {when(d.decided_at)}</>
        )}
      </div>
      {d.decision_reason && <div className="mt-1 text-sm text-slate-600">Reason: {d.decision_reason}</div>}
      {d.notes && <div className="mt-1 text-sm text-slate-600">Notes: {d.notes}</div>}

      <table className="mt-3 w-full text-left text-sm">
        <tbody>
          {lines.map((l) => (
            <tr key={l.id} className="border-t border-slate-100">
              <td className="py-1.5 pr-3 font-medium">{maps.materials[l.material_id]?.name || '—'}</td>
              <td className="py-1.5 text-slate-600">{formatQty(l.quantity, maps.materials[l.material_id])}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {d.status === 'pending' && (
        <div className="mt-3 space-y-2">
          {isAdmin && iEntered && (
            <p className="text-sm text-amber-700">You entered this, so someone else must validate it.</p>
          )}
          {!mode && (
            <div className="flex flex-wrap gap-2">
              {isAdmin && !iEntered && (
                <button className={btnCls} disabled={busy} onClick={() => run('validate_stock_document', { p_id: d.id })}>
                  {busy ? 'Working…' : 'Validate'}
                </button>
              )}
              {isAdmin && !iEntered && (
                <button className={btnGhostCls} onClick={() => setMode('reject')}>Reject</button>
              )}
              {(iEntered || isAdmin) && (
                <button className={btnGhostCls} onClick={() => setMode('cancel')}>Cancel document</button>
              )}
            </div>
          )}
          {mode && (
            <div className="flex flex-wrap items-center gap-2">
              <input className={inputCls + ' max-w-sm'} placeholder={mode === 'reject' ? 'Reason for rejecting' : 'Reason for cancelling'} value={reason} onChange={(e) => setReason(e.target.value)} />
              <button
                className={btnCls}
                disabled={busy || !reason.trim()}
                onClick={() => run(mode === 'reject' ? 'reject_stock_document' : 'cancel_stock_document', { p_id: d.id, p_reason: reason })}
              >
                {busy ? 'Working…' : mode === 'reject' ? 'Confirm reject' : 'Confirm cancel'}
              </button>
              <button className={btnGhostCls} onClick={() => { setMode(null); setReason(''); }}>Back</button>
            </div>
          )}
          {err && <p className="text-sm text-red-600">{err}</p>}
        </div>
      )}
    </div>
  );
}

function DocumentsBody() {
  const { profile } = useAuth();
  const [docs, setDocs] = useState([]);
  const [lines, setLines] = useState([]);
  const [maps, setMaps] = useState({ materials: {}, suppliers: {}, warehouses: {}, names: {} });
  const [status, setStatus] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const d = await supabase.from('stock_documents').select('*').order('created_at', { ascending: false }).limit(100);
    if (d.error) {
      setError(friendlyError(d.error));
      setLoading(false);
      return;
    }
    const ids = d.data.map((x) => x.id);
    const [l, m, s, w, n] = await Promise.all([
      ids.length ? supabase.from('stock_document_lines').select('*').in('document_id', ids) : Promise.resolve({ data: [] }),
      supabase.from('materials').select('*'),
      supabase.from('suppliers').select('id, name'),
      supabase.from('warehouses').select('id, name'),
      supabase.from('people_names').select('*'),
    ]);
    setDocs(d.data);
    setLines(l.data || []);
    setMaps({
      materials: Object.fromEntries((m.data || []).map((x) => [x.id, x])),
      suppliers: Object.fromEntries((s.data || []).map((x) => [x.id, x.name])),
      warehouses: Object.fromEntries((w.data || []).map((x) => [x.id, x.name])),
      names: Object.fromEntries((n.data || []).map((x) => [x.id, x.full_name])),
    });
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return <p className="text-slate-500">Loading…</p>;
  if (error) return <p className="text-red-600">{error}</p>;

  const order = { pending: 0, validated: 1, rejected: 2, cancelled: 3 };
  const shown = docs
    .filter((d) => status === 'all' || d.status === status)
    .sort((a, b) => order[a.status] - order[b.status] || new Date(b.created_at) - new Date(a.created_at));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Stock documents</h1>
          <p className="text-sm text-slate-500">
            Opening stock and deliveries. Nothing counts in the store until it is validated by someone other than the person who entered it.
          </p>
        </div>
        <select className={inputCls + ' max-w-[12rem]'} value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="all">All statuses</option>
          <option value="pending">Pending</option>
          <option value="validated">Validated</option>
          <option value="rejected">Rejected</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>

      {shown.map((d) => (
        <DocCard key={d.id} d={d} lines={lines.filter((l) => l.document_id === d.id)} maps={maps} me={profile} onChanged={load} />
      ))}
      {shown.length === 0 && <p className="text-slate-500">No documents to show.</p>}
    </div>
  );
}

export default function DocumentsPage() {
  return (
    <AppShell allow={['owner', 'admin', 'storekeeper', 'supervisor']}>
      <DocumentsBody />
    </AppShell>
  );
}