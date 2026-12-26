export function Spinner({ text = 'Loading…' }) {
  return (
    <div className="flex min-h-screen items-center justify-center text-slate-500">{text}</div>
  );
}

export const inputCls =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-slate-100 disabled:text-slate-500';

export const btnCls =
  'rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50';

export const btnGhostCls =
  'rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50';

export function Field({ label, hint, children }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block text-slate-500">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-slate-400">{hint}</span>}
    </label>
  );
}

export function friendlyError(error) {
  if (!error) return '';
  if (error.code === '23505') return 'That already exists. Please use a different name.';
  if (error.code === '42501') return 'You do not have permission to do that.';
  return error.message;
}