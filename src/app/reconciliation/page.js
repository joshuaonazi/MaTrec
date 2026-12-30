'use client';

import { useEffect, useState } from 'react';
import AppShell from '@/components/AppShell';
import { Spinner, friendlyError } from '@/components/ui';
import { db, fmtQty } from '@/lib/requestUi';
import { loadMaterials, loadNames } from '@/lib/usageUi';

const num = (x) => Number(x) || 0;

function Content() {
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const [mc, cb, dr, mats, names] = await Promise.all([
          db.from('master_check').select('*'),
          db.from('custody_balances').select('technician_id, material_id, balance'),
          db.from('damage_rates').select('*'),
          loadMaterials(),
          loadNames(),
        ]);
        for (const x of [mc, cb, dr]) if (x.error) throw x.error;
        setData({ mc: mc.data || [], cb: cb.data || [], dr: dr.data || [], mats, names });
      } catch (e) {
        setErr(friendlyError(e));
      }
    })();
  }, []);

  if (err) return <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{err}</div>;
  if (!data) return <Spinner />;

  const { mats, names } = data;
  const m = (id) => mats[id];
  const nameOf = (id) => (m(id) ? m(id).name : 'Material');

  const rows = data.mc
    .filter((r) => [r.total_in, r.store_balance, r.custody_balance, r.used, r.damaged, r.written_off].some((v) => num(v) !== 0))
    .sort((a, b) => nameOf(a.material_id).localeCompare(nameOf(b.material_id)));
  const off = rows.filter((r) => Math.abs(num(r.difference)) > 1e-6);

  // custody grouped by technician
  const byTech = {};
  data.cb
    .filter((r) => num(r.balance) > 0)
    .forEach((r) => {
      (byTech[r.technician_id] = byTech[r.technician_id] || []).push(r);
    });
  const techs = Object.keys(byTech).sort((a, b) => (names[a] || '').localeCompare(names[b] || ''));

  const rates = data.dr
    .filter((r) => num(r.collected) > 0)
    .sort((a, b) => num(b.pct) - num(a.pct));

  function chip(r) {
    const p = num(r.pct);
    const crit = r.damage_critical_pct !== null && r.damage_critical_pct !== undefined && p >= num(r.damage_critical_pct) && num(r.damage_critical_pct) > 0;
    const warn = r.damage_warning_pct !== null && r.damage_warning_pct !== undefined && p >= num(r.damage_warning_pct) && num(r.damage_warning_pct) > 0;
    if (crit) return 'bg-red-100 text-red-800';
    if (warn) return 'bg-amber-100 text-amber-800';
    return 'bg-green-100 text-green-800';
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold">Reconciliation</h1>
        <p className="text-sm text-slate-500">
          Opening + received = in the store + held by technicians + used + damaged + written off. Calculated from the
          records, never typed in.
        </p>
      </div>

      {rows.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
          No stock activity yet.
        </div>
      ) : (
        <>
          <div
            className={
              'rounded-lg p-3 text-sm ' +
              (off.length === 0 ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-700')
            }
          >
            {off.length === 0
              ? 'Everything balances. Every unit is accounted for.'
              : `${off.length} material${off.length === 1 ? '' : 's'} do not balance. See the red rows below.`}
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table className="w-full min-w-[900px] text-sm">
              <thead className="bg-slate-50 text-left text-slate-500">
                <tr>
                  <th className="px-3 py-2 font-normal">Material</th>
                  <th className="px-3 py-2 font-normal">In (opening + received)</th>
                  <th className="px-3 py-2 font-normal">In the store</th>
                  <th className="px-3 py-2 font-normal">Held by technicians</th>
                  <th className="px-3 py-2 font-normal">Used</th>
                  <th className="px-3 py-2 font-normal">Damaged</th>
                  <th className="px-3 py-2 font-normal">Written off</th>
                  <th className="px-3 py-2 font-normal">Check</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const bad = Math.abs(num(r.difference)) > 1e-6;
                  const mm = m(r.material_id);
                  return (
                    <tr key={r.material_id} className={'border-t border-slate-100 ' + (bad ? 'bg-red-50' : '')}>
                      <td className="px-3 py-2 font-medium">{nameOf(r.material_id)}</td>
                      <td className="px-3 py-2">{fmtQty(r.total_in, mm)}</td>
                      <td className="px-3 py-2">{fmtQty(r.store_balance, mm)}</td>
                      <td className="px-3 py-2">{fmtQty(r.custody_balance, mm)}</td>
                      <td className="px-3 py-2">{fmtQty(r.used, mm)}</td>
                      <td className="px-3 py-2">{fmtQty(r.damaged, mm)}</td>
                      <td className="px-3 py-2">{fmtQty(r.written_off, mm)}</td>
                      <td className="px-3 py-2">
                        {bad ? (
                          <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs text-red-800">
                            Off by {fmtQty(r.difference, mm)}
                          </span>
                        ) : (
                          <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs text-green-800">
                            Balanced
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      <div>
        <h2 className="mb-3 text-lg font-semibold">Who holds what</h2>
        {techs.length === 0 && (
          <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
            No technician is holding materials.
          </div>
        )}
        <div className="grid gap-3 md:grid-cols-2">
          {techs.map((t) => (
            <div key={t} className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="mb-2 font-medium">{names[t] || 'Unknown'}</div>
              {byTech[t].map((r) => (
                <div
                  key={r.material_id}
                  className="flex flex-wrap justify-between gap-2 border-t border-slate-100 py-1.5 text-sm"
                >
                  <span>{nameOf(r.material_id)}</span>
                  <span className="text-slate-700">{fmtQty(r.balance, m(r.material_id))}</span>
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>

      <div>
        <h2 className="mb-1 text-lg font-semibold">Damage rates</h2>
        <p className="mb-3 text-sm text-slate-500">
          Damaged ÷ quantity the technician took, since the start. Amber at the material's warning percentage, red at
          the critical one.
        </p>
        {rates.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
            Nothing to show yet.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table className="w-full min-w-[600px] text-sm">
              <thead className="bg-slate-50 text-left text-slate-500">
                <tr>
                  <th className="px-3 py-2 font-normal">Technician</th>
                  <th className="px-3 py-2 font-normal">Material</th>
                  <th className="px-3 py-2 font-normal">Took</th>
                  <th className="px-3 py-2 font-normal">Damaged</th>
                  <th className="px-3 py-2 font-normal">Damage rate</th>
                </tr>
              </thead>
              <tbody>
                {rates.map((r) => (
                  <tr key={r.technician_id + r.material_id} className="border-t border-slate-100">
                    <td className="px-3 py-2">{names[r.technician_id] || 'Unknown'}</td>
                    <td className="px-3 py-2">{nameOf(r.material_id)}</td>
                    <td className="px-3 py-2">{fmtQty(r.collected, m(r.material_id))}</td>
                    <td className="px-3 py-2">{fmtQty(r.damaged, m(r.material_id))}</td>
                    <td className="px-3 py-2">
                      <span className={'rounded-full px-2 py-0.5 text-xs ' + chip(r)}>{num(r.pct)}%</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export default function ReconciliationPage() {
  return (
    <AppShell allow={['owner', 'admin', 'storekeeper', 'supervisor']}>
      <Content />
    </AppShell>
  );
}