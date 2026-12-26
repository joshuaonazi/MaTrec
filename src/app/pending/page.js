'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/components/AuthProvider';
import { Spinner, btnCls, btnGhostCls } from '@/components/ui';
import { accessState } from '@/lib/roles';

const TEXT = {
  pending: 'Your account is waiting for approval. An admin will activate it and assign your role.',
  disabled: 'Your account has been disabled. Please contact the admin.',
  expired: 'Your access period has ended. Please contact the admin.',
};

export default function Pending() {
  const { session, profile, loading, signOut, reloadProfile } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (!session) router.replace('/login');
    else if (profile && accessState(profile) === 'active') router.replace('/home');
  }, [loading, session, profile, router]);

  if (loading || !profile) return <Spinner />;
  const state = accessState(profile);

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-md space-y-4 rounded-xl border border-slate-200 bg-white p-6 text-center shadow-sm">
        <h1 className="text-xl font-semibold">Hello, {profile.full_name}</h1>
        <p className="text-slate-600">{TEXT[state] ?? ''}</p>
        <div className="flex justify-center gap-3">
          <button className={btnCls} onClick={reloadProfile}>Check again</button>
          <button className={btnGhostCls} onClick={signOut}>Sign out</button>
        </div>
      </div>
    </div>
  );
}