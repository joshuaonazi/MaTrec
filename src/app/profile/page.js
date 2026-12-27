'use client';

import { useState } from 'react';
import AppShell from '@/components/AppShell';
import Avatar from '@/components/Avatar';
import { useAuth } from '@/components/AuthProvider';
import { btnCls, btnGhostCls, friendlyError } from '@/components/ui';
import { ROLE_LABEL, PERSON_LABEL } from '@/lib/roles';
import { supabase } from '@/lib/supabase';

async function toSquareJpeg(file, side = 400) {
  const bmp = await createImageBitmap(file);
  const s = Math.min(bmp.width, bmp.height);
  const canvas = document.createElement('canvas');
  canvas.width = side;
  canvas.height = side;
  canvas.getContext('2d').drawImage(bmp, (bmp.width - s) / 2, (bmp.height - s) / 2, s, s, 0, 0, side, side);
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85));
}

function Content() {
  const { session, profile, reloadProfile } = useAuth();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  async function onPick(e) {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    setErr('');
    setMsg('');
    setBusy(true);
    try {
      let blob;
      try {
        blob = await toSquareJpeg(file);
      } catch {
        throw new Error('Could not read that picture. Please use a JPG or PNG photo.');
      }
      const uid = session.user.id;
      const path = `${profile.company_id}/${uid}/${Date.now()}.jpg`;
      const up = await supabase.storage.from('avatars').upload(path, blob, { contentType: 'image/jpeg' });
      if (up.error) throw up.error;
      const old = profile.avatar_path;
      const { error } = await supabase.rpc('set_my_avatar', { p_path: path });
      if (error) throw error;
      if (old) await supabase.storage.from('avatars').remove([old]);
      await reloadProfile();
      setMsg('Photo updated.');
    } catch (ex) {
      setErr(friendlyError(ex));
    }
    setBusy(false);
  }

  async function removePhoto() {
    setErr('');
    setMsg('');
    setBusy(true);
    try {
      const old = profile.avatar_path;
      const { error } = await supabase.rpc('set_my_avatar', { p_path: null });
      if (error) throw error;
      if (old) await supabase.storage.from('avatars').remove([old]);
      await reloadProfile();
      setMsg('Photo removed.');
    } catch (ex) {
      setErr(friendlyError(ex));
    }
    setBusy(false);
  }

  const rows = [
    ['Name', profile.full_name],
    ['Email', session.user.email],
    ['Role', ROLE_LABEL[profile.role]],
    ['Type', PERSON_LABEL[profile.person_type] || profile.person_type],
  ];

  return (
    <div className="max-w-xl">
      <h1 className="text-2xl font-semibold">My profile</h1>
      <p className="mb-4 text-sm text-slate-500">
        Your photo and name show at the top of every page, so anyone can see who is signed in.
      </p>

      {err && <div className="mb-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">{err}</div>}
      {msg && <div className="mb-3 rounded-lg bg-green-50 p-3 text-sm text-green-700">{msg}</div>}

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center gap-4">
          <Avatar path={profile.avatar_path} name={profile.full_name} size={96} />
          <div className="flex flex-wrap gap-2">
            <label className={btnCls + ' cursor-pointer' + (busy ? ' opacity-50' : '')}>
              {busy ? 'Working…' : profile.avatar_path ? 'Change photo' : 'Upload photo'}
              <input type="file" accept="image/*" className="hidden" disabled={busy} onChange={onPick} />
            </label>
            {profile.avatar_path && (
              <button className={btnGhostCls} disabled={busy} onClick={removePhoto}>
                Remove photo
              </button>
            )}
          </div>
        </div>

        <dl className="mt-5 divide-y divide-slate-100 text-sm">
          {rows.map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4 py-2">
              <dt className="text-slate-500">{k}</dt>
              <dd className="text-slate-800">{v}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}

export default function ProfilePage() {
  return (
    <AppShell>
      <Content />
    </AppShell>
  );
}