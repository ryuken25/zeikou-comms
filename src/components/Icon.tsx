import type { IconId } from '@/lib/content/types';

const P: Record<string, JSX.Element> = {
  youtube: <path fill="currentColor" d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2 31 31 0 0 0 0 12a31 31 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1A31 31 0 0 0 24 12a31 31 0 0 0-.5-5.8ZM9.6 15.8V8.2l6.4 3.8-6.4 3.8Z" />,
  x: <path fill="currentColor" d="M18.244 2H21.5l-7.11 8.123L22.75 22h-6.547l-5.13-6.704L5.205 22H1.947l7.604-8.69L1.5 2h6.713l4.635 6.128L18.244 2Zm-1.142 17.91h1.804L7.232 3.98H5.296L17.102 19.91Z" />,
  mail: <g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="2.5" y="4.5" width="19" height="15" rx="2.5" /><path d="M3 6.5l9 6.5 9-6.5" /></g>,
  discord: <path fill="currentColor" d="M20.3 4.4A19.8 19.8 0 0 0 15.4 3l-.6 1.3a18.4 18.4 0 0 0-5.5 0L8.6 3a19.7 19.7 0 0 0-4.9 1.5C.6 9.1-.3 13.7.1 18.2a19.9 19.9 0 0 0 6 3l1.3-2a12.9 12.9 0 0 1-2-1l.5-.4a14.2 14.2 0 0 0 12.2 0l.5.4c-.6.4-1.3.7-2 1l1.3 2a19.8 19.8 0 0 0 6-3c.5-5.2-.8-9.8-3.6-13.8ZM8 15.4c-1.2 0-2.2-1.1-2.2-2.4S6.8 10.6 8 10.6s2.2 1.1 2.2 2.4-1 2.4-2.2 2.4Zm8 0c-1.2 0-2.2-1.1-2.2-2.4s1-2.4 2.2-2.4 2.2 1.1 2.2 2.4-1 2.4-2.2 2.4Z" />,
  instagram: <g fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4.2" /><circle cx="17.3" cy="6.7" r="1" fill="currentColor" stroke="none" /></g>,
  tiktok: <path fill="currentColor" d="M16.6 2h-3.4v13.4a3 3 0 1 1-2.1-2.9V9a6.4 6.4 0 1 0 5.5 6.4V8.6a8 8 0 0 0 4.6 1.5V6.7a4.7 4.7 0 0 1-4.6-4.7Z" />,
  twitch: <path fill="currentColor" d="M4.3 2 3 5.4v14h4.7V22h2.6l2.6-2.6h3.8L22 14.1V2H4.3Zm15.9 11.3-2.9 3h-4.7l-2.6 2.5v-2.5H6V3.8h14.2v9.5ZM16.6 7.1v5.2h-1.8V7.1h1.8Zm-4.8 0v5.2H10V7.1h1.8Z" />,
  spotify: <path fill="currentColor" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm4.6 14.4a.6.6 0 0 1-.9.2c-2.4-1.5-5.4-1.8-8.9-1a.6.6 0 1 1-.3-1.2c3.9-.9 7.2-.5 9.9 1.1.3.2.4.6.2.9Zm1.2-2.7a.8.8 0 0 1-1.1.3c-2.7-1.7-6.9-2.2-10.1-1.2a.8.8 0 1 1-.5-1.5c3.7-1.1 8.3-.6 11.4 1.3.4.2.5.7.3 1.1Zm.1-2.8C14.7 9 9.4 8.8 6.3 9.7a1 1 0 1 1-.6-1.8c3.5-1.1 9.4-.9 13.1 1.3a1 1 0 0 1-.9 1.7Z" />,
  soundcloud: <path fill="currentColor" d="M1 15.5h.6l.3-2.4-.3-2.4H1l-.3 2.4.3 2.4Zm2 .5h.6l.3-3-.3-4.4H3l-.3 4.4.3 3Zm2 0h.7l.3-3.5L5.7 7H5l-.3 5.5.3 3.5Zm2 0h.7l.3-3.6L7.7 6.5H7l-.3 5.9.3 3.6Zm2 0h.8l.2-3.7-.2-7.1H9l-.2 7.1.2 3.7Zm2.4 0H20a3.6 3.6 0 0 0 0-7.2c-.4 0-.9.1-1.3.3A5.6 5.6 0 0 0 13.1 4c-.6 0-1.2.1-1.7.3v11.7Z" />,
  link: <g fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M10 14a4 4 0 0 0 5.7 0l3.1-3.1a4 4 0 0 0-5.7-5.7l-1 1" /><path d="M14 10a4 4 0 0 0-5.7 0l-3.1 3.1a4 4 0 0 0 5.7 5.7l1-1" /></g>,
};

export function BrandIcon({ name }: { name: IconId }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      {P[name] ?? P.link}
    </svg>
  );
}

export const IconPlay = () => (
  <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" className="i-play">
    <path d="M5.2 3.05v9.9c0 .55.6.88 1.05.6l7.2-4.95a.72.72 0 0 0 0-1.2l-7.2-4.95a.72.72 0 0 0-1.05.6z" />
  </svg>
);
export const IconPause = () => (
  <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" className="i-pause">
    <rect x="3.6" y="2.6" width="3" height="10.8" rx="1" />
    <rect x="9.4" y="2.6" width="3" height="10.8" rx="1" />
  </svg>
);
