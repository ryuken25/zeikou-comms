import { LANGS, type L } from '@/lib/content/copy';

/**
 * Renders one string in all three languages; CSS on html[data-lang] shows one.
 * Identical strings are rendered once. Works in server and client components.
 */
export function T({ v: raw }: { v: L }) {
  // An empty translation falls back to English rather than leaving a hole.
  const v = { en: raw.en, ja: raw.ja || raw.en, id: raw.id || raw.en };
  if (v.en === v.ja && v.en === v.id) return <>{v.en}</>;
  return (
    <>
      {LANGS.map((k) => (
        <span key={k} data-l={k} lang={k}>
          {v[k]}
        </span>
      ))}
    </>
  );
}
