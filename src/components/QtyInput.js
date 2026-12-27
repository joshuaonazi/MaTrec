'use client';

import { inputCls } from '@/components/ui';

// Quantity entry: packs + loose pieces (or just pieces when the material has no pack)
export default function QtyInput({ material, packs, loose, onChange, disabled }) {
  const hasPack = material && Number(material.pack_size) > 0;
  return (
    <div className="flex flex-wrap items-center gap-2">
      {hasPack && (
        <>
          <input
            type="number"
            min="0"
            step="1"
            disabled={disabled}
            className={inputCls + ' !w-24'}
            value={packs}
            onChange={(e) => onChange({ packs: e.target.value, loose })}
            placeholder="0"
          />
          <span className="text-xs text-slate-500">{material.pack_name || 'Pack'} +</span>
        </>
      )}
      <input
        type="number"
        min="0"
        step="any"
        disabled={disabled}
        className={inputCls + ' !w-24'}
        value={loose}
        onChange={(e) => onChange({ packs, loose: e.target.value })}
        placeholder="0"
      />
      <span className="text-xs text-slate-500">{(material && material.base_unit) || 'pcs'}</span>
    </div>
  );
}