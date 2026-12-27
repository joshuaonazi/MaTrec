'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

const cache = new Map(); // path -> { url, exp }

function initials(name) {
  const parts = String(name || '?').trim().split(/\s+/).filter(Boolean);
  return ((parts[0] || '?')[0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

export default function Avatar({ path, name, size = 36 }) {
  const [url, setUrl] = useState(null);

  useEffect(() => {
    let live = true;
    if (!path) {
      setUrl(null);
      return;
    }
    const hit = cache.get(path);
    if (hit && hit.exp > Date.now()) {
      setUrl(hit.url);
      return;
    }
    supabase.storage
      .from('avatars')
      .createSignedUrl(path, 3600)
      .then(({ data }) => {
        if (!live || !data) return;
        cache.set(path, { url: data.signedUrl, exp: Date.now() + 50 * 60 * 1000 });
        setUrl(data.signedUrl);
      });
    return () => {
      live = false;
    };
  }, [path]);

  const style = { width: size, height: size, fontSize: Math.round(size / 2.8) };

  if (url) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={url} alt={name || 'Profile'} style={style} className="shrink-0 rounded-full object-cover" />
    );
  }
  return (
    <span
      style={style}
      className="flex shrink-0 items-center justify-center rounded-full bg-blue-100 font-medium text-blue-700"
    >
      {initials(name)}
    </span>
  );
}