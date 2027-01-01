'use client';

import { useCallback, useEffect, useState } from 'react';
import AppShell from '@/components/AppShell';
import { supabase } from '@/lib/supabase';
import { btnGhostCls } from '@/components/ui';
import { fmtTime } from '@/lib/requestUi';

const PAGE = 100;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
const HIDE = new Set(['id', 'company_id', 'updated_at', 'created_at']);

const words = (s) => String(s).replace(/_id$/, '').replace(/_/g, ' ');

function makeShow(lookup) {
  return function show(v) {
    if (v === null || v === undefined || v === '') return '(empty)';
    if (typeof v === 'boolean') return v ? 'yes' : 'no';
    if (typeof v === 'object') return JSON.stringify(v);
    if (typeof v === 'string' && UUID.test(v)) return lookup[v] || '(removed or unknown)';
    if (typeof v === 'string' && ISO.test(v)) return fmtTime(v);
    return String(v);
  };
}

function describe(r, show) {
  const n = r.new_data || {};
  const o = r.old_data || {};
  const label = words(r.table_name);
  const who = n.full_name || n.name || null;

  if (r.action === 'insert') {
    if (r.table_name === 'profiles') return `Account created: ${n.full_name} (${n.email})`;
    const facts = Object.keys(n)
      .filter((k) => !HIDE.has(k) && n[k] !== null && n[k] !== '' && k !== 'name' && k !== 'full_name')
      .slice(0, 5)
      .map((k) => (k === 'image_path' ? 'picture changed' : `${words(k)}: ${show(o[k])} → ${show(n[k])}`));
    return `Created ${label}${who ? ': ' + who : ''}${facts.length ? ' (' + facts.join('; ') + ')' : ''}`;
  }

  const changes = Object.keys(n)
    .filter((k) => !HIDE.has(k) && JSON.stringify(n[k]) !== JSON.stringify(o[k]))
    .map((k) => `${words(k)}: ${show(o[k])} → ${show(n[k])}`);
  return `${who ? who + ': ' : ''}${changes.join('; ') || 'no visible change'}`;
}

function AuditBody() {
  const [rows, setRows] = useState([]);
  const [lookup, setLookup] = useState({});
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [more, setMore] = useState(false);

  useEffect(() => {
    (async () => {
      const pairs = await Promise.allSettled([
        supabase.from('people_names').select('id, full_name'),
        supabase.from('materials').select('id, name'),
        supabase.from('categories').select('id, name'),
        supabase.from('suppliers').select('id, name'),
        supabase.from('warehouses').select('id, name'),
      ]);
      const map = {};
      pairs.forEach((p, i) => {
        if (p.status !== 'fulfilled' || p.value.error) return;
        (p.value.data || []).forEach((x) => {
          map[x.id] = i === 0 ? x.full_name : x.name;
        });
      });
      setLookup(map);
    })();
  }, []);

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

  const show = makeShow(lookup);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold">Audit log</h1>
        <p className="text-sm text-slate-500">
          Every change, newest first. Times follow your company&apos;s time zone. Entries cannot be edited or deleted.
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
                <td className="whitespace-nowrap px-4 py-2">{fmtTime(r.at)}</td>
                <td className="px-4 py-2">{r.actor_name || '—'}</td>
                <td className="px-4 py-2">{words(r.table_name)} · {r.action}</td>
                <td className="px-4 py-2 text-slate-600">{describe(r, show)}</td>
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