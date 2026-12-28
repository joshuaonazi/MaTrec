'use client';

import { useCallback, useEffect, useState } from 'react';
import AppShell from '@/components/AppShell';
import { useAuth } from '@/components/AuthProvider';
import ReportCard, { CancelReport } from '@/components/ReportCard';
import { Spinner, inputCls, friendlyError } from '@/components/ui';
import { loadReports } from '@/lib/usageUi';

function Content() {
  const { profile } = useAuth();
  const isAdmin = ['owner', 'admin'].includes(profile.role);
  const [filter, setFilter] = useState('all');
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    try {
      setData(await loadReports());
      setErr('');
    } catch (e) {
      setErr(friendlyError(e));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  let list = data ? data.reports : [];
  if (filter === 'late') list = list.filter((r) => r.is_late && r.status === 'submitted');
  if (filter === 'damage')
    list = list.filter(
      (r) => r.status === 'submitted' && (data.lines[r.id] || []).some((l) => Number(l.qty_damaged) > 0)
    );
  if (filter === 'cancelled') list = list.filter((r) => r.status === 'cancelled');

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Usage reports</h1>
          <p className="text-sm text-slate-500">
            What technicians report using and damaging, with the Praxedo account they worked under.
          </p>
        </div>
        <select className={inputCls + ' !w-auto'} value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="all">All reports</option>
          <option value="damage">With damage</option>
          <option value="late">Late reports</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>

      {err && <div className="mb-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">{err}</div>}
      {!data && !err && <Spinner />}
      {data && list.length === 0 && (
        <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
          Nothing here.
        </div>
      )}
      <div className="space-y-3">
        {data &&
          list.map((r) => (
            <ReportCard key={r.id} rep={r} lines={data.lines[r.id]} names={data.names} mats={data.mats}>
              {isAdmin && r.status === 'submitted' && <CancelReport id={r.id} onDone={load} />}
            </ReportCard>
          ))}
      </div>
    </div>
  );
}

export default function UsagePage() {
  return (
    <AppShell allow={['owner', 'admin', 'storekeeper', 'supervisor']}>
      <Content />
    </AppShell>
  );
}