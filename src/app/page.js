'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/components/AuthProvider';
import { Spinner } from '@/components/ui';
import { accessState } from '@/lib/roles';

export default function Entry() {
  const { session, profile, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (!session) router.replace('/login');
    else if (profile && accessState(profile) === 'active') router.replace('/home');
    else if (profile) router.replace('/pending');
  }, [loading, session, profile, router]);

  return <Spinner />;
}