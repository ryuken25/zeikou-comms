# Zeikou comms

Next.js 14 site for Zeikou (vocal covers and mixing) with a small CMS at `/admin`.
Live: https://zeikou-comms.vercel.app

## How it is put together

- **Public page** (`src/app/page.tsx`) is a server component, statically rendered and refreshed every 10 minutes (ISR). Client JS is limited to the song grid + player, the FAQ accordion, the request dialog and the language/theme switch.
- **Languages**: EN / JP / ID. Every string is rendered in all three and CSS on `html[data-lang]` shows one, so switching needs no re-render and nothing flashes. Text lives in `src/lib/content/copy.ts`; the admin can override any key.
- **Themes**: dark (default) and light, palette shared with the Rinnoz site. A tiny inline script in `layout.tsx` applies the saved theme, language and playback mode before first paint.
- **Songs** (`src/lib/youtube.ts`): read from the three playlist RSS feeds plus the channel uploads feed, no API key. Category rules are documented at the top of that file. The last complete fetch is stored in Neon (`_feed` row) and used for any feed YouTube fails to answer, so categories never flip between visits. Admin overrides (category, title, credit), hidden items and manual links are applied on top.
- **Player** (`src/components/player.ts`): one fixed layer; the iframe is never re-parented. Card ⇄ full ⇄ mini transitions animate the 16:9 video box with translate + uniform scale and the panel with real width/height, driven by a spring easing.

## Admin

`/admin` (login at `/admin/login`). Tabs: Lagu (hide with ×, add/delete links, fix category/title/credit, playlist sources), Teks situs (every string, 3 languages), Harga & mixing, FAQ, Urutan section (reorder/hide), Link & kontak, Profil & gambar (avatar and share image via Vercel Blob).

Env (set on Vercel, never commit):

| var | what |
| --- | --- |
| `ADMIN_USERNAME` | login name |
| `ADMIN_PASSWORD_HASH` | `npm run hash-password -- '<password>'` |
| `ADMIN_SESSION_SECRET` | ≥ 32 random chars |
| `DATABASE_URL` | Neon pooled connection string (project `zeikou-cms`) |
| `BLOB_READ_WRITE_TOKEN` | set by connecting the `zeikou-media` Blob store |

Content is one JSONB row per section in table `cms_content` (created automatically). With the database unreachable the site renders the bundled defaults.

## Local dev

```bash
npm install
npm run dev
```
