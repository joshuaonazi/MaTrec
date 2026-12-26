'use client';

import AppShell from '@/components/AppShell';
import StockDocForm from '@/components/StockDocForm';

export default function OpeningPage() {
  return (
    <AppShell allow={['owner', 'admin', 'storekeeper']}>
      <StockDocForm type="opening" />
    </AppShell>
  );
}