'use client';

import { useEffect, useState } from 'react';
import AppShell from '@/components/AppShell';
import CountForm from '@/components/CountForm';
import { supabase } from '@/lib/supabase';
import { Spinner, inputCls, friendlyError } from '@/components/ui';
import { loadCustody, loadMaterials } from '@/lib/usageUi';

function Content() {
  const [techs, setTechs] = useState(null);
  const [mats, setMats] = useState({});
  const [tech, setTech] = useState('');
  const [rows, setRows] = useState(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const [t, m] = await Promise.all([
          supabase.from('technician_names').select('id, full_name').order('full_name'),
          loadMaterials(),
        ]);
        if (t.error) throw t.error;
        setTechs(t.data || []);
        setMats(m);
      } catch (e) {
        setErr(friendlyError(e));
      }
    })();
  }, []);

  async function pick(id) {
    setTech(id);
    setRows(null);
    setErr('');
    if (!id) return;
    try {
      setRows(await loadCustody(id));
    } catch (e) {
      setErr(friendlyError(e));
    }
  }

  return (
    <div>
      <h1 className="text-2xl font-semibold">Spot check</h1>
      <p className="mb-4 text-sm text-slate-500">
        Pick a technician, count what they physically have in hand, and enter it. A difference from the records
        becomes a variance they must explain within 24 hours.
      </p>
      {err && <div className="mb-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">{err}</div>}
      {!techs && !err && <Spinner />}
      {techs && (
        <select className={inputCls + ' mb-4 max-w-sm'} value={tech} onChange={(e) => pick(e.target.value)}>
          <option value="">Choose technician…</option>
          {techs.map((t) => (
            <option key={t.id} value={t.id}>
              {t.full_name}
            </option>
          ))}
        </select>
      )}
      {tech && !rows && !err && <Spinner />}
      {tech && rows && <CountForm key={tech} rows={rows} mats={mats} technician={tech} />}
    </div>
  );
}

export default function SpotCheckPage() {
  return (
    <AppShell allow={['owner', 'admin', 'storekeeper']}>
      <Content />
    </AppShell>
  );
}