import { db } from '@/lib/requestUi';

const group = (rows, key) => {
  const o = {};
  (rows || []).forEach((r) => {
    (o[r[key]] = o[r[key]] || []).push(r);
  });
  return o;
};

export async function loadMaterials() {
  const { data, error } = await db
    .from('materials')
    .select('id, name, code, base_unit, pack_name, pack_size, is_active');
  if (error) throw error;
  return Object.fromEntries((data || []).map((m) => [m.id, m]));
}

export async function loadNames() {
  const { data, error } = await db.from('people_names').select('id, full_name');
  if (error) throw error;
  return Object.fromEntries((data || []).map((p) => [p.id, p.full_name]));
}

// what a technician currently holds (only items with a positive balance)
export async function loadCustody(holderId) {
  const { data, error } = await db
    .from('custody_balances')
    .select('material_id, balance, last_movement')
    .eq('technician_id', holderId);
  if (error) throw error;
  return (data || [])
    .map((r) => ({ material_id: r.material_id, balance: Number(r.balance), last_movement: r.last_movement }))
    .filter((r) => r.balance > 0);
}

export async function loadReports() {
  const { data: reports, error } = await db
    .from('usage_reports')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) throw error;
  const ids = (reports || []).map((r) => r.id);
  const [lines, names, mats] = await Promise.all([
    ids.length
      ? db.from('usage_report_lines').select('*').in('report_id', ids)
      : Promise.resolve({ data: [] }),
    loadNames(),
    loadMaterials(),
  ]);
  if (lines.error) throw lines.error;
  return { reports: reports || [], lines: group(lines.data, 'report_id'), names, mats };
}

export async function loadReturns(status) {
  let q = db.from('return_documents').select('*').order('created_at', { ascending: false }).limit(100);
  if (status && status !== 'all') q = q.eq('status', status);
  const { data: returns, error } = await q;
  if (error) throw error;
  const ids = (returns || []).map((r) => r.id);
  const [lines, names, mats] = await Promise.all([
    ids.length
      ? db.from('return_document_lines').select('*').in('return_id', ids)
      : Promise.resolve({ data: [] }),
    loadNames(),
    loadMaterials(),
  ]);
  if (lines.error) throw lines.error;
  return { returns: returns || [], lines: group(lines.data, 'return_id'), names, mats };
}