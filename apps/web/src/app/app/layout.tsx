'use client';

import { AppGuard } from '@/components/app/AppGuard';
import { NavRail } from '@/components/app/NavRail';

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppGuard>
      <div className="h-[100dvh] flex overflow-hidden bg-surface-0">
        <NavRail />
        <main className="flex-1 min-w-0 flex">{children}</main>
      </div>
    </AppGuard>
  );
}
