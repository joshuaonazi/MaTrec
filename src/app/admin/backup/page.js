'use client';

import { useState } from 'react';
import AppShell from '@/components/AppShell';
import { supabase } from '@/lib/supabase';
import { btnCls, friendlyError } from '@/components/ui';

// Every table the app writes to. A table that does not exist is reported, never hidden.
const TABLES = [
  'companies',
  'profiles',
  'registration_info',
  'settings',
  'materials',
  'suppliers',
  'warehouses',
  'stock_documents',
  'stock_document_lines',
  'stock_entries',
  'material_requests',
  'material_request_lines',
  'request_events',
  'custody_entries',
  'usage_reports',
  'usage_report_lines',
  'return_documents',
  'return_document_lines',
  'custody_counts',
  'custody_count_lines',
  'variances',
  'write_off_permissions',
  'export_log',
  'audit_log',
];

const PAGE = 1000;

async function fetchAll(table) {
  const rows = [];
  for (let from = 0; ; from += PAGE) {
    let r = await supabase.from(table).select('*').order('id').range(from, from + PAGE - 1);
    if (r.error) r = await supabase.from(table).select('*').range(from, from + PAGE - 1);
    if (r.error) throw r.error;
    rows.push(...r.data);
    if (r.data.length < PAGE) break;
  }
  return rows;
}

function Content() {
  const [busy, setBusy] = useState(false);
  const [report, setReport] = useState(null);
  const [err, setErr] = useState('');

  async function run() {
    setBusy(true);
    setErr('');
    setReport(null);
    try {
      const data = {};
      const lines = [];
      for (const t of TABLES) {
        try {
          data[t] = await fetchAll(t);
          lines.push({ t, n: data[t].length });
        } catch (e) {
          lines.push({ t, n: null, why: e.message || 'not available' });
        }
      }
      const stamp = new Date().toISOString();
      const file = { app: 'materials-portal', made_at: stamp, tables: data };
      const blob = new Blob([JSON.stringify(file, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `materials-portal-backup-${stamp.slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(a.href);

      const ok = lines.filter((l) => l.n !== null);
      await supabase.rpc('log_backup_download', {
        p_note: `${ok.length} tables, ${ok.reduce((s, l) => s + l.n, 0)} rows`,
      });
      setReport(lines);
    } catch (e) {
      setErr(friendlyError(e));
    }
    setBusy(false);
  }

  return (
    <div>
      <h1 className="text-2xl font-semibold">Backup</h1>
      <p className="mb-4 text-sm text-slate-500">
        Downloads a copy of all your records as one file. It contains personal data, so keep it somewhere private.
        Each download is written to the export log. A separate automatic nightly backup of the whole database runs
        on GitHub.
      </p>
      {err && <div className="mb-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">{err}</div>}
      <button className={btnCls} disabled={busy} onClick={run}>
        {busy ? 'Collecting records…' : 'Download backup'}
      </button>

      {report && (
        <div className="mt-5 overflow-hidden rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-slate-500">
              <tr>
                <th className="px-4 py-2 font-normal">Table</th>
                <th className="px-4 py-2 font-normal">Rows saved</th>
              </tr>
            </thead>
            <tbody>
              {report.map((l) => (
                <tr key={l.t} className="border-t border-slate-100">
                  <td className="px-4 py-2">{l.t}</td>
                  <td className={'px-4 py-2 ' + (l.n === null ? 'text-amber-700' : '')}>
                    {l.n === null ? `skipped: ${l.why}` : l.n}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default function BackupPage() {
  return (
    <AppShell allow={['owner']}>
      <Content />
    </AppShell>
  );
}