'use client';

import { useCallback, useEffect, useState } from 'react';
import AppShell from '@/components/AppShell';
import Avatar from '@/components/Avatar';
import { useAuth } from '@/components/AuthProvider';
import { supabase } from '@/lib/supabase';
import { ROLES, ROLE_LABEL, PERSON_LABEL } from '@/lib/roles';
import { Field, inputCls, btnCls } from '@/components/ui';

const REG_LABEL = {
  technician: 'a Technician',
  freelancer: 'a Freelancer',
  trainee: 'a Trainee or helper',
  other: 'another role',
};

function toDraft(p) {
  return {
    role: p.role,
    status: p.status,
    person_type: p.person_type,
    team_id: p.team_id || '',
    sponsor_id: p.sponsor_id || '',
    works_under_id: p.works_under_id || '',
    supervisor_id: p.supervisor_id || '',
    id_reference: p.id_reference || '',
    access_end_date: p.access_end_date || '',
    can_export: p.can_export,
  };
}

function withCurrent(options, people, id) {
  const cur = people.find((x) => x.id === id);
  return cur && !options.some((x) => x.id === cur.id) ? [...options, cur] : options;
}

function PersonCard({ p, me, people, teams, reg, onSaved }) {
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
  const sponsorOptions = withCurrent(sponsors, people, d.sponsor_id);

  const underOptions = withCurrent(
    people.filter((x) => x.role === 'technician' && x.status === 'active' && x.id !== p.id),
    people,
    d.works_under_id
  );
  const supervisorOptions = withCurrent(
    people.filter(
      (x) => ['supervisor', 'admin', 'owner'].includes(x.role) && x.status === 'active' && x.id !== p.id
    ),
    people,
    d.supervisor_id
  );
  const showUnder = d.person_type !== 'staff' || !!d.works_under_id;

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
      works_under_id: d.works_under_id || null,
      supervisor_id: d.supervisor_id || null,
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
      <div className="flex flex-wrap items-center gap-3">
        <Avatar path={p.avatar_path} name={p.full_name} size={40} />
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
      </div>

      {reg && (
        <div className="mt-2 rounded-lg bg-blue-50 px-3 py-2 text-xs text-blue-800">
          At sign-up they said they are {REG_LABEL[reg.requested_type] || reg.requested_type}
          {reg.works_under_name ? `, working under the Praxedo account of "${reg.works_under_name}"` : ''}.
        </div>
      )}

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
          <Field label="Sponsor technician" hint="Materials a helper takes are held by the sponsor.">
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
        {showUnder && (
          <Field label="Works under Praxedo account of" hint="The technician whose Praxedo account they use. Co-accountable.">
            <select className={inputCls} value={d.works_under_id} onChange={set('works_under_id')} disabled={locked}>
              <option value="">Nobody (own account)</option>
              {underOptions.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.full_name}{s.role !== 'technician' ? ' (not a technician now)' : ''}
                </option>
              ))}
            </select>
          </Field>
        )}
        <Field label="Supervisor" hint="Flagged on variances later.">
          <select className={inputCls} value={d.supervisor_id} onChange={set('supervisor_id')} disabled={locked}>
            <option value="">No supervisor</option>
            {supervisorOptions.map((s) => (
              <option key={s.id} value={s.id}>
                {s.full_name} ({ROLE_LABEL[s.role]})
              </option>
            ))}
          </select>
        </Field>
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
  const [regs, setRegs] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const [pp, tt, rr] = await Promise.all([
      supabase.from('profiles').select('*').order('created_at', { ascending: true }),
      supabase.from('teams').select('id, name').eq('is_active', true).order('name'),
      supabase.from('registration_info').select('*'),
    ]);
    if (pp.error) setError(pp.error.message);
    else setPeople(pp.data);
    if (!tt.error) setTeams(tt.data);
    if (!rr.error) setRegs(Object.fromEntries((rr.data || []).map((r) => [r.user_id, r])));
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
        <PersonCard key={p.id} p={p} me={me} people={people} teams={teams} reg={regs[p.id]} onSaved={load} />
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