'use client';

import AppShell from '@/components/AppShell';
import StockDocForm from '@/components/StockDocForm';

export default function ReceivePage() {
  return (
    <AppShell allow={['owner', 'admin', 'storekeeper']}>
      <StockDocForm type="received" />
    </AppShell>
  );
}