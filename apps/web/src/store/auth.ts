'use client';

import { create } from 'zustand';
import { apiFetch, setAccessToken, setOnUnauthorized } from '@/lib/api';
import type { UserPublic } from '@/lib/types';

interface AuthState {
  user: UserPublic | null;
  loading: boolean;
  initialized: boolean;
  init: () => Promise<void>;
  setUser: (u: UserPublic | null) => void;
  login: (identifier: string, password: string) => Promise<void>;
  signup: (data: { email: string; phone: string; username: string; password: string; displayName?: string }) => Promise<void>;
  logout: () => Promise<void>;
  refreshMe: () => Promise<void>;
}

export const useAuth = create<AuthState>((set, get) => ({
  user: null,
  loading: false,
  initialized: false,

  init: async () => {
    setOnUnauthorized(() => {
      setAccessToken(null);
      set({ user: null });
    });
    try {
      // Try refresh first (cookie) to get a fresh access token, then /me
      await apiFetch('/api/auth/refresh', { method: 'POST' }).then((d: any) => {
        if (d?.accessToken) setAccessToken(d.accessToken);
        if (d?.user) set({ user: d.user });
      });
    } catch {
      // not logged in
    } finally {
      set({ initialized: true });
    }
  },

  setUser: (u) => set({ user: u }),

  login: async (identifier, password) => {
    set({ loading: true });
    try {
      const data: any = await apiFetch('/api/auth/login', {
        method: 'POST',
        body: { identifier, password },
      });
      setAccessToken(data.accessToken);
      set({ user: data.user });
    } finally {
      set({ loading: false });
    }
  },

  signup: async (payload) => {
    set({ loading: true });
    try {
      const data: any = await apiFetch('/api/auth/signup', { method: 'POST', body: payload });
      setAccessToken(data.accessToken);
      set({ user: data.user });
    } finally {
      set({ loading: false });
    }
  },

  logout: async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      /* ignore */
    }
    setAccessToken(null);
    set({ user: null });
  },

  refreshMe: async () => {
    try {
      const data: any = await apiFetch('/api/auth/me');
      set({ user: data.user });
    } catch {
      /* ignore */
    }
  },
}));
