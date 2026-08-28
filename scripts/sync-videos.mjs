/* Regenerates data/videos.json from the three YouTube playlists.
 *
 * data/videos.json is the fallback the site renders when /api/videos cannot
 * reach YouTube. It used to be hand-maintained, which is how five of its ten
 * entries ended up with collab and mixing swapped: visitors who hit the live
 * feed saw the right categories, visitors who hit the fallback saw the wrong
 * ones. Same page, two answers, depending on whether YouTube happened to
 * respond. Run this instead of editing the file by hand.
 *
 *     node scripts/sync-videos.mjs
 *
 * Thumbnails already sitting in assets/<id>.jpg are kept, so the fallback
 * stays fully self-hosted and does not lean on i.ytimg.com.
 */
import { readFile, writeFile, readdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

// Shared with api/videos.js. Keep the two lists identical.
const FEEDS = [
  { id: "PL_OfizlA86cHWo1Mg7KfLfF__irmOK7hr", category: "covers" },
  { id: "PL_OfizlA86cFuK64xrb-4I1SiOB66d0pR", category: "mixing" },
  { id: "PL_OfizlA86cGpSaDF4wmunJL8Lpz4LBeP", category: "collab" },
];

// A video can sit in more than one playlist. Highest priority wins, so the
// result never depends on which fetch resolved first.
const PRIORITY = { collab: 3, mixing: 2, covers: 1 };

function decode(s) {
  return String(s)
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'").replace(/&amp;/g, "&");
}

function parseFeed(xml, category) {
  return xml.split("<entry>").slice(1).flatMap((e) => {
    const pick = (re) => { const m = e.match(re); return m ? decode(m[1].trim()) : null; };
    const id = pick(/<yt:videoId>(.*?)<\/yt:videoId>/);
    if (!id) return [];
    const views = e.match(/views="(\d+)"/);
    const dur = e.match(/duration="(\d+)"/);
    return [{
      id,
      title: pick(/<title>(.*?)<\/title>/),
      url: `https://www.youtube.com/watch?v=${id}`,
      thumb: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
      category,
      published: pick(/<published>(.*?)<\/published>/),
      views: views ? parseInt(views[1], 10) : null,
      duration: dur ? parseInt(dur[1], 10) : null,
    }];
  });
}

async function main() {
  const perFeed = await Promise.all(FEEDS.map(async ({ id, category }) => {
    const r = await fetch(`https://www.youtube.com/feeds/videos.xml?playlist_id=${id}`);
    if (!r.ok) throw new Error(`playlist ${category} responded ${r.status}`);
    return parseFeed(await r.text(), category);
  }));

  const byId = new Map();
  for (const v of perFeed.flat()) {
    const seen = byId.get(v.id);
    if (!seen || PRIORITY[v.category] > PRIORITY[seen.category]) byId.set(v.id, v);
  }

  const local = new Set(
    (await readdir(join(ROOT, "assets")).catch(() => []))
      .filter((f) => f.endsWith(".jpg"))
      .map((f) => f.replace(/\.jpg$/, "")),
  );

  const videos = [...byId.values()]
    .map((v) => (local.has(v.id) ? { ...v, thumb: `/assets/${v.id}.jpg` } : v))
    .sort((a, b) => String(b.published).localeCompare(String(a.published)));

  const out = join(ROOT, "data", "videos.json");
  const before = JSON.parse(await readFile(out, "utf8").catch(() => "[]"));
  const wasById = new Map(before.map((v) => [v.id, v.category]));

  await writeFile(out, JSON.stringify(videos, null, 2) + "\n", "utf8");

  const moved = videos.filter((v) => wasById.has(v.id) && wasById.get(v.id) !== v.category);
  console.log(`wrote ${videos.length} videos to data/videos.json`);
  for (const [cat] of Object.entries(PRIORITY)) {
    console.log(`  ${cat.padEnd(7)} ${videos.filter((v) => v.category === cat).length}`);
  }
  if (moved.length) {
    console.log(`\ncorrected ${moved.length} categories:`);
    moved.forEach((v) => console.log(`  ${v.id}  ${wasById.get(v.id)} -> ${v.category}  ${v.title.slice(0, 44)}`));
  }
  const missing = videos.filter((v) => !local.has(v.id));
  if (missing.length) {
    console.log(`\n${missing.length} without a local thumbnail (falls back to i.ytimg.com):`);
    missing.forEach((v) => console.log(`  ${v.id}  ${v.title.slice(0, 44)}`));
  }
}

main().catch((err) => { console.error(err.message); process.exit(1); });
