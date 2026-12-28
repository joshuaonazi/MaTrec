'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import AppShell from '@/components/AppShell';
import { useAuth } from '@/components/AuthProvider';
import { Spinner, btnCls, btnGhostCls, friendlyError } from '@/components/ui';
import { fmtQty, fmtTime } from '@/lib/requestUi';
import { loadCustody, loadMaterials, loadNames } from '@/lib/usageUi';

function Content() {
  const { session, profile } = useAuth();
  const holder = profile.role === 'helper' ? profile.sponsor_id : session.user.id;
  const [rows, setRows] = useState(null);
  const [mats, setMats] = useState({});
  const [names, setNames] = useState({});
  const [err, setErr] = useState('');

  useEffect(() => {
    (async () => {
      try {
        if (!holder) throw new Error('Your account has no sponsor technician yet. Ask an admin to set one.');
        const [r, m, n] = await Promise.all([loadCustody(holder), loadMaterials(), loadNames()]);
        setRows(r);
        setMats(m);
        setNames(n);
      } catch (e) {
        setErr(friendlyError(e));
      }
    })();
  }, [holder]);

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">My custody</h1>
          <p className="text-sm text-slate-500">
            {profile.role === 'helper'
              ? `Materials held by your sponsor ${names[holder] || ''}. `
              : 'Materials you hold right now. '}
            Calculated from the records, never typed in.
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/report" className={btnCls}>
            Report usage
          </Link>
          <Link href="/returns" className={btnGhostCls}>
            Return materials
          </Link>
        </div>
      </div>

      {err && <div className="mb-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">{err}</div>}
      {!rows && !err && <Spinner />}
      {rows && rows.length === 0 && (
        <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
          You are not holding any materials.
        </div>
      )}
      {rows && rows.length > 0 && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-slate-500">
              <tr>
                <th className="px-4 py-2 font-normal">Material</th>
                <th className="px-4 py-2 font-normal">You hold</th>
                <th className="px-4 py-2 font-normal">Last movement</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.material_id} className="border-t border-slate-100">
                  <td className="px-4 py-2">{(mats[r.material_id] || {}).name || 'Material'}</td>
                  <td className="px-4 py-2">{fmtQty(r.balance, mats[r.material_id])}</td>
                  <td className="px-4 py-2 text-slate-500">{fmtTime(r.last_movement)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default function CustodyPage() {
  return (
    <AppShell allow={['technician', 'helper']}>
      <Content />
    </AppShell>
  );
}