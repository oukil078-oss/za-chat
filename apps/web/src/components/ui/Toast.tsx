'use client';

import { create } from 'zustand';
import { AnimatePresence, motion } from 'framer-motion';
import { cn } from '@/lib/utils';

type ToastKind = 'success' | 'error' | 'info';
interface ToastItem {
  id: string;
  message: string;
  kind: ToastKind;
}

interface ToastState {
  toasts: ToastItem[];
  push: (message: string, kind?: ToastKind) => void;
  remove: (id: string) => void;
}

export const useToast = create<ToastState>((set) => ({
  toasts: [],
  push: (message, kind = 'info') => {
    const id = Math.random().toString(36).slice(2);
    set((s) => ({ toasts: [...s.toasts, { id, message, kind }] }));
    setTimeout(() => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })), 3800);
  },
  remove: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));

export function toast(message: string, kind?: ToastKind) {
  useToast.getState().push(message, kind);
}

export function ToastViewport() {
  const { toasts, remove } = useToast();
  return (
    <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[100] flex flex-col gap-2 items-center pointer-events-none">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 400, damping: 30 }}
            onClick={() => remove(t.id)}
            className={cn(
              'pointer-events-auto cursor-pointer glass rounded-xl px-4 py-3 text-sm font-medium shadow-panel flex items-center gap-2.5 max-w-sm',
              t.kind === 'success' && 'text-emerald-300',
              t.kind === 'error' && 'text-rose-300',
              t.kind === 'info' && 'text-zinc-200',
            )}
          >
            <span
              className={cn(
                'w-2 h-2 rounded-full shrink-0',
                t.kind === 'success' && 'bg-emerald-400',
                t.kind === 'error' && 'bg-rose-400',
                t.kind === 'info' && 'bg-brand-400',
              )}
            />
            {t.message}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
