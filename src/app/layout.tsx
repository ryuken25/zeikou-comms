import type { Metadata, Viewport } from 'next';
import { Instrument_Serif, Schibsted_Grotesk } from 'next/font/google';
import './globals.css';

const serif = Instrument_Serif({ subsets: ['latin'], weight: '400', style: ['normal', 'italic'], variable: '--font-serif', display: 'swap' });
const sans = Schibsted_Grotesk({ subsets: ['latin'], variable: '--font-sans', display: 'swap' });

export const metadata: Metadata = {
  metadataBase: new URL('https://zeikou-comms.vercel.app'),
  icons: { icon: '/icon.png', apple: '/apple-icon.png' },
};
export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: dark)', color: '#0E0B16' },
    { media: '(prefers-color-scheme: light)', color: '#F6EFE3' },
  ],
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

/* Runs before first paint: theme, language and playback mode come from the
   visitor's last choice, so nothing flips after load. */
const boot = `(function(){try{var d=document.documentElement,s=localStorage,t=s.getItem('zk-theme');if(t!=='light'&&t!=='dark')t=matchMedia('(prefers-color-scheme: light)').matches?'light':'dark';d.dataset.theme=t;var l=s.getItem('zk-lang');if(['en','ja','id'].indexOf(l)<0){var n=(navigator.language||'').toLowerCase();l=n.indexOf('ja')===0?'ja':(n.indexOf('id')===0||n.indexOf('ms')===0)?'id':'en'}d.dataset.lang=l;d.lang=l;d.dataset.mode=s.getItem('zk-mode')==='audio'?'audio':'video'}catch(e){}})()`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="dark" data-lang="en" data-mode="video" className={`${serif.variable} ${sans.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: boot }} />
        <link rel="preconnect" href="https://i.ytimg.com" />
      </head>
      <body>{children}</body>
    </html>
  );
}
