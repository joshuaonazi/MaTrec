'use client';

import { useCallback, useEffect, useState } from 'react';
import AppShell from '@/components/AppShell';
import { supabase } from '@/lib/supabase';
import { btnGhostCls } from '@/components/ui';

const PAGE = 100;
const show = (v) => (v === null || v === undefined || v === '' ? '(empty)' : String(v));

function describe(r) {
  const n = r.new_data || {};
  const o = r.old_data || {};
  const who = n.full_name || n.name || r.table_name;
  if (r.action === 'insert') {
    return r.table_name === 'profiles'
      ? `Account created: ${n.full_name} (${n.email})`
      : `Created in ${r.table_name}: ${who}`;
  }
  const changes = Object.keys(n)
    .filter((k) => k !== 'updated_at' && JSON.stringify(n[k]) !== JSON.stringify(o[k]))
    .map((k) => `${k}: ${show(o[k])} → ${show(n[k])}`);
  return `${who}: ${changes.join('; ') || 'no visible change'}`;
}

function when(t) {
  return new Date(t).toLocaleString('en-GB', {
    timeZone: 'Africa/Lagos',
    dateStyle: 'medium',
    timeStyle: 'medium',
  });
}

function AuditBody() {
  const [rows, setRows] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [more, setMore] = useState(false);

  const load = useCallback(async (offset) => {
    const { data, error } = await supabase
      .from('audit_log')
      .select('*')
      .order('at', { ascending: false })
      .range(offset, offset + PAGE - 1);
    if (error) setError(error.message);
    else {
      setRows((prev) => (offset === 0 ? data : [...prev, ...data]));
      setMore(data.length === PAGE);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load(0);
  }, [load]);

  if (loading) return <p className="text-slate-500">Loading…</p>;
  if (error) return <p className="text-red-600">{error}</p>;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold">Audit log</h1>
        <p className="text-sm text-slate-500">
          Every change, newest first. Times are in Nigerian time. Entries cannot be edited or deleted.
        </p>
      </div>
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-slate-500">
            <tr>
              <th className="px-4 py-2 font-medium">When</th>
              <th className="px-4 py-2 font-medium">Who</th>
              <th className="px-4 py-2 font-medium">Action</th>
              <th className="px-4 py-2 font-medium">What changed</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-t border-slate-100 align-top">
                <td className="whitespace-nowrap px-4 py-2">{when(r.at)}</td>
                <td className="px-4 py-2">{r.actor_name || '—'}</td>
                <td className="px-4 py-2">{r.table_name} · {r.action}</td>
                <td className="px-4 py-2 text-slate-600">{describe(r)}</td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr><td colSpan={4} className="px-4 py-6 text-center text-slate-500">Nothing logged yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>
      {more && (
        <button className={btnGhostCls} onClick={() => load(rows.length)}>Load more</button>
      )}
    </div>
  );
}

export default function AuditPage() {
  return (
    <AppShell allow={['owner', 'admin', 'supervisor']}>
      <AuditBody />
    </AppShell>
  );
}