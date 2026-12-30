'use client';

import { useEffect, useState } from 'react';
import AppShell from '@/components/AppShell';
import CountForm from '@/components/CountForm';
import { useAuth } from '@/components/AuthProvider';
import { Spinner, friendlyError } from '@/components/ui';
import { loadCustody, loadMaterials } from '@/lib/usageUi';

function Content() {
  const { session, profile } = useAuth();
  const holder = profile.role === 'helper' ? profile.sponsor_id : session.user.id;
  const [rows, setRows] = useState(null);
  const [mats, setMats] = useState({});
  const [err, setErr] = useState('');

  useEffect(() => {
    (async () => {
      try {
        if (!holder) throw new Error('Your account has no sponsor technician yet. Ask an admin to set one.');
        const [r, m] = await Promise.all([loadCustody(holder), loadMaterials()]);
        setRows(r);
        setMats(m);
      } catch (e) {
        setErr(friendlyError(e));
      }
    })();
  }, [holder]);

  return (
    <div>
      <h1 className="text-2xl font-semibold">Count my materials</h1>
      <p className="mb-4 text-sm text-slate-500">
        Do this at the end of your period. If your count differs from the records you will be asked to explain it
        within 24 hours.
      </p>
      {err && <div className="mb-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">{err}</div>}
      {!rows && !err && <Spinner />}
      {rows && <CountForm rows={rows} mats={mats} technician={null} />}
    </div>
  );
}

export default function CountPage() {
  return (
    <AppShell allow={['technician', 'helper']}>
      <Content />
    </AppShell>
  );
}