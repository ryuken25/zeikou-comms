import 'server-only';
import { readRow, saveSection } from './content/store';
import type { Category, SiteContent, Track } from './content/types';

/**
 * Songs come from four public YouTube RSS feeds: the three playlists
 * (covers, mix comms, collabs) and the channel's own uploads. No API key.
 *
 * Why a video lands where it does, in order:
 *   1. an admin override for that video
 *   2. the COLLABS playlist
 *   3. the MIX COMMS playlist, unless the upload is on Kou's own channel and
 *      is tagged 【Zeikou】 alone (his own cover) or pairs him with someone
 *   4. the COVERS playlist and anything else on Kou's channel: a collab if the
 *      title pairs Zeikou with someone (`Zeikou & X`, `X × Zeikou`, `feat.`),
 *      otherwise a cover
 *   5. an upload on someone else's channel that names Zeikou is a collab,
 *      one that does not is a mix Kou did for them
 *
 * The last good fetch is kept in Neon (`_feed`). If YouTube times out or
 * refuses one of the feeds, that feed's videos come from the saved copy
 * instead of vanishing or falling back to an old hand-written list, which is
 * how categories used to flip between visits.
 */

export const FEED_TAG = 'yt-feeds';
const REVALIDATE = 600;

type FeedName = 'covers' | 'mixing' | 'collab' | 'uploads';
type Entry = {
  id: string;
  title: string;
  author: string;
  channelId: string;
  published: string | null;
  views: number | null;
  lists: FeedName[];
};

function decode(s: string) {
  return s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

function parseFeed(xml: string, list: FeedName): Entry[] {
  return xml
    .split('<entry>')
    .slice(1)
    .flatMap((e) => {
      const pick = (re: RegExp) => {
        const m = e.match(re);
        return m ? decode(m[1].trim()) : null;
      };
      const id = pick(/<yt:videoId>(.*?)<\/yt:videoId>/);
      if (!id) return [];
      const views = e.match(/views="(\d+)"/);
      return [
        {
          id,
          title: pick(/<title>([\s\S]*?)<\/title>/) ?? id,
          author: pick(/<author>\s*<name>([\s\S]*?)<\/name>/) ?? '',
          channelId: pick(/<yt:channelId>(.*?)<\/yt:channelId>/) ?? '',
          published: pick(/<published>(.*?)<\/published>/),
          views: views ? Number(views[1]) : null,
          lists: [list],
        },
      ];
    });
}

async function fetchFeed(url: string, list: FeedName): Promise<Entry[]> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 7000);
  try {
    const r = await fetch(url, {
      signal: ctrl.signal,
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; zeikou-comms/2.0)' },
      next: { revalidate: REVALIDATE, tags: [FEED_TAG] },
    });
    if (!r.ok) throw new Error(`${list} feed ${r.status}`);
    const xml = await r.text();
    if (!xml.includes('<feed')) throw new Error(`${list} feed not xml`);
    return parseFeed(xml, list);
  } finally {
    clearTimeout(timer);
  }
}

const ZEIKOU = /zeikou|ゼイコウ|ぜいこう/i;
const SOLO_TAG = /[【\[]\s*zeikou\s*[】\]]/i;
const PAIR =/(zeikou\s*(&|＆|×|\bx\b|\band\b|feat\.?|ft\.?)\s*\S)|(\S\s*(&|＆|×|\bx\b)\s*zeikou)/i;

export function namesWithZeikou(title: string): string[] {
  // Look inside 【...】/[...] blocks and after a trailing " - " for "A & B" style credits.
  const chunks = [...title.matchAll(/[【\[]([^】\]]+)[】\]]/g)].map((m) => m[1]);
  const dash = title.split(/\s[-–]\s/).pop();
  if (dash) chunks.push(dash.replace(/#\S+/g, ''));
  for (const c of chunks) {
    if (!PAIR.test(c)) continue;
    return c
      .split(/\s*(?:&|＆|×|\bx\b|\band\b|,|feat\.?|ft\.?)\s*/i)
      .map((s) => s.trim())
      .filter((s) => s && !ZEIKOU.test(s));
  }
  return [];
}

export function classify(e: Pick<Entry, 'title' | 'channelId' | 'lists'>, ownChannel: string): Category {
  const own = e.channelId === ownChannel;
  const paired = PAIR.test(e.title);
  if (e.lists.includes('collab')) return 'collab';
  if (e.lists.includes('mixing')) {
    if (!own) return 'mixing';
    if (paired) return 'collab';
    // Kou's own upload tagged only 【Zeikou】 is his cover, even if it also sits in MIX COMMS.
    return SOLO_TAG.test(e.title) ? 'covers' : 'mixing';
  }
  if (e.lists.includes('covers')) return paired ? 'collab' : 'covers';
  if (own) return paired ? 'collab' : 'covers';
  return ZEIKOU.test(e.title) ? 'collab' : 'mixing';
}

/** "【歌ってみた】SHADOW SHADOW / AZARI 【Zeikou】#MBNHalloween" -> "SHADOW SHADOW / AZARI" */
export function cleanTitle(raw: string): string {
  let t = raw
    .replace(/[【\[][^】\]]*[】\]]/g, ' ')
    .replace(/#\S+/g, ' ')
    .replace(/[（(]\s*cover(ed)?(\s+by[^)）]*)?\s*[)）]/gi, ' ')
    .replace(/\bcover(ed)?\s+by\s+.+$/i, ' ')
    .replace(/\bcover\b\s*$/i, ' ');
  const parts = t.split(/\s[-–]\s/);
  if (parts.length > 1 && PAIR.test(parts[parts.length - 1])) parts.pop();
  t = parts.join(' - ');
  t = t.replace(/\s{2,}/g, ' ').replace(/^\s*([-–|/]\s+)+/, '').replace(/(\s+[-–|/])+\s*$/, '').trim();
  return t || raw.trim();
}

function creditFor(e: Pick<Entry, 'title' | 'author'>, category: Category): string {
  if (category === 'collab') {
    const names = namesWithZeikou(e.title);
    return names.length ? names.join(', ') : ZEIKOU.test(e.author) ? '' : e.author;
  }
  if (category === 'mixing') {
    const by = e.title.match(/cover(?:ed)?\s+by\s+([^)）\]】#]+)/i);
    return (by ? by[1] : e.author).trim();
  }
  return '';
}

type FeedCache = { entries: Entry[] };

export async function fetchEntries(cfg: SiteContent['videos']['playlists']): Promise<{ entries: Entry[]; live: boolean; failed: FeedName[] }> {
  const sources: [FeedName, string][] = [
    ['covers', cfg.covers && `https://www.youtube.com/feeds/videos.xml?playlist_id=${encodeURIComponent(cfg.covers)}`],
    ['mixing', cfg.mixing && `https://www.youtube.com/feeds/videos.xml?playlist_id=${encodeURIComponent(cfg.mixing)}`],
    ['collab', cfg.collab && `https://www.youtube.com/feeds/videos.xml?playlist_id=${encodeURIComponent(cfg.collab)}`],
    ['uploads', cfg.channel && `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(cfg.channel)}`],
  ].filter((s): s is [FeedName, string] => Boolean(s[1]));

  const settled = await Promise.allSettled(sources.map(([name, url]) => fetchFeed(url, name)));
  const failed: FeedName[] = [];
  const fresh: Entry[] = [];
  settled.forEach((r, i) => {
    if (r.status === 'fulfilled') fresh.push(...r.value);
    else failed.push(sources[i][0]);
  });

  let entries = fresh;
  if (failed.length) {
    const cached = await readRow<FeedCache>('_feed');
    const fromCache = (cached?.data.entries ?? []).flatMap((e) => {
      const lists = e.lists.filter((l) => failed.includes(l));
      return lists.length ? [{ ...e, lists }] : [];
    });
    entries = [...fresh, ...fromCache];
  }

  const byId = new Map<string, Entry>();
  for (const e of entries) {
    const seen = byId.get(e.id);
    if (!seen) byId.set(e.id, { ...e, lists: [...e.lists] });
    else {
      seen.lists = [...new Set([...seen.lists, ...e.lists])];
      if (seen.views == null || (e.views ?? 0) > seen.views) seen.views = e.views;
      if (!seen.published || (e.lists.includes('uploads') && e.published)) seen.published = e.published ?? seen.published;
    }
  }
  const merged = [...byId.values()];

  if (!failed.length && merged.length) {
    // Keep the newest complete picture for the next bad day. Best effort.
    saveSection('_feed', { entries: merged } satisfies FeedCache).catch(() => {});
  }
  return { entries: merged, live: failed.length === 0, failed };
}

export function toTracks(entries: Entry[], content: SiteContent, opts: { includeHidden?: boolean } = {}): Track[] {
  const { overrides, hidden, manual, playlists } = content.videos;
  const hiddenSet = new Set(hidden);
  const tracks: Track[] = [];
  const seen = new Set<string>();

  for (const e of entries) {
    const o = overrides[e.id] ?? {};
    const category = o.category ?? classify(e, playlists.channel);
    seen.add(e.id);
    if (!opts.includeHidden && hiddenSet.has(e.id)) continue;
    tracks.push({
      key: e.id,
      videoId: e.id,
      url: `https://www.youtube.com/watch?v=${e.id}`,
      title: o.title || cleanTitle(e.title),
      rawTitle: e.title,
      credit: o.credit ?? creditFor(e, category),
      author: e.author,
      category,
      published: e.published,
      views: e.views,
      thumb: null,
      source: 'feed',
    });
  }

  for (const m of manual) {
    if (m.videoId && seen.has(m.videoId)) continue; // already fetched from YouTube
    if (!opts.includeHidden && hiddenSet.has(m.key)) continue;
    const o = overrides[m.key] ?? {};
    const category = o.category ?? m.category;
    tracks.push({
      key: m.key,
      videoId: m.videoId,
      url: m.url,
      title: o.title || cleanTitle(m.title),
      rawTitle: m.title,
      credit: o.credit ?? (category === 'mixing' ? m.author : creditFor({ title: m.title, author: m.author }, category)),
      author: m.author,
      category,
      published: m.published ?? m.addedAt,
      views: null,
      thumb: m.thumb,
      source: 'manual',
    });
  }

  return tracks.sort((a, b) => String(b.published ?? '').localeCompare(String(a.published ?? '')));
}

export async function getTracks(content: SiteContent, opts: { includeHidden?: boolean } = {}) {
  const { entries, live, failed } = await fetchEntries(content.videos.playlists);
  return { tracks: toTracks(entries, content, opts), live, failed };
}

/** Title, author and thumbnail for a pasted link (YouTube oEmbed). */
export function parseYouTubeId(url: string): string | null {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\.|^m\.|^music\./, '');
    if (host === 'youtu.be') return u.pathname.slice(1).split('/')[0] || null;
    if (host === 'youtube.com') {
      if (u.searchParams.get('v')) return u.searchParams.get('v');
      const m = u.pathname.match(/^\/(shorts|embed|live|v)\/([A-Za-z0-9_-]{6,20})/);
      if (m) return m[2];
    }
  } catch {
    /* not a url */
  }
  return null;
}

export async function lookupLink(url: string): Promise<{ videoId: string | null; title: string; author: string; thumb: string | null }> {
  const videoId = parseYouTubeId(url);
  if (videoId) {
    try {
      const r = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`)}`, {
        cache: 'no-store',
      });
      if (r.ok) {
        const j = (await r.json()) as { title?: string; author_name?: string };
        return { videoId, title: j.title ?? videoId, author: j.author_name ?? '', thumb: null };
      }
    } catch {
      /* fall through */
    }
    return { videoId, title: '', author: '', thumb: null };
  }
  return { videoId: null, title: '', author: '', thumb: null };
}
