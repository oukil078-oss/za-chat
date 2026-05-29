import type { Metadata, Viewport } from 'next';
import './globals.css';
import { ToastViewport } from '@/components/ui/Toast';

export const metadata: Metadata = {
  title: 'Za-Chat — Private, real-time messaging',
  description:
    'Za-Chat is a premium, privacy-first messaging platform. Direct messages, private groups, voice notes, camera capture and file sharing — built on a mutual-approval contact graph.',
  keywords: ['chat', 'messaging', 'real-time', 'privacy', 'voice messages', 'groups'],
  authors: [{ name: 'Za-Chat' }],
  openGraph: {
    title: 'Za-Chat — Private, real-time messaging',
    description: 'Messaging that respects your circle. Mutual-approval contacts, voice, media and groups.',
    type: 'website',
  },
};

export const viewport: Viewport = {
  themeColor: '#0a0a0f',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap"
          rel="stylesheet"
        />
        <style>{`:root{--font-sans:'Inter',system-ui,sans-serif}`}</style>
        {/* Apply persisted theme before paint to avoid flash */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('zc-theme')||'dark';var r=document.documentElement;r.classList.remove('dark','light');r.classList.add(t==='light'?'light':'dark');}catch(e){}})();`,
          }}
        />
      </head>
      <body>{children}<ToastViewport /></body>
    </html>
  );
}
