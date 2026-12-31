'use client';

import Link from 'next/link';
import AppShell from '@/components/AppShell';
import { useAuth } from '@/components/AuthProvider';
import { ReminderBanners, useReminders } from '@/components/Reminders';
import { ROLE_LABEL } from '@/lib/roles';

const ABOUT = {
  owner: 'Full control: people, permissions, write-offs, backups and every report.',
  admin: 'Manage people, review variances and write-offs, and view the audit log.',
  storekeeper: 'Receive stock, validate requests, issue materials, take returns and run spot checks.',
  supervisor: 'View-only access to requests, usage, reconciliation and variances.',
  technician: 'Request materials, report daily usage and damage, return leftovers and count what you hold.',
  helper: 'Work under your sponsor technician, with every action stamped with your name.',
};

function Card({ href, label, value, hot }) {
  return (
    <Link
      href={href}
      className={
        'rounded-xl border bg-white p-4 hover:bg-slate-50 ' + (hot && value > 0 ? 'border-amber-300' : 'border-slate-200')
      }
    >
      <div className="text-2xl font-semibold">{value}</div>
      <div className="text-sm text-slate-500">{label}</div>
    </Link>
  );
}

function HomeBody() {
  const { profile } = useAuth();
  const { data, err, reload } = useReminders();
  const review = data && data.review;
  const field = ['technician', 'helper'].includes(profile.role);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Welcome, {profile.full_name}</h1>

      {err && <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{err}</div>}
      <ReminderBanners data={data} reload={reload} />

      {review && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Card href="/approvals" label="Requests waiting" value={review.pending_requests} hot />
          <Card href="/approvals/returns" label="Returns waiting" value={review.pending_returns} hot />
          <Card href="/variances" label="Variances awaiting a decision" value={review.awaiting_decision} hot />
          <Card href="/variances" label="Open variances" value={review.open_variances} />
        </div>
      )}

      {field && (
        <div className="grid gap-3 sm:grid-cols-3">
          <Link href="/custody" className="rounded-xl border border-slate-200 bg-white p-4 hover:bg-slate-50">
            My custody
          </Link>
          <Link href="/report" className="rounded-xl border border-slate-200 bg-white p-4 hover:bg-slate-50">
            Daily report
          </Link>
          <Link href="/count" className="rounded-xl border border-slate-200 bg-white p-4 hover:bg-slate-50">
            Count what I hold
          </Link>
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <p className="text-sm text-slate-500">Your role</p>
        <p className="text-lg font-medium">{ROLE_LABEL[profile.role]}</p>
        <p className="mt-2 text-slate-600">{ABOUT[profile.role]}</p>
      </div>
    </div>
  );
}

export default function Home() {
  return (
    <AppShell>
      <HomeBody />
    </AppShell>
  );
}