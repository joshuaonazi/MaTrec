'use client';

import { useCallback, useEffect, useState } from 'react';
import AppShell from '@/components/AppShell';
import { useAuth } from '@/components/AuthProvider';
import { supabase } from '@/lib/supabase';
import { Field, inputCls, btnCls, friendlyError } from '@/components/ui';

function SettingsBody() {
  const { profile } = useAuth();
  const isOwner = profile.role === 'owner';
  const [name, setName] = useState('');
  const [origName, setOrigName] = useState('');
  const [s, setS] = useState(null);
  const [touched, setTouched] = useState(false);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [c, st] = await Promise.all([
      supabase.from('companies').select('*').eq('id', profile.company_id).maybeSingle(),
      supabase.from('settings').select('*').eq('company_id', profile.company_id).maybeSingle(),
    ]);
    const err = c.error || st.error;
    if (err || !c.data || !st.data) {
      setError(friendlyError(err) || 'Settings not found.');
      return;
    }
    setName(c.data.name);
    setOrigName(c.data.name);
    setS({
      max_holding_days: st.data.max_holding_days,
      reminder_first: st.data.reminder_first.slice(0, 5),
      reminder_second: st.data.reminder_second.slice(0, 5),
      variance_deadline_hours: st.data.variance_deadline_hours,
      block_requests_on_open_variance: st.data.block_requests_on_open_variance,
    });
    setTouched(false);
  }, [profile.company_id]);

  useEffect(() => {
    load();
  }, [load]);

  const set = (k) => (e) => {
    setMsg(null);
    setTouched(true);
    setS({ ...s, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  };

  async function save() {
    setMsg(null);
    const days = Number(s.max_holding_days);
    const hrs = Number(s.variance_deadline_hours);
    if (!name.trim()) return setMsg({ ok: false, text: 'Company name cannot be empty.' });
    if (!Number.isInteger(days) || days < 1 || days > 14)
      return setMsg({ ok: false, text: 'Maximum holding days must be a whole number from 1 to 14.' });
    if (!Number.isInteger(hrs) || hrs < 1 || hrs > 168)
      return setMsg({ ok: false, text: 'Explanation deadline must be a whole number of hours from 1 to 168.' });

    setBusy(true);
    if (isOwner && name.trim() !== origName) {
      const r = await supabase.from('companies').update({ name: name.trim() }).eq('id', profile.company_id);
      if (r.error) {
        setBusy(false);
        return setMsg({ ok: false, text: friendlyError(r.error) });
      }
    }
    const r2 = await supabase
      .from('settings')
      .update({
        max_holding_days: days,
        reminder_first: s.reminder_first,
        reminder_second: s.reminder_second,
        variance_deadline_hours: hrs,
        block_requests_on_open_variance: s.block_requests_on_open_variance,
        updated_at: new Date().toISOString(),
      })
      .eq('company_id', profile.company_id);
    setBusy(false);
    if (r2.error) return setMsg({ ok: false, text: friendlyError(r2.error) });
    setMsg({ ok: true, text: 'Saved' });
    load();
  }

  if (error) return <p className="text-red-600">{error}</p>;
  if (!s) return <p className="text-slate-500">Loading…</p>;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold">Settings</h1>
        <p className="text-sm text-slate-500">
          These rules apply to the whole company. Several of them start working in later stages.
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Company name" hint={isOwner ? '' : 'Only the Owner can change this.'}>
            <input
              className={inputCls}
              value={name}
              disabled={!isOwner}
              onChange={(e) => {
                setMsg(null);
                setTouched(true);
                setName(e.target.value);
              }}
            />
          </Field>
          <Field label="Maximum holding period (days)" hint="How long a technician may hold materials (1 to 14).">
            <input className={inputCls} type="number" min="1" max="14" value={s.max_holding_days} onChange={set('max_holding_days')} />
          </Field>
          <Field label="First reminder (evening)">
            <input className={inputCls} type="time" value={s.reminder_first} onChange={set('reminder_first')} />
          </Field>
          <Field label="Second reminder (evening)">
            <input className={inputCls} type="time" value={s.reminder_second} onChange={set('reminder_second')} />
          </Field>
          <Field label="Deadline to explain a variance (hours)" hint="1 to 168 hours.">
            <input className={inputCls} type="number" min="1" max="168" value={s.variance_deadline_hours} onChange={set('variance_deadline_hours')} />
          </Field>
          <Field label="Blocking switch">
            <label className="flex items-center gap-2 py-2">
              <input type="checkbox" checked={s.block_requests_on_open_variance} onChange={set('block_requests_on_open_variance')} />
              <span className="text-slate-600">Block new requests while a variance is unexplained</span>
            </label>
          </Field>
        </div>
        <div className="mt-4 flex items-center gap-3">
          <button className={btnCls} onClick={save} disabled={!touched || busy}>
            {busy ? 'Saving…' : 'Save changes'}
          </button>
          {msg && <span className={'text-sm ' + (msg.ok ? 'text-green-600' : 'text-red-600')}>{msg.text}</span>}
        </div>
      </div>
    </div>
  );
}

export default function SettingsPage() {
  return (
    <AppShell allow={['owner', 'admin']}>
      <SettingsBody />
    </AppShell>
  );
}