'use client';

import { useCallback, useEffect, useState } from 'react';
import AppShell from '@/components/AppShell';
import { useAuth } from '@/components/AuthProvider';
import QtyInput from '@/components/QtyInput';
import ReportCard, { CancelReport } from '@/components/ReportCard';
import { Field, Spinner, btnCls, inputCls, friendlyError } from '@/components/ui';
import { db, addDays, fmtQty, lineQty, todayLagos } from '@/lib/requestUi';
import { loadCustody, loadMaterials, loadReports } from '@/lib/usageUi';

const EMPTY = { used: { packs: '', loose: '' }, damaged: { packs: '', loose: '' }, note: '' };

function Content() {
  const { session, profile } = useAuth();
  const uid = session.user.id;
  const holder = profile.role === 'helper' ? profile.sponsor_id : uid;

  const [ready, setReady] = useState(false);
  const [held, setHeld] = useState([]);
  const [mats, setMats] = useState({});
  const [techs, setTechs] = useState([]);
  const [recent, setRecent] = useState(null);
  const [date, setDate] = useState(todayLagos());
  const [wu, setWu] = useState(profile.works_under_id || '');
  const [vals, setVals] = useState({});
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  const load = useCallback(async () => {
    try {
      if (!holder) throw new Error('Your account has no sponsor technician yet. Ask an admin to set one.');
      const [h, m, t, r] = await Promise.all([
        loadCustody(holder),
        loadMaterials(),
        db.from('technician_names').select('id, full_name').order('full_name'),
        loadReports(),
      ]);
      setHeld(h);
      setMats(m);
      setTechs(t.data || []);
      setRecent(r);
    } catch (e) {
      setErr(friendlyError(e));
    }
    setReady(true);
  }, [holder]);

  useEffect(() => {
    load();
  }, [load]);

  const get = (id) => vals[id] || EMPTY;
  const set = (id, patch) => setVals((s) => ({ ...s, [id]: { ...(s[id] || EMPTY), ...patch } }));

  async function submit(e) {
    e.preventDefault();
    setErr('');
    setMsg('');
    const lines = [];
    for (const h of held) {
      const v = vals[h.material_id];
      if (!v) continue;
      const m = mats[h.material_id];
      const used = lineQty(v.used, m);
      const dam = lineQty(v.damaged, m);
      if (used + dam <= 0) continue;
      if (used + dam > h.balance) return setErr(`You hold only ${fmtQty(h.balance, m)} of ${m.name}.`);
      if (dam > 0 && !v.note.trim()) return setErr(`Please explain the damage to ${m.name}.`);
      lines.push({ material_id: h.material_id, used, damaged: dam, damage_note: v.note || null });
    }
    if (!lines.length) return setErr('Enter what you used or what was damaged.');

    setBusy(true);
    const { error } = await db.rpc('submit_usage_report', {
      p_date: date,
      p_lines: lines,
      p_note: note || null,
      p_worked_under: wu || null,
    });
    setBusy(false);
    if (error) return setErr(friendlyError(error));
    setVals({});
    setNote('');
    setMsg('Report submitted.');
    load();
  }

  if (!ready) return <Spinner />;

  const today = todayLagos();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Daily report</h1>
        <p className="text-sm text-slate-500">
          Report what you used and what was damaged. It comes off the materials you hold.
        </p>
      </div>

      {err && <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{err}</div>}
      {msg && <div className="rounded-lg bg-green-50 p-3 text-sm text-green-700">{msg}</div>}

      {held.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
          You are not holding any materials, so there is nothing to report.
        </div>
      ) : (
        <form onSubmit={submit} className="max-w-2xl space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Date of work" hint="Up to 7 days back. Reports for earlier days are marked late.">
              <input
                type="date"
                className={inputCls}
                value={date}
                min={addDays(today, -7)}
                max={today}
                onChange={(e) => setDate(e.target.value)}
                required
              />
            </Field>
            <Field label="Praxedo account used" hint="Leave as it is unless you worked under another technician's account.">
              <select className={inputCls} value={wu} onChange={(e) => setWu(e.target.value)}>
                <option value="">{profile.works_under_id ? 'My usual account' : 'My own account'}</option>
                {techs
                  .filter((t) => t.id !== uid)
                  .map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.full_name}
                    </option>
                  ))}
              </select>
            </Field>
          </div>

          <div className="space-y-3">
            {held.map((h) => {
              const m = mats[h.material_id];
              const v = get(h.material_id);
              const dam = lineQty(v.damaged, m);
              return (
                <div key={h.material_id} className="rounded-lg border border-slate-200 bg-white p-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="font-medium">{m ? m.name : 'Material'}</span>
                    <span className="text-xs text-slate-500">You hold {fmtQty(h.balance, m)}</span>
                  </div>
                  <div className="mt-2 grid gap-3 sm:grid-cols-2">
                    <div>
                      <div className="mb-1 text-xs text-slate-500">Used</div>
                      <QtyInput
                        material={m}
                        packs={v.used.packs}
                        loose={v.used.loose}
                        onChange={(q) => set(h.material_id, { used: q })}
                      />
                    </div>
                    <div>
                      <div className="mb-1 text-xs text-slate-500">Damaged</div>
                      <QtyInput
                        material={m}
                        packs={v.damaged.packs}
                        loose={v.damaged.loose}
                        onChange={(q) => set(h.material_id, { damaged: q })}
                      />
                    </div>
                  </div>
                  {dam > 0 && (
                    <input
                      className={inputCls + ' mt-2'}
                      placeholder="What happened to the damaged items? (required)"
                      value={v.note}
                      onChange={(e) => set(h.material_id, { note: e.target.value })}
                    />
                  )}
                </div>
              );
            })}
          </div>

          <Field label="Note (optional)" hint="For example the site or job.">
            <input className={inputCls} value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>

          <button className={btnCls} disabled={busy}>
            {busy ? 'Submitting…' : 'Submit report'}
          </button>
        </form>
      )}

      <div>
        <h2 className="mb-3 text-lg font-semibold">Recent reports</h2>
        {recent && recent.reports.length === 0 && (
          <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
            No reports yet.
          </div>
        )}
        <div className="space-y-3">
          {recent &&
            recent.reports.map((r) => {
              const canCancel =
                r.status === 'submitted' &&
                r.reported_by === uid &&
                Date.now() - new Date(r.created_at).getTime() < 24 * 3600 * 1000;
              return (
                <ReportCard key={r.id} rep={r} lines={recent.lines[r.id]} names={recent.names} mats={recent.mats}>
                  {r.worked_under_id === uid && r.technician_id !== uid && (
                    <div className="mb-2 text-xs text-amber-700">Made under your Praxedo account.</div>
                  )}
                  {canCancel && <CancelReport id={r.id} onDone={load} />}
                </ReportCard>
              );
            })}
        </div>
      </div>
    </div>
  );
}

export default function ReportPage() {
  return (
    <AppShell allow={['technician', 'helper']}>
      <Content />
    </AppShell>
  );
}