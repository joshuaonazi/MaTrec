'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

const cache = new Map();

export default function MaterialImage({ path, name, size = 40 }) {
  const [url, setUrl] = useState(path ? cache.get(path) || null : null);

  useEffect(() => {
    let off = false;
    if (!path) {
      setUrl(null);
      return;
    }
    if (cache.has(path)) {
      setUrl(cache.get(path));
      return;
    }
    supabase.storage
      .from('material-images')
      .createSignedUrl(path, 3600)
      .then(({ data }) => {
        if (off || !data) return;
        cache.set(path, data.signedUrl);
        setUrl(data.signedUrl);
      });
    return () => {
      off = true;
    };
  }, [path]);

  const box = { width: size, height: size };
  if (!url) {
    return (
      <div
        style={box}
        className="flex shrink-0 items-center justify-center rounded-lg bg-slate-100 text-xs text-slate-400"
      >
        {(name || '?').slice(0, 1).toUpperCase()}
      </div>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={url} alt={name || ''} style={box} className="shrink-0 rounded-lg object-cover" />;
}