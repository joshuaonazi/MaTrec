'use client';

import { useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { btnCls, inputCls, friendlyError } from '@/components/ui';
import { lineQty } from '@/lib/requestUi';

// rows: custody rows [{material_id, balance}], mats: map id -> material
// technician: uuid for a spot check, or null when counting your own custody
export default function CountForm({ rows, mats, technician }) {
  const held = (rows || []).filter((r) => Number(r.balance) > 0);
  const [vals, setVals] = useState({});
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [done, setDone] = useState(false);

  const set = (id, k, v) => setVals((s) => ({ ...s, [id]: { ...(s[id] || { packs: '', loose: '' }), [k]: v } }));
  const filled = (id) => {
    const v = vals[id];
    return !!v && (v.packs !== '' || v.loose !== '');
  };
  const allFilled = held.length > 0 && held.every((r) => filled(r.material_id));

  async function submit() {
    if (!window.confirm('Submit this count? It cannot be changed afterwards.')) return;
    setBusy(true);
    setErr('');
    try {
      const p_lines = held.map((r) => ({
        material_id: r.material_id,
        counted: lineQty(vals[r.material_id], mats[r.material_id]),
      }));
      const { error } = await supabase.rpc('submit_count', {
        p_lines,
        p_note: note.trim() || null,
        p_technician: technician || null,
      });
      if (error) throw error;
      setDone(true);
    } catch (e) {
      setErr(friendlyError(e));
    }
    setBusy(false);
  }

  if (done) {
    return (
      <div className="rounded-xl border border-green-200 bg-green-50 p-5 text-sm text-green-800">
        <p className="font-medium">Count recorded.</p>
        <p className="mt-1">
          If anything did not match the records, it now appears under Variances and has to be explained within 24
          hours.
        </p>
        <Link href="/variances" className={btnCls + ' mt-3 inline-block'}>
          Go to Variances
        </Link>
      </div>
    );
  }

  if (held.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
        Nothing is held, so there is nothing to count.
      </div>
    );
  }

  return (
    <div>
      <p className="mb-3 text-sm text-slate-600">
        Physically count what is in hand and enter it for <b>every</b> material below. Enter 0 if you have none. The
        expected quantity is not shown on purpose.
      </p>
      {err && <div className="mb-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">{err}</div>}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {held.map((r) => {
          const m = mats[r.material_id] || {};
          const size = Number(m.pack_size) || 0;
          const v = vals[r.material_id] || { packs: '', loose: '' };
          return (
            <div key={r.material_id} className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 first:border-t-0">
              <div className="text-sm font-medium">{m.name || 'Material'}</div>
              <div className="flex items-center gap-2">
                {size > 0 && (
                  <label className="flex items-center gap-1 text-sm text-slate-500">
                    <input
                      type="number"
                      min="0"
                      step="1"
                      className={inputCls + ' !w-24'}
                      value={v.packs}
                      onChange={(e) => set(r.material_id, 'packs', e.target.value)}
                    />
                    {m.pack_name || 'Pack'}
                  </label>
                )}
                <label className="flex items-center gap-1 text-sm text-slate-500">
                  <input
                    type="number"
                    min="0"
                    step="any"
                    className={inputCls + ' !w-24'}
                    value={v.loose}
                    onChange={(e) => set(r.material_id, 'loose', e.target.value)}
                  />
                  {m.base_unit || 'pcs'}
                </label>
              </div>
            </div>
          );
        })}
      </div>
      <textarea
        className={inputCls + ' mt-3'}
        rows={2}
        placeholder="Note (optional)"
        value={note}
        onChange={(e) => setNote(e.target.value)}
      />
      <button className={btnCls + ' mt-3'} disabled={!allFilled || busy} onClick={submit}>
        {busy ? 'Submitting…' : 'Submit count'}
      </button>
      {!allFilled && <span className="ml-3 text-xs text-slate-500">Enter a number for every material.</span>}
    </div>
  );
}