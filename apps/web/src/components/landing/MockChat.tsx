'use client';

import { motion } from 'framer-motion';
import { Avatar } from '@/components/ui/Avatar';
import { IconCheckDouble, IconMic, IconPlay, IconSend } from '@/components/ui/icons';

/** A self-contained, animated mock of the chat product for the hero. */
export function MockChat() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 30, rotateX: 8 }}
      animate={{ opacity: 1, y: 0, rotateX: 0 }}
      transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
      className="relative w-full max-w-[420px] mx-auto"
      style={{ perspective: 1200 }}
    >
      <div className="absolute -inset-6 bg-brand-500/20 blur-3xl rounded-[40px]" />
      <div className="relative card overflow-hidden rounded-[28px] border-white/10">
        {/* header */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-white/[0.06] bg-surface-2/80">
          <Avatar name="Maya Cole" accent="#ec4899" size={40} />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-white">Maya Cole</p>
            <p className="text-xs text-emerald-400 flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" /> online
            </p>
          </div>
          <div className="ml-auto flex gap-1.5">
            <span className="w-7 h-7 rounded-full bg-white/[0.05]" />
            <span className="w-7 h-7 rounded-full bg-white/[0.05]" />
          </div>
        </div>

        {/* messages */}
        <div className="px-4 py-5 space-y-3 bg-gradient-to-b from-surface-1 to-surface-0 min-h-[340px]">
          <Bubble side="in" delay={0.3}>Hey! Did the new build ship? 🚀</Bubble>
          <Bubble side="out" delay={0.6}>
            Just pushed it. Voice notes + camera capture are live now.
          </Bubble>

          {/* voice note */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.95 }}
            className="flex justify-start"
          >
            <div className="flex items-center gap-3 bg-surface-3 rounded-2xl rounded-bl-md px-3.5 py-2.5 max-w-[80%]">
              <button className="w-9 h-9 rounded-full bg-brand-500 flex items-center justify-center text-white">
                <IconPlay width={15} height={15} />
              </button>
              <div className="flex items-center gap-[3px] h-6">
                {[8, 16, 10, 22, 14, 18, 9, 24, 12, 16, 7, 20, 11, 15].map((h, i) => (
                  <span
                    key={i}
                    className="w-[3px] rounded-full bg-brand-300/70"
                    style={{ height: h }}
                  />
                ))}
              </div>
              <span className="text-[11px] text-zinc-400">0:14</span>
            </div>
          </motion.div>

          <Bubble side="out" delay={1.25}>
            Incredible. Reactions feel so smooth 🔥
            <span className="flex items-center justify-end gap-1 mt-1 text-[10px] text-brand-200/80">
              12:46 <IconCheckDouble width={14} height={14} className="text-sky-300" />
            </span>
          </Bubble>

          {/* typing */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 1.5 }}
            className="flex justify-start"
          >
            <div className="bg-surface-3 rounded-2xl rounded-bl-md px-4 py-3 text-zinc-400">
              <span className="flex gap-1">
                <span className="typing-dot" />
                <span className="typing-dot" />
                <span className="typing-dot" />
              </span>
            </div>
          </motion.div>
        </div>

        {/* composer */}
        <div className="flex items-center gap-2 px-3 py-3 border-t border-white/[0.06] bg-surface-2/80">
          <div className="flex-1 bg-surface-3 rounded-full px-4 py-2.5 text-sm text-zinc-500">
            Message Maya…
          </div>
          <button className="w-9 h-9 rounded-full bg-white/[0.05] flex items-center justify-center text-zinc-300">
            <IconMic width={17} height={17} />
          </button>
          <button className="w-9 h-9 rounded-full bg-brand-500 flex items-center justify-center text-white">
            <IconSend width={16} height={16} />
          </button>
        </div>
      </div>
    </motion.div>
  );
}

function Bubble({ side, delay, children }: { side: 'in' | 'out'; delay: number; children: React.ReactNode }) {
  const out = side === 'out';
  return (
    <motion.div
      initial={{ opacity: 0, y: 12, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ delay, type: 'spring', stiffness: 300, damping: 24 }}
      className={out ? 'flex justify-end' : 'flex justify-start'}
    >
      <div
        className={
          out
            ? 'max-w-[80%] bg-brand-600 text-white rounded-2xl rounded-br-md px-4 py-2.5 text-sm shadow-[0_8px_24px_-12px_rgba(108,92,245,0.7)]'
            : 'max-w-[80%] bg-surface-3 text-zinc-100 rounded-2xl rounded-bl-md px-4 py-2.5 text-sm'
        }
      >
        {children}
      </div>
    </motion.div>
  );
}
