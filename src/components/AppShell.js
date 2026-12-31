'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useAuth } from '@/components/AuthProvider';
import Avatar from '@/components/Avatar';
import { ReminderBanners, useReminders } from '@/components/Reminders';
import { Spinner, btnGhostCls } from '@/components/ui';
import { ROLE_LABEL, NAV, accessState } from '@/lib/roles';

function ShellReminders() {
  const { data, reload } = useReminders();
  return (
    <div className="mb-4 empty:hidden">
      <ReminderBanners data={data} reload={reload} compact />
    </div>
  );
}

export default function AppShell({ allow, children }) {
  const { session, profile, loading, signOut } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const state = profile ? accessState(profile) : null;

  useEffect(() => {
    if (loading) return;
    if (!session) router.replace('/login');
    else if (profile && state !== 'active') router.replace('/pending');
  }, [loading, session, profile, state, router]);

  if (loading || !session) return <Spinner />;

  if (!profile) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 p-6 text-center">
        <p>Your profile could not be loaded.</p>
        <button className={btnGhostCls} onClick={signOut}>Sign out</button>
      </div>
    );
  }

  if (state !== 'active') return <Spinner />;

  const allowed = !allow || allow.includes(profile.role);
  const email = session.user && session.user.email;

  return (
    <div className="min-h-screen">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-4 px-4 py-3">
          <span className="font-semibold">Materials Portal</span>
          <nav className="flex flex-wrap gap-1 text-sm">
            {NAV.filter((n) => n.roles.includes(profile.role)).map((n) => (
              <Link
                key={n.href}
                href={n.href}
                className={
                  'rounded-md px-3 py-1.5 ' +
                  (pathname === n.href
                    ? 'bg-blue-50 text-blue-700'
                    : 'text-slate-600 hover:bg-slate-100')
                }
              >
                {n.label}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-3 text-sm">
            <Link
              href="/profile"
              title="My profile"
              className={
                'flex items-center gap-2 rounded-lg px-2 py-1 hover:bg-slate-50 ' +
                (pathname === '/profile' ? 'bg-blue-50' : '')
              }
            >
              <Avatar path={profile.avatar_path} name={profile.full_name} size={36} />
              <span className="leading-tight">
                <span className="block text-slate-800">
                  {profile.full_name}
                  <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                    {ROLE_LABEL[profile.role]}
                  </span>
                </span>
                <span className="block text-xs text-slate-500">{email}</span>
              </span>
            </Link>
            <button onClick={signOut} className={btnGhostCls}>Sign out</button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6">
        {allowed && pathname !== '/home' && <ShellReminders />}
        {allowed ? (
          children
        ) : (
          <p className="rounded-lg bg-amber-50 p-4 text-amber-800">
            You do not have access to this page.
          </p>
        )}
      </main>
    </div>
  );
}