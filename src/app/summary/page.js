'use client';

import { useEffect, useState } from 'react';
import AppShell from '@/components/AppShell';
import { useAuth } from '@/components/AuthProvider';
import { Field, Spinner, btnCls, inputCls, friendlyError } from '@/components/ui';
import { db, addDays, fmtQty, todayLagos } from '@/lib/requestUi';
import { loadMaterials, loadNames } from '@/lib/usageUi';

const num = (x) => Number(x) || 0;
const STORE = ['owner', 'admin', 'storekeeper', 'supervisor'];

function mondayOf(dateStr) {
  const d = new Date(dateStr + 'T12:00:00Z');
  return addDays(dateStr, -((d.getUTCDay() + 6) % 7));
}
function monthStart(dateStr) {
  return dateStr.slice(0, 8) + '01';
}
function prevMonth(dateStr) {
  const prevEnd = addDays(monthStart(dateStr), -1);
  return { from: monthStart(prevEnd), to: prevEnd };
}

function csvEscape(v) {
  const s = v === null || v === undefined ? '' : String(v);
  return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

function Content() {
  const { profile } = useAuth();
  const isStore = STORE.includes(profile.role);
  const canExport = profile.role === 'owner' || !!profile.can_export;

  const today = todayLagos();
  const [preset, setPreset] = useState('month');
  const [from, setFrom] = useState(monthStart(today));
  const [to, setTo] = useState(today);
  const [tech, setTech] = useState('');
  const [view, setView] = useState('tech');
  const [techs, setTechs] = useState([]);
  const [mats, setMats] = useState({});
  const [names, setNames] = useState({});
  const [rows, setRows] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  function choose(p) {
    setPreset(p);
    if (p === 'today') {
      setFrom(today);
      setTo(today);
    } else if (p === 'week') {
      setFrom(mondayOf(today));
      setTo(today);
    } else if (p === 'month') {
      setFrom(monthStart(today));
      setTo(today);
    } else if (p === 'lastmonth') {
      const r = prevMonth(today);
      setFrom(r.from);
      setTo(r.to);
    }
  }

  useEffect(() => {
    (async () => {
      try {
        const [m, n] = await Promise.all([loadMaterials(), loadNames()]);
        setMats(m);
        setNames(n);
        if (isStore) {
          const t = await db.from('technician_names').select('id, full_name').order('full_name');
          setTechs(t.data || []);
        }
      } catch (e) {
        setErr(friendlyError(e));
      }
    })();
  }, [isStore]);

  useEffect(() => {
    if (!from || !to || to < from) return;
    let live = true;
    (async () => {
      setRows(null);
      const { data, error } = await db.rpc('usage_summary', {
        p_from: from,
        p_to: to,
        p_technician: tech || null,
      });
      if (!live) return;
      if (error) {
        setErr(friendlyError(error));
        setRows([]);
        return;
      }
      setErr('');
      setRows(data || []);
    })();
    return () => {
      live = false;
    };
  }, [from, to, tech]);

  const nameOf = (id) => (mats[id] ? mats[id].name : 'Material');
  const techName = (id) => names[id] || 'Unknown';

  // rows as shown / exported
  let display = [];
  if (rows) {
    if (view === 'tech' || !isStore) {
      display = rows.map((r) => ({ ...r, key: r.technician_id + r.material_id }));
    } else {
      const g = {};
      rows.forEach((r) => {
        const x = (g[r.material_id] = g[r.material_id] || {
          key: r.material_id,
          technician_id: null,
          material_id: r.material_id,
          opening: 0,
          collected: 0,
          returned: 0,
          used: 0,
          damaged: 0,
          adjustments: 0,
          closing: 0,
          counted: null,
          count_variance: null,
        });
        ['opening', 'collected', 'returned', 'used', 'damaged', 'adjustments', 'closing'].forEach(
          (k) => (x[k] += num(r[k]))
        );
        if (r.counted !== null && r.counted !== undefined) {
          x.counted = num(x.counted) + num(r.counted);
          x.count_variance = num(x.count_variance) + num(r.count_variance);
        }
      });
      display = Object.values(g);
    }
    display.sort(
      (a, b) =>
        (a.technician_id ? techName(a.technician_id) : '').localeCompare(b.technician_id ? techName(b.technician_id) : '') ||
        nameOf(a.material_id).localeCompare(nameOf(b.material_id))
    );
  }

  async function exportCsv() {
    setErr('');
    setBusy(true);
    const { error } = await db.rpc('log_export', {
      p_report: 'usage_summary',
      p_params: { from, to, technician: tech || null, view },
    });
    setBusy(false);
    if (error) return setErr(friendlyError(error));

    const head = [
      'From',
      'To',
      'Technician',
      'Material',
      'Unit',
      'Held at start',
      'Took',
      'Returned',
      'Used',
      'Damaged',
      'Corrections',
      'Should have left',
      'Counted',
      'Difference',
    ];
    const lines = [head.map(csvEscape).join(',')];
    display.forEach((r) => {
      const m = mats[r.material_id];
      lines.push(
        [
          from,
          to,
          r.technician_id ? techName(r.technician_id) : 'All technicians',
          nameOf(r.material_id),
          (m && m.base_unit) || 'pcs',
          num(r.opening),
          num(r.collected),
          num(r.returned),
          num(r.used),
          num(r.damaged),
          num(r.adjustments),
          num(r.closing),
          r.counted === null || r.counted === undefined ? '' : num(r.counted),
          r.count_variance === null || r.count_variance === undefined ? '' : num(r.count_variance),
        ]
          .map(csvEscape)
          .join(',')
      );
    });
    const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `usage-summary_${from}_to_${to}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(a.href);
  }

  const showTechCol = isStore && view === 'tech';
  const presets = [
    ['today', 'Today'],
    ['week', 'This week'],
    ['month', 'This month'],
    ['lastmonth', 'Last month'],
    ['custom', 'Custom'],
  ];

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold">Usage summary</h1>
        <p className="text-sm text-slate-500">
          How much each technician took, used, damaged and returned in a period, and what should be left. Totals only,
          no per-customer detail (that stays in Praxedo).
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {presets.map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => choose(k)}
            className={
              'rounded-lg border px-3 py-1.5 text-sm ' +
              (preset === k
                ? 'border-blue-600 bg-blue-50 text-blue-700'
                : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50')
            }
          >
            {label}
          </button>
        ))}
      </div>

      <div className="grid max-w-3xl gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="From">
          <input
            type="date"
            className={inputCls}
            value={from}
            max={to}
            onChange={(e) => {
              setPreset('custom');
              setFrom(e.target.value);
            }}
          />
        </Field>
        <Field label="To">
          <input
            type="date"
            className={inputCls}
            value={to}
            min={from}
            onChange={(e) => {
              setPreset('custom');
              setTo(e.target.value);
            }}
          />
        </Field>
        {isStore && (
          <>
            <Field label="Technician">
              <select className={inputCls} value={tech} onChange={(e) => setTech(e.target.value)}>
                <option value="">All technicians</option>
                {techs.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.full_name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Show">
              <select className={inputCls} value={view} onChange={(e) => setView(e.target.value)}>
                <option value="tech">By technician</option>
                <option value="total">All combined, by material</option>
              </select>
            </Field>
          </>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button className={btnCls} onClick={exportCsv} disabled={!canExport || busy || !display.length}>
          {busy ? 'Preparing…' : 'Download for Excel'}
        </button>
        {!canExport && (
          <span className="text-xs text-slate-500">Downloading is allowed only for people the owner has permitted.</span>
        )}
      </div>

      {err && <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{err}</div>}
      {!rows && !err && <Spinner />}
      {rows && display.length === 0 && !err && (
        <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
          Nothing in this period.
        </div>
      )}

      {display.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full min-w-[960px] text-sm">
            <thead className="bg-slate-50 text-left text-slate-500">
              <tr>
                {showTechCol && <th className="px-3 py-2 font-normal">Technician</th>}
                <th className="px-3 py-2 font-normal">Material</th>
                <th className="px-3 py-2 font-normal">Held at start</th>
                <th className="px-3 py-2 font-normal">Took</th>
                <th className="px-3 py-2 font-normal">Returned</th>
                <th className="px-3 py-2 font-normal">Used</th>
                <th className="px-3 py-2 font-normal">Damaged</th>
                <th className="px-3 py-2 font-normal">Corrections</th>
                <th className="px-3 py-2 font-normal">Should have left</th>
                <th className="px-3 py-2 font-normal">Counted</th>
              </tr>
            </thead>
            <tbody>
              {display.map((r) => {
                const m = mats[r.material_id];
                const hasCount = r.counted !== null && r.counted !== undefined;
                const diff = num(r.count_variance);
                return (
                  <tr key={r.key} className="border-t border-slate-100">
                    {showTechCol && <td className="px-3 py-2">{techName(r.technician_id)}</td>}
                    <td className="px-3 py-2 font-medium">{nameOf(r.material_id)}</td>
                    <td className="px-3 py-2">{fmtQty(r.opening, m)}</td>
                    <td className="px-3 py-2">{fmtQty(r.collected, m)}</td>
                    <td className="px-3 py-2">{fmtQty(r.returned, m)}</td>
                    <td className="px-3 py-2">{fmtQty(r.used, m)}</td>
                    <td className="px-3 py-2">{fmtQty(r.damaged, m)}</td>
                    <td className="px-3 py-2">{fmtQty(r.adjustments, m)}</td>
                    <td className="px-3 py-2 font-medium">{fmtQty(r.closing, m)}</td>
                    <td className="px-3 py-2">
                      {hasCount ? (
                        <>
                          {fmtQty(r.counted, m)}
                          {Math.abs(diff) > 1e-9 && (
                            <span className="ml-2 rounded bg-red-100 px-1.5 py-0.5 text-xs text-red-800">
                              {diff > 0 ? '+' : ''}
                              {diff}
                            </span>
                          )}
                        </>
                      ) : (
                        <span className="text-slate-400">no count</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default function SummaryPage() {
  return (
    <AppShell>
      <Content />
    </AppShell>
  );
}