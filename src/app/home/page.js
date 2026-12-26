'use client';

import AppShell from '@/components/AppShell';
import { useAuth } from '@/components/AuthProvider';
import { ROLE_LABEL } from '@/lib/roles';

const COMING = {
  owner: 'Full control: people, export permissions, audit log, and later all stock and reconciliation screens.',
  admin: 'Manage people, validate stock entries, review variances, and view the audit log.',
  storekeeper: 'Receive stock, validate requests, issue materials, and take returns.',
  supervisor: 'View-only access to requests, usage and reports.',
  technician: 'Request materials, record daily usage and damage, and reconcile at the end of each period.',
  helper: 'Request and record usage under your sponsor technician, with every action stamped with your name.',
};

function HomeBody() {
  const { profile } = useAuth();
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Welcome, {profile.full_name}</h1>
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <p className="text-sm text-slate-500">Your role</p>
        <p className="text-lg font-medium">{ROLE_LABEL[profile.role]}</p>
        <p className="mt-2 text-slate-600">{COMING[profile.role]}</p>
      </div>
      <div className="rounded-xl border border-blue-100 bg-blue-50 p-5 text-sm text-blue-900">
        Stage 1 is complete: sign-in, roles, approval and the audit log. Stock, requests and reconciliation arrive in the next stages.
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