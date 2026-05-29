'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import { useState } from 'react';
import { MockChat } from '@/components/landing/MockChat';
import {
  IconBolt,
  IconCamera,
  IconLogo,
  IconMic,
  IconShield,
  IconUsers,
  IconImage,
  IconLock,
  IconGlobe,
  IconPlus,
  IconClose,
} from '@/components/ui/icons';

const features = [
  { icon: IconShield, title: 'Mutual-approval contacts', desc: 'No one reaches you uninvited. Both people must accept before a single message can be sent.' },
  { icon: IconBolt, title: 'Realtime, instantly', desc: 'Typing indicators, presence, read receipts and live delivery powered by a hardened WebSocket core.' },
  { icon: IconMic, title: 'Voice messages', desc: 'Record and send voice notes with a live waveform — straight from your mic, on any device.' },
  { icon: IconCamera, title: 'Camera capture', desc: 'Snap a photo from your device camera and send it in a tap. No app switching.' },
  { icon: IconUsers, title: 'Private groups', desc: 'Owner & admin roles, announcement mode, invite links and system events for every change.' },
  { icon: IconImage, title: 'Media & files', desc: 'Drag-drop images and documents, preview in a lightbox, browse a per-chat media gallery.' },
];

const faqs = [
  { q: 'How is Za-Chat different from other messengers?', a: 'Za-Chat is built around a mutual-approval contact graph. You can search someone by email, phone, or username and send a request — but you can only chat once they accept. Privacy is enforced at the database layer, not just the UI.' },
  { q: 'Are my voice notes and files private?', a: 'Messages and media live in conversations only their members can access. Every chat, group, and media route runs server-side authorization checks to prevent unauthorized access.' },
  { q: 'Does it work on mobile?', a: 'Yes. Za-Chat is mobile-first: fast chat switching, a touch-optimized composer, camera capture and voice recording all work great on phones.' },
  { q: 'Can I use my phone number to sign in?', a: 'You can sign up and log in with your email, phone number, or username — whichever you prefer. Each is unique to your account.' },
  { q: 'Is it really real-time?', a: 'Absolutely. Presence, typing, delivery and read receipts propagate over Socket.IO with reconnection handling and message acknowledgements for optimistic UI.' },
];

export default function LandingPage() {
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <div className="min-h-screen aurora overflow-x-hidden">
      {/* Nav */}
      <header className="sticky top-0 z-40">
        <div className="max-w-6xl mx-auto px-5">
          <div className="mt-4 glass rounded-2xl flex items-center gap-3 px-4 py-3">
            <div className="flex items-center gap-2.5">
              <IconLogo />
              <span className="font-bold text-lg tracking-tight">Za-Chat</span>
            </div>
            <nav className="hidden md:flex items-center gap-1 ml-6 text-sm text-zinc-400">
              <a href="#features" className="px-3 py-1.5 rounded-lg hover:text-white hover:bg-white/5 transition">Features</a>
              <a href="#privacy" className="px-3 py-1.5 rounded-lg hover:text-white hover:bg-white/5 transition">Privacy</a>
              <a href="#faq" className="px-3 py-1.5 rounded-lg hover:text-white hover:bg-white/5 transition">FAQ</a>
            </nav>
            <div className="ml-auto flex items-center gap-2">
              <Link href="/login" className="btn-ghost px-4 py-2 text-sm">Log in</Link>
              <Link href="/signup" className="btn-primary px-4 py-2 text-sm">Get started</Link>
            </div>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="max-w-6xl mx-auto px-5 pt-16 md:pt-24 pb-20">
        <div className="grid lg:grid-cols-2 gap-12 lg:gap-8 items-center">
          <div>
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
              className="inline-flex items-center gap-2 glass rounded-full px-3 py-1.5 text-xs font-medium text-brand-200 mb-6"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-brand-400 animate-pulse" />
              Privacy-first messaging, reimagined
            </motion.div>
            <motion.h1
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.05 }}
              className="text-4xl md:text-6xl font-extrabold tracking-tight leading-[1.05]"
            >
              Messaging that
              <br />
              respects{' '}
              <span className="bg-gradient-to-r from-brand-300 via-brand-400 to-pink-400 bg-clip-text text-transparent">
                your circle
              </span>
            </motion.h1>
            <motion.p
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.12 }}
              className="mt-6 text-lg text-zinc-400 max-w-md leading-relaxed"
            >
              Za-Chat is a premium real-time chat platform built on mutual consent. Direct messages,
              private groups, voice notes, camera capture and file sharing — fast, polished, and
              genuinely private.
            </motion.p>
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.19 }}
              className="mt-8 flex flex-wrap items-center gap-3"
            >
              <Link href="/signup" className="btn-primary px-6 py-3.5 text-base">
                Start chatting free
              </Link>
              <Link href="/login" className="btn-ghost px-6 py-3.5 text-base">
                I have an account
              </Link>
            </motion.div>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.4 }}
              className="mt-8 flex items-center gap-6 text-sm text-zinc-500"
            >
              <span className="flex items-center gap-2"><IconLock width={16} height={16} /> End-to-circle privacy</span>
              <span className="flex items-center gap-2"><IconBolt width={16} height={16} /> Real-time core</span>
            </motion.div>
          </div>

          <div className="relative">
            <MockChat />
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="max-w-6xl mx-auto px-5 py-16">
        <div className="text-center max-w-2xl mx-auto mb-14">
          <h2 className="text-3xl md:text-4xl font-bold tracking-tight">Everything a modern conversation needs</h2>
          <p className="mt-4 text-zinc-400">Crafted feature by feature — not a template. Each interaction is intentional, fast and beautiful.</p>
        </div>
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {features.map((f, i) => (
            <motion.div
              key={f.title}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-60px' }}
              transition={{ duration: 0.5, delay: (i % 3) * 0.08 }}
              className="card p-6 group hover:border-brand-500/30 transition-colors"
            >
              <div className="w-11 h-11 rounded-xl bg-brand-500/15 text-brand-300 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                <f.icon width={22} height={22} />
              </div>
              <h3 className="font-semibold text-lg">{f.title}</h3>
              <p className="mt-2 text-sm text-zinc-400 leading-relaxed">{f.desc}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Privacy band */}
      <section id="privacy" className="max-w-6xl mx-auto px-5 py-16">
        <div className="card p-8 md:p-12 relative overflow-hidden">
          <div className="absolute -right-20 -top-20 w-72 h-72 bg-brand-500/10 blur-3xl rounded-full" />
          <div className="relative grid md:grid-cols-2 gap-10 items-center">
            <div>
              <div className="inline-flex items-center gap-2 text-brand-300 text-sm font-medium mb-4">
                <IconShield width={18} height={18} /> The trust layer
              </div>
              <h2 className="text-3xl font-bold tracking-tight">No message until you both say yes</h2>
              <p className="mt-4 text-zinc-400 leading-relaxed">
                Most apps let strangers slide into your DMs. Za-Chat doesn’t. Find people by email,
                phone or username, send a request, and only become reachable once it’s mutually
                accepted. Block, remove, and manage your circle with full control.
              </p>
              <Link href="/signup" className="btn-primary px-5 py-3 mt-7 inline-flex">Build your circle</Link>
            </div>
            <div className="space-y-3">
              {[
                ['You', 'sends a request', '#6c5cf5'],
                ['Maya', 'accepts the invite', '#10b981'],
                ['Both', 'can now chat privately', '#ec4899'],
              ].map(([who, what, c], i) => (
                <motion.div
                  key={who}
                  initial={{ opacity: 0, x: 20 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.12 }}
                  className="flex items-center gap-3 glass rounded-xl px-4 py-3"
                >
                  <span className="w-9 h-9 rounded-full flex items-center justify-center text-white font-semibold" style={{ background: c as string }}>
                    {(who as string)[0]}
                  </span>
                  <span className="text-sm"><b className="text-white">{who}</b> <span className="text-zinc-400">{what}</span></span>
                  <IconGlobe width={16} height={16} className="ml-auto text-zinc-600" />
                </motion.div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="max-w-3xl mx-auto px-5 py-16">
        <h2 className="text-3xl md:text-4xl font-bold tracking-tight text-center mb-10">Questions, answered</h2>
        <div className="space-y-3">
          {faqs.map((f, i) => (
            <div key={i} className="card overflow-hidden">
              <button
                onClick={() => setOpenFaq(openFaq === i ? null : i)}
                className="w-full flex items-center gap-4 px-5 py-4 text-left"
              >
                <span className="font-medium">{f.q}</span>
                <span className={`ml-auto text-zinc-400 transition-transform ${openFaq === i ? 'rotate-45' : ''}`}>
                  {openFaq === i ? <IconClose width={18} height={18} /> : <IconPlus width={18} height={18} />}
                </span>
              </button>
              <motion.div
                initial={false}
                animate={{ height: openFaq === i ? 'auto' : 0, opacity: openFaq === i ? 1 : 0 }}
                className="overflow-hidden"
              >
                <p className="px-5 pb-5 text-sm text-zinc-400 leading-relaxed">{f.a}</p>
              </motion.div>
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="max-w-6xl mx-auto px-5 py-16">
        <div className="card p-10 md:p-16 text-center relative overflow-hidden">
          <div className="absolute inset-0 aurora opacity-60" />
          <div className="relative">
            <h2 className="text-3xl md:text-5xl font-extrabold tracking-tight">Your circle is waiting</h2>
            <p className="mt-4 text-zinc-400 max-w-md mx-auto">Join Za-Chat and start private, real-time conversations in seconds.</p>
            <Link href="/signup" className="btn-primary px-7 py-4 mt-8 inline-flex text-base">Create your account</Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/[0.06] mt-10">
        <div className="max-w-6xl mx-auto px-5 py-10 flex flex-col md:flex-row items-center gap-4 justify-between text-sm text-zinc-500">
          <div className="flex items-center gap-2.5">
            <IconLogo />
            <span className="font-semibold text-zinc-300">Za-Chat</span>
          </div>
          <p>© {new Date().getFullYear()} Za-Chat. Crafted with care.</p>
          <div className="flex gap-4">
            <Link href="/login" className="hover:text-white transition">Log in</Link>
            <Link href="/signup" className="hover:text-white transition">Sign up</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
