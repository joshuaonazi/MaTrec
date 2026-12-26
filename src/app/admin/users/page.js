'use client';

import { useCallback, useEffect, useState } from 'react';
import AppShell from '@/components/AppShell';
import { useAuth } from '@/components/AuthProvider';
import { supabase } from '@/lib/supabase';
import { ROLES, ROLE_LABEL, PERSON_LABEL } from '@/lib/roles';
import { Field, inputCls, btnCls } from '@/components/ui';

function toDraft(p) {
  return {
    role: p.role,
    status: p.status,
    person_type: p.person_type,
    team_id: p.team_id || '',
    sponsor_id: p.sponsor_id || '',
    id_reference: p.id_reference || '',
    access_end_date: p.access_end_date || '',
    can_export: p.can_export,
  };
}

function PersonCard({ p, me, people, teams, onSaved }) {
  const isMe = p.id === me.id;
  const iAmOwner = me.role === 'owner';
  const locked = p.role === 'owner' && !iAmOwner;
  const [d, setD] = useState(toDraft(p));
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setD(toDraft(p));
  }, [p]);

  const sponsors = people.filter((x) => x.role === 'technician' && x.status === 'active');
  const current = people.find((x) => x.id === d.sponsor_id);
  const sponsorOptions =
    current && !sponsors.some((x) => x.id === current.id) ? [...sponsors, current] : sponsors;

  const dirty = JSON.stringify(d) !== JSON.stringify(toDraft(p));
  const set = (k) => (e) => {
    setMsg(null);
    setD({ ...d, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  };

  async function save() {
    setMsg(null);
    if (d.role === 'helper' && d.status === 'active' && !d.sponsor_id) {
      setMsg({ ok: false, text: 'A helper needs a sponsor technician before being activated.' });
      return;
    }
    setBusy(true);
    const patch = {
      role: d.role,
      status: d.status,
      person_type: d.person_type,
      team_id: d.team_id || null,
      sponsor_id: d.role === 'helper' ? d.sponsor_id || null : null,
      id_reference: d.id_reference.trim() || null,
      access_end_date: d.access_end_date || null,
    };
    if (iAmOwner) patch.can_export = d.can_export;
    const { error } = await supabase.from('profiles').update(patch).eq('id', p.id);
    setBusy(false);
    if (error) setMsg({ ok: false, text: error.message });
    else {
      setMsg({ ok: true, text: 'Saved' });
      onSaved();
    }
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="font-medium">{p.full_name}</span>
        <span className="text-sm text-slate-500">{p.email}</span>
        {isMe && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs">You</span>}
        {p.status === 'pending' && (
          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-800">
            Waiting for approval
          </span>
        )}
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Role">
          <select className={inputCls} value={d.role} onChange={set('role')} disabled={locked || isMe}>
            {ROLES.filter((r) => r !== 'owner' || iAmOwner || p.role === 'owner').map((r) => (
              <option key={r} value={r}>{ROLE_LABEL[r]}</option>
            ))}
          </select>
        </Field>
        <Field label="Status">
          <select className={inputCls} value={d.status} onChange={set('status')} disabled={locked || isMe}>
            <option value="pending">Pending</option>
            <option value="active">Active</option>
            <option value="disabled">Disabled</option>
          </select>
        </Field>
        <Field label="Person type">
          <select className={inputCls} value={d.person_type} onChange={set('person_type')} disabled={locked}>
            {Object.entries(PERSON_LABEL).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
        </Field>
        <Field label="Team">
          <select className={inputCls} value={d.team_id} onChange={set('team_id')} disabled={locked}>
            <option value="">No team</option>
            {teams.map((t) => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
        </Field>
        <Field label="ID reference">
          <input className={inputCls} value={d.id_reference} onChange={set('id_reference')} disabled={locked} />
        </Field>
        <Field label="Access ends on (optional)">
          <input className={inputCls} type="date" value={d.access_end_date} onChange={set('access_end_date')} disabled={locked} />
        </Field>
        {d.role === 'helper' && (
          <Field label="Sponsor technician">
            <select className={inputCls} value={d.sponsor_id} onChange={set('sponsor_id')} disabled={locked}>
              <option value="">Choose…</option>
              {sponsorOptions.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.full_name}{s.role !== 'technician' ? ' (not a technician now)' : ''}
                </option>
              ))}
            </select>
          </Field>
        )}
        <Field label="Can download Excel exports">
          <label className="flex items-center gap-2 py-2">
            <input type="checkbox" checked={d.can_export} onChange={set('can_export')} disabled={!iAmOwner} />
            <span className="text-slate-600">{iAmOwner ? 'Allowed' : 'Owner only'}</span>
          </label>
        </Field>
      </div>

      <div className="mt-4 flex items-center gap-3">
        <button className={btnCls} onClick={save} disabled={!dirty || busy || locked}>
          {busy ? 'Saving…' : 'Save changes'}
        </button>
        {msg && (
          <span className={'text-sm ' + (msg.ok ? 'text-green-600' : 'text-red-600')}>{msg.text}</span>
        )}
      </div>
    </div>
  );
}

function UsersBody() {
  const { profile: me } = useAuth();
  const [people, setPeople] = useState([]);
  const [teams, setTeams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const [pp, tt] = await Promise.all([
      supabase.from('profiles').select('*').order('created_at', { ascending: true }),
      supabase.from('teams').select('id, name').eq('is_active', true).order('name'),
    ]);
    if (pp.error) setError(pp.error.message);
    else setPeople(pp.data);
    if (!tt.error) setTeams(tt.data);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return <p className="text-slate-500">Loading…</p>;
  if (error) return <p className="text-red-600">{error}</p>;

  const sorted = [...people].sort(
    (a, b) => (a.status === 'pending' ? 0 : 1) - (b.status === 'pending' ? 0 : 1)
  );
  const pending = people.filter((p) => p.status === 'pending').length;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold">People</h1>
        <p className="text-sm text-slate-500">
          {people.length} accounts{pending > 0 ? `, ${pending} waiting for approval` : ''}. Every change is recorded in the audit log.
        </p>
      </div>
      {sorted.map((p) => (
        <PersonCard key={p.id} p={p} me={me} people={people} teams={teams} onSaved={load} />
      ))}
    </div>
  );
}

export default function UsersPage() {
  return (
    <AppShell allow={['owner', 'admin']}>
      <UsersBody />
    </AppShell>
  );
}