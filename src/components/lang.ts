'use client';
import { useEffect, useState } from 'react';
import type { Lang } from '@/lib/content/copy';

export const LANG_EVENT = 'zk-lang';

export function currentLang(): Lang {
  if (typeof document === 'undefined') return 'en';
  const l = document.documentElement.dataset.lang;
  return l === 'ja' || l === 'id' ? l : 'en';
}

/** For the few strings that live in attributes (placeholders, aria-labels). */
export function useLang(): Lang {
  const [lang, setLang] = useState<Lang>('en');
  useEffect(() => {
    setLang(currentLang());
    const on = () => setLang(currentLang());
    window.addEventListener(LANG_EVENT, on);
    return () => window.removeEventListener(LANG_EVENT, on);
  }, []);
  return lang;
}
