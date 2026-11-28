'use client';
import { useEffect, useState } from 'react';
import { LANGS, LANG_LABEL, type Lang } from '@/lib/content/copy';
import { LANG_EVENT, currentLang } from './lang';

export default function NavTools() {
  const [lang, setLang] = useState<Lang>('en');
  useEffect(() => setLang(currentLang()), []);

  const pick = (l: Lang) => {
    const d = document.documentElement;
    d.dataset.lang = l;
    d.lang = l;
    try { localStorage.setItem('zk-lang', l); } catch {}
    setLang(l);
    window.dispatchEvent(new Event(LANG_EVENT));
  };

  const flipTheme = () => {
    const d = document.documentElement;
    const next = d.dataset.theme === 'light' ? 'dark' : 'light';
    d.setAttribute('data-theme-switching', '');
    d.dataset.theme = next;
    try { localStorage.setItem('zk-theme', next); } catch {}
    window.setTimeout(() => d.removeAttribute('data-theme-switching'), 360);
  };

  return (
    <>
      <div className="seg" role="group" aria-label="language">
        {LANGS.map((l) => (
          <button key={l} type="button" aria-pressed={lang === l} onClick={() => pick(l)}>
            {LANG_LABEL[l]}
          </button>
        ))}
      </div>
      <button type="button" className="icon-btn theme-btn" onClick={flipTheme} aria-label="switch light or dark">
        <svg className="moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" /></svg>
        <svg className="sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4" /><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4" /></svg>
      </button>
    </>
  );
}
