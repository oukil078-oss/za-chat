'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/store/auth';
import { connectSocket, disconnectSocket } from '@/lib/socket';
import { useChat } from '@/store/chat';
import { Spinner } from '@/components/ui/Spinner';
import { IconLogo } from '@/components/ui/icons';

export function AppGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { user, initialized, init } = useAuth();
  const { bindSocket, unbindSocket, loadConversations } = useChat();
  const [booted, setBooted] = useState(false);

  useEffect(() => {
    if (!initialized) init();
  }, [initialized, init]);

  useEffect(() => {
    if (initialized && !user) {
      router.replace('/login');
    }
  }, [initialized, user, router]);

  useEffect(() => {
    if (user) {
      const socket = connectSocket();
      bindSocket(user.id);
      loadConversations().finally(() => setBooted(true));
      return () => {
        unbindSocket();
        disconnectSocket();
      };
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  if (!initialized || (user && !booted)) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 aurora">
        <IconLogo width={44} height={44} />
        <Spinner className="text-brand-400" size={22} />
      </div>
    );
  }

  if (!user) return null;

  return <>{children}</>;
}
