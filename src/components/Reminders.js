'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { friendlyError } from '@/components/ui';
import { fmtTime, setTimezone } from '@/lib/requestUi';

// loads reminders for the signed-in person and refreshes every 5 minutes
export function useReminders() {
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');

  const reload = useCallback(async () => {
    const { data: d, error } = await supabase.rpc('my_reminders');
    if (error) {
      setErr(friendlyError(error));
      return;
    }
    setErr('');
    setTimezone(d.tz);
    setData(d);
  }, []);

  useEffect(() => {
    reload();
    const t = setInterval(reload, 5 * 60 * 1000);
    return () => clearInterval(t);
  }, [reload]);

  return { data, err, reload };
}

const store = (k, v) => {
  try {
    if (v === undefined) return window.localStorage.getItem(k);
    window.localStorage.setItem(k, v);
  } catch {}
  return null;
};

// soft chime and a short vibration (Android), once per kind per day, only while the app is open
function alertOnce(kind, today) {
  if (store('mp_sound') === 'off') return;
  const key = `mp_alert_${today}_${kind}`;
  if (store(key)) return;
  store(key, '1');
  try {
    const C = window.AudioContext || window.webkitAudioContext;
    const ctx = new C();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.connect(g);
    g.connect(ctx.destination);
    o.frequency.value = 880;
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.2, ctx.currentTime + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.6);
    o.start();
    o.stop(ctx.currentTime + 0.65);
  } catch {}
  try {
    if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
  } catch {}
}

export function ReminderBanners({ data, reload, compact }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [sound, setSound] = useState(true);

  useEffect(() => {
    setSound(store('mp_sound') !== 'off');
  }, []);

  const field = data && ['technician', 'helper'].includes(data.role);
  const store_ = data && data.review;
  const late = !!data && data.local_time >= data.second;
  const early = !!data && data.local_time >= data.first;
  const needReport = field && data.holds && !data.reported && !data.no_work;
  const showSecond = needReport && late;
  const showFirst = needReport && early && !late;
  const missing = (data && data.missing) || [];
  const showMissing = store_ && late && missing.length > 0;
  const overdue = field && data.overdue_variances > 0;
  const hasVariance = field && data.open_variances > 0;

  useEffect(() => {
    if (!data) return;
    if (showSecond) alertOnce('second', data.today);
    else if (showFirst) alertOnce('first', data.today);
    if (hasVariance) alertOnce('variance', data.today);
  }, [data, showFirst, showSecond, hasVariance]);

  async function noWork() {
    setBusy(true);
    setErr('');
    const { error } = await supabase.rpc('mark_no_work_today');
    if (error) setErr(friendlyError(error));
    await reload();
    setBusy(false);
  }

  function toggleSound() {
    const next = !sound;
    setSound(next);
    store('mp_sound', next ? 'on' : 'off');
  }

  if (!data) return null;

  return (
    <div className="space-y-3">
      {err && <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{err}</div>}

      {(showFirst || showSecond) && (
        <div
          className={
            'rounded-xl border p-4 text-sm ' +
            (showSecond ? 'border-red-200 bg-red-50 text-red-900' : 'border-amber-200 bg-amber-50 text-amber-900')
          }
        >
          <p className="font-medium">
            {showSecond ? 'Second reminder: ' : ''}You hold materials and today&apos;s usage report has not been sent.
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Link href="/report" className="rounded-lg bg-blue-600 px-3 py-1.5 text-white">
              Send today&apos;s report
            </Link>
            <button
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-slate-700"
              disabled={busy}
              onClick={noWork}
            >
              I did not work today
            </button>
          </div>
        </div>
      )}

      {hasVariance && (
        <div
          className={
            'rounded-xl border p-4 text-sm ' +
            (overdue ? 'border-red-200 bg-red-50 text-red-900' : 'border-amber-200 bg-amber-50 text-amber-900')
          }
        >
          <p className="font-medium">
            {data.open_variances} difference{data.open_variances > 1 ? 's' : ''} found in your count{' '}
            {overdue ? '- the time to explain has passed.' : `- explain before ${fmtTime(data.next_due)}.`}
          </p>
          <Link href="/variances" className="mt-2 inline-block rounded-lg bg-blue-600 px-3 py-1.5 text-white">
            Explain now
          </Link>
        </div>
      )}

      {showMissing && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
          <p className="font-medium">
            No usage report yet today from {missing.length} active technician{missing.length > 1 ? 's' : ''}:
          </p>
          <p className="mt-1">{missing.map((m) => m.name).join(', ')}</p>
          <Link href="/usage" className="mt-2 inline-block underline">
            Open usage reports
          </Link>
        </div>
      )}

      {!compact && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
          <span>
            Company time {data.local_time} ({data.tz})
          </span>
          <span>
            Reminders at {data.first} and {data.second}
          </span>
          <button className="underline" onClick={toggleSound}>
            Reminder sound: {sound ? 'on' : 'off'}
          </button>
        </div>
      )}
    </div>
  );
}