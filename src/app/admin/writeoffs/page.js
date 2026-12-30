'use client';

import { useCallback, useEffect, useState } from 'react';
import AppShell from '@/components/AppShell';
import { supabase } from '@/lib/supabase';
import { Spinner, btnCls, btnGhostCls, friendlyError } from '@/components/ui';
import { fmtTime } from '@/lib/requestUi';

function Content() {
  const [people, setPeople] = useState(null);
  const [perms, setPerms] = useState({});
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    try {
      const [p, w] = await Promise.all([
        supabase.from('profiles').select('id, full_name, status').eq('role', 'storekeeper').order('full_name'),
        supabase.from('write_off_permissions').select('user_id, is_active, changed_at'),
      ]);
      if (p.error) throw p.error;
      if (w.error) throw w.error;
      setPeople(p.data || []);
      setPerms(Object.fromEntries((w.data || []).map((x) => [x.user_id, x])));
    } catch (e) {
      setErr(friendlyError(e));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function toggle(id, allow) {
    setBusy(id);
    setErr('');
    try {
      const { error } = await supabase.rpc('set_write_off_permission', { p_user: id, p_allowed: allow });
      if (error) throw error;
      await load();
    } catch (e) {
      setErr(friendlyError(e));
    }
    setBusy('');
  }

  return (
    <div>
      <h1 className="text-2xl font-semibold">Write-off access</h1>
      <p className="mb-4 text-sm text-slate-500">
        Admin and Owner can always decide on variances. A storekeeper can only do so while you switch this on for
        them. Switch it off at any time. Every decision records who made it.
      </p>
      {err && <div className="mb-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">{err}</div>}
      {!people && !err && <Spinner />}
      {people && people.length === 0 && (
        <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
          There are no storekeepers yet.
        </div>
      )}
      <div className="space-y-3">
        {(people || []).map((p) => {
          const on = !!(perms[p.id] && perms[p.id].is_active);
          return (
            <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
              <div>
                <div className="font-medium">{p.full_name}</div>
                <div className="text-xs text-slate-500">
                  {on ? 'Can write off variances' : 'Cannot write off variances'}
                  {perms[p.id] && ` · changed ${fmtTime(perms[p.id].changed_at)}`}
                </div>
              </div>
              <button
                className={on ? btnGhostCls : btnCls}
                disabled={busy === p.id}
                onClick={() => toggle(p.id, !on)}
              >
                {on ? 'Switch off' : 'Switch on'}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function WriteOffAccessPage() {
  return (
    <AppShell allow={['owner']}>
      <Content />
    </AppShell>
  );
}