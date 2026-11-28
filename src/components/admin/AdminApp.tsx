'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { COPY_GROUPS, LANGS, type L, type Lang } from '@/lib/content/copy';
import {
  CATEGORIES,
  ICONS,
  SECTION_LABEL,
  type Category,
  type ContentSection,
  type ManualItem,
  type SiteContent,
  type Track,
} from '@/lib/content/types';

type Payload = {
  content: SiteContent;
  source: 'db' | 'default';
  tracks: Track[];
  live: boolean;
  failed: string[];
  defaults: Record<string, L>;
  dbOk: boolean;
  blobOk: boolean;
};
type Tab = 'songs' | 'texts' | 'mixing' | 'faq' | 'order' | 'links' | 'profile';
const TABS: [Tab, string][] = [
  ['songs', 'Lagu'],
  ['texts', 'Teks situs'],
  ['mixing', 'Harga & mixing'],
  ['faq', 'FAQ'],
  ['order', 'Urutan section'],
  ['links', 'Link & kontak'],
  ['profile', 'Profil & gambar'],
];
const TAB_SECTIONS: Record<Tab, ContentSection[]> = {
  songs: [],
  texts: ['copy'],
  mixing: ['copy', 'terms'],
  faq: ['faq'],
  order: ['sections'],
  links: ['links', 'profile'],
  profile: ['profile'],
};
const CAT_LABEL: Record<Category, string> = { covers: 'Cover', collab: 'Kolab', mixing: 'Mixing' };
const LANG_NAME: Record<Lang, string> = { en: 'English', ja: '日本語', id: 'Indonesia' };
const emptyL = (): L => ({ en: '', ja: '', id: '' });
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const thumbOf = (t: { thumb: string | null; videoId: string | null }) =>
  t.thumb || (t.videoId ? `https://i.ytimg.com/vi/${t.videoId}/mqdefault.jpg` : '/avatar-192.webp');

async function api<T = Record<string, unknown>>(url: string, init?: RequestInit): Promise<T & { ok: boolean; error?: string }> {
  const r = await fetch(url, { cache: 'no-store', ...init }).catch(() => null);
  if (!r) return { ok: false, error: 'Tidak bisa terhubung ke server.' } as T & { ok: boolean; error?: string };
  if (r.status === 401) {
    window.location.href = '/admin/login';
    return { ok: false, error: 'Sesi habis.' } as T & { ok: boolean; error?: string };
  }
  return (await r.json().catch(() => ({ ok: false, error: `Server menjawab ${r.status}` }))) as T & { ok: boolean; error?: string };
}

export default function AdminApp() {
  const [data, setData] = useState<Payload | null>(null);
  const [draft, setDraft] = useState<SiteContent | null>(null);
  const [tab, setTab] = useState<Tab>('songs');
  const [toast, setToast] = useState<{ msg: string; bad?: boolean } | null>(null);
  const [saving, setSaving] = useState(false);

  const flash = useCallback((msg: string, bad = false) => {
    setToast({ msg, bad });
    window.setTimeout(() => setToast(null), bad ? 5000 : 2600);
  }, []);

  const load = useCallback(async () => {
    const j = await api<Payload>('/api/admin/content');
    if (!j.ok) return flash(j.error || 'Gagal memuat data.', true);
    setData(j);
    setDraft(clone(j.content));
  }, [flash]);

  useEffect(() => {
    load();
    try {
      const t = sessionStorage.getItem('zk-admin-tab') as Tab | null;
      if (t && TABS.some(([k]) => k === t)) setTab(t);
    } catch {}
  }, [load]);

  const dirty = useMemo(() => {
    if (!data || !draft) return [] as ContentSection[];
    return (Object.keys(draft) as ContentSection[]).filter((k) => k !== 'videos' && !same(draft[k], data.content[k]));
  }, [data, draft]);

  const saveSections = async (keys: ContentSection[], src: SiteContent) => {
    for (const k of keys) {
      const j = await api<{ data: unknown }>('/api/admin/content', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ section: k, data: src[k] }),
      });
      if (!j.ok) {
        flash(j.error || 'Gagal menyimpan.', true);
        return false;
      }
    }
    return true;
  };

  const saveAll = async () => {
    if (!draft) return;
    setSaving(true);
    const ok = await saveSections(dirty, draft);
    setSaving(false);
    if (ok) {
      setData((d) => (d ? { ...d, content: { ...d.content, ...Object.fromEntries(dirty.map((k) => [k, clone(draft[k])])) } } : d));
      flash('Tersimpan. Situs sudah memakai versi baru.');
    }
  };

  /** Songs tab saves on every action, so X and delete feel instant. */
  const saveVideos = async (videos: SiteContent['videos'], msg: string) => {
    if (!data || !draft) return;
    const prev = data.content.videos;
    setDraft({ ...draft, videos });
    setData({ ...data, content: { ...data.content, videos } });
    const ok = await saveSections(['videos'], { ...draft, videos });
    if (ok) {
      flash(msg);
      const j = await api<Payload>('/api/admin/content');
      if (j.ok) setData((d) => (d ? { ...d, tracks: j.tracks, live: j.live, failed: j.failed } : d));
    } else {
      setDraft((d) => (d ? { ...d, videos: prev } : d));
      setData((d) => (d ? { ...d, content: { ...d.content, videos: prev } } : d));
    }
  };

  const pickTab = (t: Tab) => {
    setTab(t);
    try { sessionStorage.setItem('zk-admin-tab', t); } catch {}
  };

  const logout = async () => {
    await fetch('/api/admin/logout', { method: 'POST' });
    window.location.href = '/admin/login';
  };

  if (!data || !draft) {
    return (
      <div className="login">
        <p className="muted">Memuat…</p>
        {toast ? <div className={`toast${toast.bad ? ' bad' : ''}`}>{toast.msg}</div> : null}
      </div>
    );
  }

  const set = <K extends ContentSection>(k: K, v: SiteContent[K]) => setDraft({ ...draft, [k]: v });
  const dirtyHere = dirty.filter((k) => TAB_SECTIONS[tab].includes(k));

  return (
    <>
      <header className="adm-top">
        <div className="in">
          <img src={draft.profile.avatar || '/avatar-192.webp'} alt="" />
          <h1>
            Admin Zeikou
            <small>{data.dbOk ? (data.source === 'db' ? 'Tersambung ke database' : 'Database belum ada isi, memakai bawaan') : 'Database belum diset, perubahan tidak bisa disimpan'}</small>
          </h1>
          <a className="b" href="/" target="_blank" rel="noopener">Lihat situs ↗</a>
          <button className="b" onClick={logout}>Keluar</button>
        </div>
        <nav className="adm-tabs" role="tablist">
          {TABS.map(([k, label]) => (
            <button key={k} role="tab" aria-selected={tab === k} onClick={() => pickTab(k)}>
              {label}
              {dirty.some((d) => TAB_SECTIONS[k].includes(d)) ? ' •' : ''}
            </button>
          ))}
        </nav>
      </header>

      <main className="adm-body">
        {tab === 'songs' ? <Songs data={data} videos={draft.videos} save={saveVideos} flash={flash} reload={load} /> : null}
        {tab === 'texts' ? <Texts copy={draft.copy} defaults={data.defaults} onChange={(c) => set('copy', c)} /> : null}
        {tab === 'mixing' ? (
          <>
            <Texts copy={draft.copy} defaults={data.defaults} onChange={(c) => set('copy', c)} only="mixing" />
            <ListEditor
              title="Yang termasuk (daftar centang)"
              desc="Poin di kartu harga. Urutan di sini sama dengan di situs."
              items={draft.terms.included}
              make={emptyL}
              onChange={(included) => set('terms', { included })}
              render={(it, upd) => <LInputs v={it} onChange={upd} />}
            />
          </>
        ) : null}
        {tab === 'faq' ? (
          <>
            <Texts copy={draft.copy} defaults={data.defaults} onChange={(c) => set('copy', c)} only="faq" />
            <ListEditor
              title="Pertanyaan"
              desc="Tambah, hapus, atau geser urutan. Kosongkan bahasa yang belum diterjemahkan dan situs memakai versi English."
              items={draft.faq}
              make={() => ({ q: emptyL(), a: emptyL() })}
              onChange={(faq) => set('faq', faq)}
              render={(it, upd) => (
                <div style={{ display: 'grid', gap: 8 }}>
                  <LInputs label="Pertanyaan" v={it.q} onChange={(q) => upd({ ...it, q })} />
                  <LInputs label="Jawaban" v={it.a} onChange={(a) => upd({ ...it, a })} multiline />
                </div>
              )}
            />
          </>
        ) : null}
        {tab === 'order' ? <Order v={draft.sections} onChange={(s) => set('sections', s)} /> : null}
        {tab === 'links' ? (
          <>
            <div className="card">
              <h2>Email untuk pesanan</h2>
              <p className="d">Form &quot;pesan mixing&quot; dan tulisan email di kartu harga memakai alamat ini.</p>
              <label className="f">
                <span>Email</span>
                <input type="email" value={draft.profile.email} onChange={(e) => set('profile', { ...draft.profile, email: e.target.value })} />
              </label>
            </div>
            <ListEditor
              title="Link sosial"
              desc="Tampil di hero dan footer. Link harus diawali https:// atau mailto:."
              items={draft.links}
              make={() => ({ label: 'Link', handle: '', url: 'https://', icon: 'link' as const })}
              onChange={(links) => set('links', links)}
              render={(it, upd) => (
                <div className="g2">
                  <label className="f"><span>Nama</span><input value={it.label} onChange={(e) => upd({ ...it, label: e.target.value })} /></label>
                  <label className="f"><span>Teks yang tampil</span><input value={it.handle} onChange={(e) => upd({ ...it, handle: e.target.value })} placeholder="@username" /></label>
                  <label className="f"><span>Link</span><input value={it.url} onChange={(e) => upd({ ...it, url: e.target.value })} /></label>
                  <label className="f">
                    <span>Ikon</span>
                    <select value={it.icon} onChange={(e) => upd({ ...it, icon: e.target.value as (typeof ICONS)[number] })}>
                      {ICONS.map((i) => <option key={i} value={i}>{i}</option>)}
                    </select>
                  </label>
                </div>
              )}
            />
          </>
        ) : null}
        {tab === 'profile' ? <Profile v={draft.profile} onChange={(p) => set('profile', p)} blobOk={data.blobOk} flash={flash} /> : null}
      </main>

      {dirtyHere.length ? (
        <div className="savebar" role="status">
          <span>Ada perubahan yang belum disimpan</span>
          <button className="b sm" onClick={() => setDraft({ ...draft, ...Object.fromEntries(dirtyHere.map((k) => [k, clone(data.content[k])])) })}>Batalkan</button>
          <button className="b sm primary" onClick={saveAll} disabled={saving}>{saving ? 'Menyimpan…' : 'Simpan'}</button>
        </div>
      ) : null}
      {toast ? <div className={`toast${toast.bad ? ' bad' : ''}`} role="status">{toast.msg}</div> : null}
    </>
  );
}

/* ───────────────────────── songs ───────────────────────── */
function Songs({
  data,
  videos,
  save,
  flash,
  reload,
}: {
  data: Payload;
  videos: SiteContent['videos'];
  save: (v: SiteContent['videos'], msg: string) => Promise<void>;
  flash: (m: string, bad?: boolean) => void;
  reload: () => Promise<void>;
}) {
  const [filter, setFilter] = useState<Category | 'all' | 'hidden'>('all');
  const [url, setUrl] = useState('');
  const [cat, setCat] = useState<Category>('mixing');
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<{ videoId: string | null; title: string; author: string } | null>(null);
  const [showCfg, setShowCfg] = useState(false);
  const hidden = new Set(videos.hidden);

  const rows = data.tracks.filter((t) =>
    filter === 'hidden' ? hidden.has(t.key) : !hidden.has(t.key) && (filter === 'all' || t.category === filter),
  );
  const count = (c: Category) => data.tracks.filter((t) => t.category === c && !hidden.has(t.key)).length;

  const lookup = async () => {
    if (!url.trim()) return;
    setBusy(true);
    const j = await api<{ videoId: string | null; title: string; author: string }>('/api/admin/lookup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: url.trim() }),
    });
    setBusy(false);
    if (!j.ok) return flash(j.error || 'Link tidak bisa dibaca.', true);
    setPreview({ videoId: j.videoId, title: j.title, author: j.author });
  };

  const add = async () => {
    if (!preview) return;
    const key = preview.videoId ?? `ln${Date.now().toString(36)}`;
    if (videos.manual.some((m) => m.key === key) || data.tracks.some((t) => t.key === key && t.source === 'feed')) {
      flash('Lagu ini sudah ada di daftar.', true);
      return;
    }
    const item: ManualItem = {
      key,
      videoId: preview.videoId,
      url: preview.videoId ? `https://www.youtube.com/watch?v=${preview.videoId}` : url.trim(),
      title: preview.title || url.trim(),
      author: preview.author,
      thumb: null,
      category: cat,
      published: null,
      addedAt: new Date().toISOString(),
    };
    await save({ ...videos, manual: [item, ...videos.manual], hidden: videos.hidden.filter((h) => h !== key) }, 'Link ditambahkan.');
    setUrl('');
    setPreview(null);
  };

  const setOverride = (key: string, patch: { category?: Category; title?: string; credit?: string }, msg: string) => {
    const cur = { ...(videos.overrides[key] ?? {}), ...patch };
    (Object.keys(cur) as (keyof typeof cur)[]).forEach((k) => {
      if (cur[k] === undefined || cur[k] === '') delete cur[k];
    });
    const overrides = { ...videos.overrides };
    if (Object.keys(cur).length) overrides[key] = cur;
    else delete overrides[key];
    save({ ...videos, overrides }, msg);
  };

  const refresh = async () => {
    setBusy(true);
    await api('/api/admin/refresh', { method: 'POST' });
    await reload();
    setBusy(false);
    flash('Daftar dari YouTube diambil ulang.');
  };

  return (
    <>
      <div className="card">
        <h2>Tambah link lagu</h2>
        <p className="d">
          Lagu dari channel dan playlist YouTube masuk sendiri. Di sini kamu bisa menambah link lain, misalnya hasil mixing yang diunggah orang lain dan belum masuk playlist MIX COMMS.
        </p>
        <div className="row">
          <input className="inp grow" placeholder="https://www.youtube.com/watch?v=…" value={url} onChange={(e) => { setUrl(e.target.value); setPreview(null); }} onKeyDown={(e) => e.key === 'Enter' && lookup()} />
          <select className="inp" style={{ width: 'auto' }} value={cat} onChange={(e) => setCat(e.target.value as Category)}>
            {CATEGORIES.map((c) => <option key={c} value={c}>{CAT_LABEL[c]}</option>)}
          </select>
          <button className="b" onClick={lookup} disabled={busy || !url.trim()}>Cek link</button>
        </div>
        {preview ? (
          <div className="vrow" style={{ marginTop: 12 }}>
            <img src={thumbOf({ thumb: null, videoId: preview.videoId })} alt="" />
            <div style={{ display: 'grid', gap: 8 }}>
              <label className="f"><span>Judul</span><input value={preview.title} onChange={(e) => setPreview({ ...preview, title: e.target.value })} /></label>
              <label className="f"><span>Penyanyi / channel</span><input value={preview.author} onChange={(e) => setPreview({ ...preview, author: e.target.value })} /></label>
              {!preview.videoId ? <span className="muted">Bukan link YouTube, jadi kartunya membuka link di tab baru.</span> : null}
            </div>
            <div className="acts">
              <button className="b primary" onClick={add} disabled={!preview.title.trim()}>Tambahkan ke {CAT_LABEL[cat]}</button>
            </div>
          </div>
        ) : null}
      </div>

      <div className="card">
        <div className="row" style={{ marginBottom: 12 }}>
          <div className="grow">
            <h2>Semua lagu</h2>
            <span className="muted">
              {data.live ? 'YouTube terbaca normal.' : `YouTube tidak menjawab untuk: ${data.failed.join(', ')}. Memakai salinan terakhir.`} Kategori
              otomatis bisa salah; pilih kategori yang benar di tiap baris. Tombol × menyembunyikan lagu dari situs (bisa ditampilkan lagi).
            </span>
          </div>
          <button className="b" onClick={refresh} disabled={busy}>Ambil ulang dari YouTube</button>
        </div>
        <div className="filters" style={{ marginBottom: 12 }}>
          <button aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>Semua</button>
          {CATEGORIES.map((c) => (
            <button key={c} aria-pressed={filter === c} onClick={() => setFilter(c)}>{CAT_LABEL[c]} ({count(c)})</button>
          ))}
          <button aria-pressed={filter === 'hidden'} onClick={() => setFilter('hidden')}>Disembunyikan ({videos.hidden.filter((h) => data.tracks.some((t) => t.key === h)).length})</button>
        </div>
        <div className="vlist">
          {rows.length === 0 ? <p className="muted">Kosong.</p> : null}
          {rows.map((t) => {
            const o = videos.overrides[t.key] ?? {};
            const isHidden = hidden.has(t.key);
            return (
              <div className={`vrow${isHidden ? ' hidden-item' : ''}`} key={t.key}>
                <img src={thumbOf(t)} alt="" loading="lazy" />
                <div>
                  <div className="row" style={{ gap: 6 }}>
                    <span className={`pill ${t.source === 'feed' ? 'teal' : 'gold'}`}>{t.source === 'feed' ? 'otomatis dari YouTube' : 'link manual'}</span>
                    {o.category ? <span className="pill">kategori diatur manual</span> : null}
                    {isHidden ? <span className="pill red">disembunyikan</span> : null}
                  </div>
                  <p className="raw">{t.rawTitle}{t.author ? ` · ${t.author}` : ''}</p>
                  <div className="fields">
                    <label className="f">
                      <span>Judul di situs</span>
                      <input defaultValue={o.title ?? ''} placeholder={t.title} onBlur={(e) => e.target.value !== (o.title ?? '') && setOverride(t.key, { title: e.target.value.trim() }, 'Judul disimpan.')} />
                    </label>
                    <label className="f">
                      <span>{t.category === 'mixing' ? 'Vokal oleh' : t.category === 'collab' ? 'Bareng' : 'Keterangan'}</span>
                      <input defaultValue={o.credit ?? ''} placeholder={t.credit || '(kosong)'} onBlur={(e) => e.target.value !== (o.credit ?? '') && setOverride(t.key, { credit: e.target.value.trim() }, 'Keterangan disimpan.')} />
                    </label>
                    <label className="f">
                      <span>Kategori</span>
                      <select
                        value={o.category ?? ''}
                        onChange={(e) => setOverride(t.key, { category: (e.target.value || undefined) as Category | undefined }, 'Kategori disimpan.')}
                      >
                        <option value="">Otomatis ({CAT_LABEL[t.source === 'manual' ? (videos.manual.find((m) => m.key === t.key)?.category ?? t.category) : t.category]})</option>
                        {CATEGORIES.map((c) => <option key={c} value={c}>{CAT_LABEL[c]}</option>)}
                      </select>
                    </label>
                  </div>
                </div>
                <div className="acts">
                  {isHidden ? (
                    <button className="b sm" onClick={() => save({ ...videos, hidden: videos.hidden.filter((h) => h !== t.key) }, 'Lagu tampil lagi.')}>Tampilkan lagi</button>
                  ) : (
                    <button className="x-btn" title="Sembunyikan dari situs" aria-label="Sembunyikan dari situs" onClick={() => save({ ...videos, hidden: [...videos.hidden, t.key] }, 'Lagu disembunyikan.')}>×</button>
                  )}
                  {t.source === 'manual' ? (
                    <button
                      className="b sm danger"
                      onClick={() => {
                        if (!window.confirm('Hapus link ini dari daftar?')) return;
                        const overrides = { ...videos.overrides };
                        delete overrides[t.key];
                        save({ ...videos, manual: videos.manual.filter((m) => m.key !== t.key), hidden: videos.hidden.filter((h) => h !== t.key), overrides }, 'Link dihapus.');
                      }}
                    >
                      Hapus link
                    </button>
                  ) : null}
                  <a className="b sm" href={t.url} target="_blank" rel="noopener">Buka ↗</a>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="card">
        <div className="row">
          <div className="grow">
            <h2>Sumber YouTube</h2>
            <span className="muted">Playlist dan channel yang dibaca otomatis tiap 10 menit.</span>
          </div>
          <button className="b sm" onClick={() => setShowCfg((s) => !s)}>{showCfg ? 'Tutup' : 'Ubah'}</button>
        </div>
        {showCfg ? <PlaylistCfg videos={videos} save={save} /> : null}
      </div>
    </>
  );
}

function PlaylistCfg({ videos, save }: { videos: SiteContent['videos']; save: (v: SiteContent['videos'], m: string) => Promise<void> }) {
  const [p, setP] = useState(videos.playlists);
  const fields: [keyof typeof p, string][] = [
    ['covers', 'ID playlist COVERS'],
    ['collab', 'ID playlist COLLABS'],
    ['mixing', 'ID playlist MIX COMMS'],
    ['channel', 'ID channel (UC…)'],
  ];
  return (
    <div style={{ display: 'grid', gap: 10, marginTop: 12 }}>
      <div className="g2">
        {fields.map(([k, label]) => (
          <label className="f" key={k}>
            <span>{label}</span>
            <input value={p[k]} onChange={(e) => setP({ ...p, [k]: e.target.value.trim() })} />
          </label>
        ))}
      </div>
      <div><button className="b primary" disabled={same(p, videos.playlists)} onClick={() => save({ ...videos, playlists: p }, 'Sumber disimpan.')}>Simpan sumber</button></div>
    </div>
  );
}

/* ───────────────────────── texts ───────────────────────── */
function Texts({ copy, defaults, onChange, only }: { copy: SiteContent['copy']; defaults: Record<string, L>; onChange: (c: SiteContent['copy']) => void; only?: string }) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<string | null>(only ?? null);
  const groups = useMemo(() => {
    const g: Record<string, string[]> = {};
    Object.keys(defaults).forEach((k) => {
      const grp = k.split('.')[0];
      if (only && grp !== only) return;
      (g[grp] ??= []).push(k);
    });
    return g;
  }, [defaults, only]);

  const match = (k: string) => {
    if (!q.trim()) return true;
    const s = q.toLowerCase();
    const v = copy[k] ?? defaults[k];
    return k.toLowerCase().includes(s) || LANGS.some((l) => (v[l] || defaults[k][l]).toLowerCase().includes(s));
  };

  const update = (k: string, lang: Lang, val: string) => {
    const cur = { ...(copy[k] ?? defaults[k]), [lang]: val };
    const next = { ...copy };
    if (same(cur, defaults[k])) delete next[k];
    else next[k] = cur;
    onChange(next);
  };

  return (
    <div className="card">
      <h2>{only ? `Teks bagian ${COPY_GROUPS[only] ?? only}` : 'Teks situs'}</h2>
      <p className="d">Setiap teks punya tiga bahasa. Teks yang diubah ditandai, dan &quot;Kembalikan&quot; memakai versi bawaan lagi.</p>
      {!only ? <input className="inp" placeholder="Cari teks…" value={q} onChange={(e) => setQ(e.target.value)} style={{ marginBottom: 12 }} /> : null}
      <div style={{ display: 'grid', gap: 10 }}>
        {Object.entries(groups).map(([grp, keys]) => {
          const vis = keys.filter(match);
          if (!vis.length) return null;
          const isOpen = open === grp || Boolean(q.trim());
          return (
            <div className="tgroup" key={grp}>
              <button onClick={() => setOpen(isOpen && !q ? null : grp)} aria-expanded={isOpen}>
                <span>{COPY_GROUPS[grp] ?? grp} <span className="muted">({vis.length})</span></span>
                <span>{isOpen ? '−' : '+'}</span>
              </button>
              {isOpen
                ? vis.map((k) => {
                    const v = copy[k] ?? defaults[k];
                    const long = Math.max(...LANGS.map((l) => defaults[k][l].length)) > 60;
                    return (
                      <div className="tkey" key={k}>
                        <div className="row">
                          <code className="grow">{k}</code>
                          {copy[k] ? (
                            <>
                              <span className="changed">diubah</span>
                              <button className="b sm" onClick={() => { const n = { ...copy }; delete n[k]; onChange(n); }}>Kembalikan</button>
                            </>
                          ) : null}
                        </div>
                        <div className="g3">
                          {LANGS.map((l) => (
                            <label className="f" key={l}>
                              <span>{LANG_NAME[l]}</span>
                              {long ? (
                                <textarea rows={3} value={v[l]} onChange={(e) => update(k, l, e.target.value)} />
                              ) : (
                                <input value={v[l]} onChange={(e) => update(k, l, e.target.value)} />
                              )}
                            </label>
                          ))}
                        </div>
                      </div>
                    );
                  })
                : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function LInputs({ v, onChange, label, multiline }: { v: L; onChange: (v: L) => void; label?: string; multiline?: boolean }) {
  return (
    <div className="g3">
      {LANGS.map((l) => (
        <label className="f" key={l}>
          <span>{label ? `${label} · ` : ''}{LANG_NAME[l]}</span>
          {multiline ? (
            <textarea rows={3} value={v[l]} onChange={(e) => onChange({ ...v, [l]: e.target.value })} />
          ) : (
            <input value={v[l]} onChange={(e) => onChange({ ...v, [l]: e.target.value })} />
          )}
        </label>
      ))}
    </div>
  );
}

/* ───────────────────────── generic list ───────────────────────── */
function ListEditor<T>({
  title,
  desc,
  items,
  make,
  onChange,
  render,
}: {
  title: string;
  desc: string;
  items: T[];
  make: () => T;
  onChange: (items: T[]) => void;
  render: (item: T, update: (v: T) => void) => React.ReactNode;
}) {
  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= items.length) return;
    const next = [...items];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };
  return (
    <div className="card">
      <div className="row" style={{ marginBottom: 12 }}>
        <div className="grow">
          <h2>{title}</h2>
          <span className="muted">{desc}</span>
        </div>
        <button className="b" onClick={() => onChange([...items, make()])}>+ Tambah</button>
      </div>
      <div style={{ display: 'grid', gap: 10 }}>
        {items.map((it, i) => (
          <div className="li" key={i}>
            <div className="ord">
              <button className="b icon sm" onClick={() => move(i, -1)} disabled={i === 0} aria-label="naik">↑</button>
              <button className="b icon sm" onClick={() => move(i, 1)} disabled={i === items.length - 1} aria-label="turun">↓</button>
              <button className="b icon sm danger" onClick={() => onChange(items.filter((_, k) => k !== i))} aria-label="hapus">×</button>
            </div>
            <div>{render(it, (v) => onChange(items.map((x, k) => (k === i ? v : x))))}</div>
          </div>
        ))}
        {!items.length ? <p className="muted">Belum ada.</p> : null}
      </div>
    </div>
  );
}

/* ───────────────────────── order ───────────────────────── */
function Order({ v, onChange }: { v: SiteContent['sections']; onChange: (s: SiteContent['sections']) => void }) {
  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= v.order.length) return;
    const order = [...v.order];
    [order[i], order[j]] = [order[j], order[i]];
    onChange({ ...v, order });
  };
  return (
    <div className="card">
      <h2>Urutan section</h2>
      <p className="d">Hero selalu paling atas dan footer paling bawah. Matikan sakelar untuk menyembunyikan section (menu navbar ikut menyesuaikan).</p>
      <div style={{ display: 'grid', gap: 8 }}>
        <div className="sec" style={{ opacity: 0.6 }}><span className="n">00</span><span className="grow">Hero (tetap di atas)</span></div>
        {v.order.map((s, i) => {
          const on = !v.hidden.includes(s);
          return (
            <div className="sec" key={s}>
              <span className="n">{String(i + 1).padStart(2, '0')}</span>
              <span className="grow">{SECTION_LABEL[s]}</span>
              <button className="b icon sm" onClick={() => move(i, -1)} disabled={i === 0} aria-label="naik">↑</button>
              <button className="b icon sm" onClick={() => move(i, 1)} disabled={i === v.order.length - 1} aria-label="turun">↓</button>
              <button
                className="toggle"
                role="switch"
                aria-checked={on}
                aria-label={on ? 'tampil' : 'tersembunyi'}
                onClick={() => onChange({ ...v, hidden: on ? [...v.hidden, s] : v.hidden.filter((h) => h !== s) })}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ───────────────────────── profile ───────────────────────── */
async function resizeToWebp(file: File, max: number, square: boolean): Promise<Blob> {
  if (file.type === 'image/gif') return file;
  const bmp = await createImageBitmap(file);
  let sx = 0, sy = 0, sw = bmp.width, sh = bmp.height;
  if (square) {
    const s = Math.min(sw, sh);
    sx = (sw - s) / 2;
    sy = (sh - s) / 2;
    sw = sh = s;
  }
  const k = Math.min(1, max / Math.max(sw, sh));
  const c = document.createElement('canvas');
  c.width = Math.round(sw * k);
  c.height = Math.round(sh * k);
  c.getContext('2d')!.drawImage(bmp, sx, sy, sw, sh, 0, 0, c.width, c.height);
  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/webp', 0.86));
  if (blob && blob.type === 'image/webp') return blob;
  return (await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', 0.88)))!;
}

function Profile({ v, onChange, blobOk, flash }: { v: SiteContent['profile']; onChange: (p: SiteContent['profile']) => void; blobOk: boolean; flash: (m: string, bad?: boolean) => void }) {
  const [busy, setBusy] = useState<string | null>(null);
  const upload = async (file: File | undefined, key: 'avatar' | 'ogImage') => {
    if (!file) return;
    setBusy(key);
    try {
      const blob = await resizeToWebp(file, key === 'avatar' ? 768 : 1200, key === 'avatar');
      const fd = new FormData();
      fd.append('file', new File([blob], `upload.${blob.type.split('/')[1]}`, { type: blob.type }));
      const j = await api<{ url: string }>('/api/admin/upload', { method: 'POST', body: fd });
      if (!j.ok) flash(j.error || 'Upload gagal.', true);
      else {
        onChange({ ...v, [key]: j.url });
        flash('Gambar terunggah. Tekan Simpan untuk memakainya.');
      }
    } catch {
      flash('Gambar tidak bisa dibaca.', true);
    }
    setBusy(null);
  };
  return (
    <>
      <div className="card">
        <h2>Nama</h2>
        <p className="d">Nama besar di hero, navbar dan footer.</p>
        <div className="g2">
          <label className="f"><span>Nama</span><input value={v.name} onChange={(e) => onChange({ ...v, name: e.target.value })} /></label>
          <label className="f"><span>Nama kana (tulisan vertikal di samping nama)</span><input value={v.kana} onChange={(e) => onChange({ ...v, kana: e.target.value })} /></label>
        </div>
      </div>
      <div className="card">
        <h2>Foto profil</h2>
        <p className="d">Dipakai di sampul piringan hitam, navbar dan ajakan penutup. Gambar dipotong persegi dan dikecilkan otomatis.</p>
        {!blobOk ? <p className="banner warn">Penyimpanan gambar belum tersambung.</p> : null}
        <div className="imgbox">
          <img src={v.avatar || '/avatar-512.webp'} alt="" />
          <label className="b">
            {busy === 'avatar' ? 'Mengunggah…' : 'Ganti foto'}
            <input type="file" accept="image/*" hidden onChange={(e) => upload(e.target.files?.[0], 'avatar')} />
          </label>
          {v.avatar ? <button className="b" onClick={() => onChange({ ...v, avatar: null })}>Pakai foto bawaan</button> : null}
        </div>
      </div>
      <div className="card">
        <h2>Gambar saat link dibagikan</h2>
        <p className="d">Muncul di preview WhatsApp, X, Discord. Kalau kosong, memakai foto profil.</p>
        <div className="imgbox">
          <img className="wide" src={v.ogImage || v.avatar || '/avatar-512.webp'} alt="" />
          <label className="b">
            {busy === 'ogImage' ? 'Mengunggah…' : 'Pilih gambar'}
            <input type="file" accept="image/*" hidden onChange={(e) => upload(e.target.files?.[0], 'ogImage')} />
          </label>
          {v.ogImage ? <button className="b" onClick={() => onChange({ ...v, ogImage: null })}>Hapus</button> : null}
        </div>
      </div>
    </>
  );
}
