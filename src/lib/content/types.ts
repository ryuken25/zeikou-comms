import { z } from 'zod';
import { COPY, COPY_KEYS, DEFAULT_FAQ, DEFAULT_INCLUDED, type CopyKey, type L } from './copy';

export const CATEGORIES = ['covers', 'collab', 'mixing'] as const;
export type Category = (typeof CATEGORIES)[number];

export const SECTION_IDS = ['works', 'mixing', 'faq', 'cta'] as const;
export type SectionId = (typeof SECTION_IDS)[number];
export const SECTION_LABEL: Record<SectionId, string> = {
  works: 'Daftar lagu (cover / kolab / mixing)',
  mixing: 'Mixing & harga',
  faq: 'FAQ',
  cta: 'Ajakan penutup',
};

export const ICONS = ['youtube', 'x', 'mail', 'discord', 'instagram', 'tiktok', 'twitch', 'spotify', 'soundcloud', 'link'] as const;
export type IconId = (typeof ICONS)[number];

const str = (max: number) => z.string().max(max);
const lText = (max = 600) => z.object({ en: str(max), ja: str(max), id: str(max) });
const safeUrl = z
  .string()
  .max(500)
  .refine((u) => /^(https:\/\/|mailto:)/i.test(u), 'Link harus diawali https:// atau mailto:');
const imgUrl = z
  .string()
  .max(500)
  .refine((u) => /^(\/|https:\/\/)/.test(u), 'URL gambar tidak valid');
const ytId = z.string().regex(/^[A-Za-z0-9_-]{6,20}$/);

export const copySchema = z.record(z.string(), lText(1200)).refine(
  (rec) => Object.keys(rec).every((k) => (COPY_KEYS as string[]).includes(k)),
  'Ada kunci teks yang tidak dikenal',
);

export const faqSchema = z.array(z.object({ q: lText(300), a: lText(1500) })).max(30);

export const termsSchema = z.object({ included: z.array(lText(300)).max(20) });

export const sectionsSchema = z.object({
  order: z.array(z.enum(SECTION_IDS)).refine((a) => a.length === SECTION_IDS.length && new Set(a).size === a.length, 'Urutan section tidak lengkap'),
  hidden: z.array(z.enum(SECTION_IDS)),
});

export const linksSchema = z
  .array(z.object({ label: str(60).min(1), handle: str(80), url: safeUrl, icon: z.enum(ICONS) }))
  .max(12);

export const profileSchema = z.object({
  name: str(40).min(1),
  kana: str(40),
  email: z.string().max(120).email(),
  avatar: imgUrl.nullable(),
  ogImage: imgUrl.nullable(),
});

export const manualItemSchema = z.object({
  key: z.string().regex(/^[A-Za-z0-9_-]{4,40}$/),
  videoId: ytId.nullable(),
  url: z.string().max(500).refine((u) => /^https:\/\//.test(u), 'Link harus https://'),
  title: str(200).min(1),
  author: str(120),
  thumb: imgUrl.nullable(),
  category: z.enum(CATEGORIES),
  published: z.string().max(40).nullable(),
  addedAt: z.string().max(40),
});
export type ManualItem = z.infer<typeof manualItemSchema>;

export const videosSchema = z.object({
  playlists: z.object({
    covers: str(64),
    mixing: str(64),
    collab: str(64),
    channel: str(64),
  }),
  hidden: z.array(z.string().max(40)).max(500),
  overrides: z.record(
    z.string().max(40),
    z.object({ category: z.enum(CATEGORIES).optional(), title: str(200).optional(), credit: str(120).optional() }),
  ),
  manual: z.array(manualItemSchema).max(200),
});

export const contentSchema = z.object({
  copy: copySchema,
  faq: faqSchema,
  terms: termsSchema,
  sections: sectionsSchema,
  links: linksSchema,
  profile: profileSchema,
  videos: videosSchema,
});
export type SiteContent = z.infer<typeof contentSchema>;
export type ContentSection = keyof SiteContent;
export const CONTENT_SECTIONS = Object.keys(contentSchema.shape) as ContentSection[];

export function defaultContent(): SiteContent {
  return {
    copy: {},
    faq: structuredClone(DEFAULT_FAQ),
    terms: { included: structuredClone(DEFAULT_INCLUDED) },
    sections: { order: [...SECTION_IDS], hidden: [] },
    links: [
      { label: 'YouTube', handle: '@zeikouch', url: 'https://www.youtube.com/@zeikouch', icon: 'youtube' },
      { label: 'X', handle: '@Zeikou_Ch', url: 'https://x.com/Zeikou_Ch', icon: 'x' },
      { label: 'Email', handle: 'zeikou.uta@gmail.com', url: 'mailto:zeikou.uta@gmail.com', icon: 'mail' },
    ],
    profile: { name: 'Zeikou', kana: 'ぜいこう', email: 'zeikou.uta@gmail.com', avatar: null, ogImage: null },
    videos: {
      playlists: {
        covers: 'PL_OfizlA86cHWo1Mg7KfLfF__irmOK7hr',
        mixing: 'PL_OfizlA86cFuK64xrb-4I1SiOB66d0pR',
        collab: 'PL_OfizlA86cGpSaDF4wmunJL8Lpz4LBeP',
        channel: 'UCKw-FdF0DPlKoRGwCFBcQQA',
      },
      hidden: [],
      overrides: {},
      manual: [],
    },
  };
}

/** Bundled text with the stored override for that key, if any. */
export function textOf(content: SiteContent, key: CopyKey): L {
  const o = content.copy[key];
  const base = COPY[key];
  if (!o) return base;
  return { en: o.en || base.en, ja: o.ja || base.ja, id: o.id || base.id };
}

/** One video card as the public page renders it. */
export type Track = {
  key: string;
  videoId: string | null;
  url: string;
  title: string;
  rawTitle: string;
  credit: string;
  author: string;
  category: Category;
  published: string | null;
  views: number | null;
  thumb: string | null;
  source: 'feed' | 'manual';
};
