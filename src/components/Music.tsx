'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { L } from '@/lib/content/copy';
import type { Category, Track } from '@/lib/content/types';
import { T } from './T';
import { IconPause, IconPlay } from './Icon';
import { PlayerShell, type Rect } from './player';

type Labels = Record<
  'title' | 'sub' | 'covers' | 'collab' | 'mixing' | 'empty' | 'openChannel' | 'feedDown' | 'video' | 'audio' | 'vocal' | 'with' | 'views' | 'external',
  L
>;
type YTPlayer = {
  loadVideoById(id: string): void;
  playVideo(): void;
  pauseVideo(): void;
  stopVideo(): void;
  seekTo(s: number, allow: boolean): void;
  getCurrentTime(): number;
  getDuration(): number;
};
declare global {
  interface Window {
    YT?: { Player: new (el: HTMLElement, o: unknown) => YTPlayer; PlayerState: Record<string, number> };
    onYouTubeIframeAPIReady?: () => void;
  }
}

const TABS: Category[] = ['covers', 'collab', 'mixing'];

const thumbOf = (t: Track, size: 'mq' | 'hq' = 'hq') =>
  t.thumb || (t.videoId ? `https://i.ytimg.com/vi_webp/${t.videoId}/${size}default.webp` : '/avatar-512.webp');

function fmt(sec: number) {
  if (!isFinite(sec) || sec < 0) sec = 0;
  return `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
}
function fmtDate(iso: string | null) {
  if (!iso) return '';
  const d = new Date(iso);
  return isNaN(+d) ? '' : `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}`;
}
function rectOf(el: Element | null): Rect | null {
  if (!el) return null;
  const r = el.getBoundingClientRect();
  if (!r.width || r.bottom < 0 || r.top > window.innerHeight) return null;
  return { x: r.left, y: r.top, w: r.width, h: r.height };
}

let ytLoading: Promise<void> | null = null;
function loadYT(): Promise<void> {
  if (window.YT?.Player) return Promise.resolve();
  if (!ytLoading) {
    ytLoading = new Promise((resolve) => {
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        prev?.();
        resolve();
      };
      const s = document.createElement('script');
      s.src = 'https://www.youtube.com/iframe_api';
      s.async = true;
      document.head.appendChild(s);
    });
  }
  return ytLoading;
}

export default function Music({ tracks, live, channel, labels: t }: { tracks: Track[]; live: boolean; channel: string; labels: Labels }) {
  const [cat, setCat] = useState<Category>('covers');
  const [shown, setShown] = useState<Category>('covers');
  const [current, setCurrent] = useState<Track | null>(null);
  const [playing, setPlaying] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [time, setTime] = useState({ cur: 0, dur: 0 });

  const rootRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLDivElement>(null);
  const tabsRef = useRef<HTMLDivElement>(null);
  const pillRef = useRef<HTMLSpanElement>(null);
  const shell = useRef<PlayerShell | null>(null);
  const yt = useRef<YTPlayer | null>(null);
  const pendingId = useRef<string | null>(null);
  const currentRef = useRef<Track | null>(null);
  const listRef = useRef<Track[]>([]);
  const shuffleRef = useRef(false);
  const dragging = useRef(false);

  const counts = useMemo(() => {
    const c: Record<Category, number> = { covers: 0, collab: 0, mixing: 0 };
    tracks.forEach((x) => c[x.category]++);
    return c;
  }, [tracks]);
  const list = useMemo(() => tracks.filter((x) => x.category === shown), [tracks, shown]);
  const playable = useMemo(() => tracks.filter((x) => x.videoId), [tracks]);

  useEffect(() => {
    currentRef.current = current;
  }, [current]);
  useEffect(() => {
    shuffleRef.current = shuffle;
  }, [shuffle]);

  /* restore last tab and shuffle; start on a tab that has songs */
  useEffect(() => {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem('zk-tab');
      setShuffle(localStorage.getItem('zk-shuffle') === '1');
    } catch {}
    const first = (TABS as string[]).includes(saved ?? '') && counts[saved as Category] ? (saved as Category) : TABS.find((c) => counts[c]) ?? 'covers';
    setCat(first);
    setShown(first);
  }, [counts]);

  /* tab indicator */
  const movePill = useCallback(() => {
    const tabs = tabsRef.current, pill = pillRef.current;
    const btn = tabs?.querySelector<HTMLElement>(`[data-tab="${cat}"]`);
    if (!tabs || !pill || !btn) return;
    pill.style.width = `${btn.offsetWidth}px`;
    pill.style.transform = `translateX(${btn.offsetLeft}px)`;
  }, [cat]);
  useEffect(() => {
    movePill();
    window.addEventListener('resize', movePill);
    const fonts = (document as Document & { fonts?: FontFaceSet }).fonts;
    fonts?.ready.then(movePill);
    window.addEventListener('zk-lang', movePill);
    return () => {
      window.removeEventListener('resize', movePill);
      window.removeEventListener('zk-lang', movePill);
    };
  }, [movePill]);

  const pickTab = (c: Category) => {
    if (c === cat) return;
    setCat(c);
    try { localStorage.setItem('zk-tab', c); } catch {}
    const grid = document.getElementById('grid');
    if (!grid || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return setShown(c);
    grid.classList.add('is-out');
    window.setTimeout(() => {
      setShown(c);
      grid.classList.remove('is-out');
    }, 180);
  };

  /* player shell */
  useEffect(() => {
    if (!rootRef.current) return;
    shell.current = new PlayerShell(rootRef.current);
    return () => shell.current?.destroy();
  }, []);

  const publishNow = useCallback((tr: Track | null, isPlaying: boolean) => {
    const d = document.documentElement;
    d.dataset.playing = isPlaying ? '1' : '0';
    document.querySelectorAll<HTMLElement>('[data-now-title]').forEach((el) => (el.textContent = tr ? tr.title : ''));
    document.querySelectorAll<HTMLElement>('[data-now-label]').forEach((el) => (el.hidden = Boolean(tr)));
    document.querySelectorAll<HTMLElement>('[data-now-playing]').forEach((el) => (el.hidden = !tr));
  }, []);

  useEffect(() => publishNow(current, playing), [current, playing, publishNow]);
  const baseTitle = useRef<string | null>(null);
  useEffect(() => {
    if (baseTitle.current === null) baseTitle.current = document.title;
    document.title = current ? `▶ ${current.title} · Zeikou` : baseTitle.current;
  }, [current]);

  const nextTrack = useCallback((dir: 1 | -1) => {
    const cur = currentRef.current;
    const pool = listRef.current.filter((x) => x.videoId);
    if (!cur || !pool.length) return null;
    if (shuffleRef.current && pool.length > 1) {
      const others = pool.filter((x) => x.key !== cur.key);
      return others[Math.floor(Math.random() * others.length)];
    }
    const i = pool.findIndex((x) => x.key === cur.key);
    return pool[(i + dir + pool.length) % pool.length];
  }, []);

  const startVideo = useCallback(
    async (id: string) => {
      const v = videoRef.current;
      v?.classList.remove('is-live');
      if (yt.current) {
        yt.current.loadVideoById(id);
        return;
      }
      pendingId.current = id;
      await loadYT();
      if (yt.current || !frameRef.current || !window.YT) return;
      const holder = document.createElement('div');
      frameRef.current.appendChild(holder);
      yt.current = new window.YT.Player(holder, {
        videoId: pendingId.current,
        playerVars: { autoplay: 1, playsinline: 1, rel: 0, modestbranding: 1, controls: 0, iv_load_policy: 3, fs: 0, disablekb: 1 },
        events: {
          onReady: (e: { target: YTPlayer }) => {
            e.target.playVideo();
          },
          onStateChange: (e: { data: number; target: YTPlayer }) => {
            const S = window.YT!.PlayerState;
            setPlaying(e.data === S.PLAYING);
            if (e.data === S.PLAYING) {
              videoRef.current?.classList.add('is-live');
              setTime((t0) => ({ ...t0, dur: e.target.getDuration() || t0.dur }));
            }
            if (e.data === S.ENDED) {
              const n = nextTrack(1);
              if (n) play(n, null);
            }
          },
        },
      });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [nextTrack],
  );

  const play = useCallback(
    (tr: Track, origin: Rect | null) => {
      if (!tr.videoId) return;
      const same = currentRef.current?.key === tr.key;
      listRef.current = tracks.filter((x) => x.category === tr.category);
      setCurrent(tr);
      currentRef.current = tr;
      if (!same) {
        setTime({ cur: 0, dur: 0 });
        startVideo(tr.videoId);
      } else if (yt.current && !playing) {
        yt.current.playVideo();
      }
      const s = shell.current;
      if (!s) return;
      if (s.state === 'closed') s.open(origin);
      else if (s.state === 'mini' && origin) s.open(origin);
    },
    [tracks, startVideo, playing],
  );

  const stop = useCallback(() => {
    const cur = currentRef.current;
    const target = cur ? rectOf(document.querySelector(`[data-key="${CSS.escape(cur.key)}"] .thumb`)) : null;
    try { yt.current?.stopVideo(); } catch {}
    setPlaying(false);
    shell.current?.close(target).then(() => {
      setCurrent(null);
      currentRef.current = null;
    });
  }, []);

  /* hero "play the latest" and any other [data-play] button */
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const el = (e.target as HTMLElement).closest<HTMLElement>('[data-play]');
      if (!el) return;
      const tr = playable.find((x) => x.key === el.dataset.play);
      if (!tr) return;
      e.preventDefault();
      const own = rectOf(el.querySelector('img'));
      if (own) return play(tr, own);
      const deck = rectOf(document.querySelector('[data-deck] .sleeve'));
      const origin = deck ? { x: deck.x, y: deck.y + (deck.h - (deck.w * 9) / 16) / 2, w: deck.w, h: (deck.w * 9) / 16 } : null;
      play(tr, origin);
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, [playable, play]);

  /* progress */
  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      const p = yt.current;
      if (!p || dragging.current) return;
      try { setTime({ cur: p.getCurrentTime() || 0, dur: p.getDuration() || 0 }); } catch {}
    }, 400);
    return () => window.clearInterval(id);
  }, [playing]);

  /* keyboard: Escape folds the big player into the mini one */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && shell.current?.state === 'full') shell.current.minimize();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const toggle = () => {
    const p = yt.current;
    if (!p) return;
    playing ? p.pauseVideo() : p.playVideo();
  };
  const step = (dir: 1 | -1) => {
    const p = yt.current;
    if (dir === -1 && p && p.getCurrentTime() > 4) return p.seekTo(0, true);
    const n = nextTrack(dir);
    if (n) play(n, null);
  };
  const flipShuffle = () => {
    setShuffle((s) => {
      try { localStorage.setItem('zk-shuffle', s ? '0' : '1'); } catch {}
      return !s;
    });
  };
  const fullscreen = () => {
    const el = videoRef.current as (HTMLElement & { webkitRequestFullscreen?: () => void }) | null;
    if (!el) return;
    if (document.fullscreenElement) document.exitFullscreen();
    else if (el.requestFullscreen) el.requestFullscreen().catch(() => {});
    else el.webkitRequestFullscreen?.();
  };
  const flipMode = () => {
    const d = document.documentElement;
    const next = d.dataset.mode === 'audio' ? 'video' : 'audio';
    d.dataset.mode = next;
    try { localStorage.setItem('zk-mode', next); } catch {}
  };

  /* seeking */
  const seekRatio = (e: { clientX: number }, el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    return Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
  };
  const onSeekDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!yt.current || !time.dur) return;
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    el.classList.add('drag');
    dragging.current = true;
    const dur = time.dur;
    setTime({ cur: seekRatio(e, el) * dur, dur });
    const move = (ev: PointerEvent) => setTime({ cur: seekRatio(ev, el) * dur, dur });
    const up = (ev: PointerEvent) => {
      dragging.current = false;
      el.classList.remove('drag');
      yt.current?.seekTo(seekRatio(ev, el) * dur, true);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  };
  const onSeekKey = (e: React.KeyboardEvent) => {
    const p = yt.current;
    if (!p) return;
    if (e.key === 'ArrowRight') p.seekTo(Math.min(time.dur, time.cur + 5), true);
    if (e.key === 'ArrowLeft') p.seekTo(Math.max(0, time.cur - 5), true);
  };

  const pct = time.dur ? (time.cur / time.dur) * 100 : 0;
  const sub = (tr: Track) =>
    tr.credit ? (
      <>
        <T v={tr.category === 'mixing' ? t.vocal : t.with} /> {tr.credit}
      </>
    ) : null;

  return (
    <>
      <div className="head">
        <div>
          <h2><T v={t.title} /></h2>
          <p><T v={t.sub} /></p>
        </div>
        <div className="works-bar">
          <div className="tabs" role="tablist" aria-label="song type" ref={tabsRef}>
            <span className="tabs-pill" ref={pillRef} aria-hidden="true" />
            {TABS.map((c) => (
              <button key={c} type="button" role="tab" data-tab={c} aria-selected={cat === c} aria-controls="grid" onClick={() => pickTab(c)}>
                <T v={t[c]} />
                <sup>{counts[c]}</sup>
              </button>
            ))}
          </div>
          <button type="button" className="mode-btn" onClick={flipMode} aria-label="video or audio only">
            <svg className="i-video" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" aria-hidden="true"><rect x="2.5" y="6" width="14" height="12" rx="2.5" /><path d="m16.5 10.2 5-2.7v9l-5-2.7" /></svg>
            <svg className="i-audio" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 18V6l11-2v12" /><circle cx="6.5" cy="18" r="2.5" /><circle cx="17.5" cy="16" r="2.5" /></svg>
            <span className="l-video"><T v={t.video} /></span>
            <span className="l-audio"><T v={t.audio} /></span>
          </button>
        </div>
      </div>

      <div className="grid" id="grid" role="tabpanel">
        {list.length === 0 ? (
          <div className="empty">
            <T v={t.empty} />{' '}
            <a href={channel} target="_blank" rel="noopener"><T v={t.openChannel} /></a>
          </div>
        ) : (
          list.map((tr, i) => {
            const on = current?.key === tr.key;
            const inner = (
              <>
                <div className="thumb">
                  <img
                    src={thumbOf(tr)}
                    srcSet={tr.thumb || !tr.videoId ? undefined : `${thumbOf(tr, 'mq')} 320w, ${thumbOf(tr, 'hq')} 480w`}
                    sizes="(max-width: 640px) 92vw, 380px"
                    alt=""
                    width={480}
                    height={270}
                    loading={i < 3 ? 'eager' : 'lazy'}
                    decoding="async"
                    onError={(e) => {
                      const img = e.currentTarget;
                      if (tr.videoId && !img.dataset.fb) {
                        img.dataset.fb = '1';
                        img.removeAttribute('srcset');
                        img.src = `https://i.ytimg.com/vi/${tr.videoId}/hqdefault.jpg`;
                      }
                    }}
                  />
                  <span className="play-chip" aria-hidden="true">
                    {tr.videoId ? (
                      <>
                        <span className="glyph">{on && playing ? <IconPause /> : <IconPlay />}</span>
                        <span className="bars"><i /><i /><i /></span>
                      </>
                    ) : (
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" /></svg>
                    )}
                  </span>
                </div>
                <div>
                  <p className="t-title" title={tr.rawTitle}>{tr.title}</p>
                  <p className="t-meta">
                    {tr.credit ? <span className="credit">{sub(tr)}</span> : null}
                    {tr.views ? <span>{tr.views.toLocaleString('en-US')} <T v={t.views} /></span> : null}
                    {tr.published ? <span>{fmtDate(tr.published)}</span> : null}
                  </p>
                </div>
              </>
            );
            const style = { '--i': i } as React.CSSProperties;
            return tr.videoId ? (
              <button
                key={tr.key}
                type="button"
                className={`track${on ? ' is-on' : ''}`}
                data-key={tr.key}
                style={style}
                aria-label={tr.title}
                onClick={(e) => {
                  if (on && shell.current?.state !== 'closed') {
                    if (shell.current?.state === 'mini') shell.current.expand();
                    else toggle();
                    return;
                  }
                  play(tr, rectOf(e.currentTarget.querySelector('.thumb')));
                }}
              >
                {inner}
              </button>
            ) : (
              <a key={tr.key} className="track" data-key={tr.key} style={style} href={tr.url} target="_blank" rel="noopener" aria-label={`${tr.title} (${t.external.en})`}>
                {inner}
              </a>
            );
          })
        )}
      </div>
      {!live ? <p className="feed-note"><T v={t.feedDown} /></p> : null}

      {/* the player: one layer, never re-mounted */}
      <div className="pl" ref={rootRef} hidden data-state="closed" data-playing={playing ? '1' : '0'}>
        <div className="pl-bg" onClick={() => shell.current?.minimize()} />
        <div className="pl-panel" />
        <div className="pl-video" ref={videoRef}>
          <div className="pl-frame" ref={frameRef} />
          {current ? <img className="pl-poster" src={thumbOf(current)} alt="" /> : null}
          <div className="pl-art" aria-hidden="true">
            {current ? (
              <>
                <img className="blur" src={thumbOf(current, 'mq')} alt="" />
                <img className="sq" src={thumbOf(current)} alt="" />
              </>
            ) : null}
          </div>
          <button type="button" className="pl-hit" aria-label="expand player" onClick={() => shell.current?.expand()} />
        </div>

        <div className="pl-ui pl-full" aria-hidden="true">
          <div className="pl-seek">
            <span>{fmt(time.cur)}</span>
            <div className="pl-track" role="slider" tabIndex={0} aria-label="seek" aria-valuemin={0} aria-valuemax={Math.round(time.dur)} aria-valuenow={Math.round(time.cur)} onPointerDown={onSeekDown} onKeyDown={onSeekKey}>
              <div className="pl-fill" style={{ width: `${pct}%` }} />
              <div className="pl-knob" style={{ left: `${pct}%` }} />
            </div>
            <span>{fmt(time.dur)}</span>
          </div>
          <div className="pl-bar">
            <div className="pl-title">
              <p className="t">{current?.title}</p>
              <p className="s">{current ? sub(current) ?? current.author : null}</p>
            </div>
            <div className="pl-btns">
              <button type="button" className={`pb${shuffle ? ' on' : ''}`} onClick={flipShuffle} aria-pressed={shuffle} aria-label="shuffle" title="shuffle">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 7h3.5l9 10H21M3 17h3.5l2.6-2.9M14.9 9.9 17.5 7H21M18.5 4 21 7l-2.5 3M18.5 14l2.5 3-2.5 3" /></svg>
              </button>
              <button type="button" className="pb" onClick={() => step(-1)} aria-label="previous" title="previous">
                <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M12.6 3.2v9.6c0 .5-.55.8-.97.53L5.6 9.05a.65.65 0 0 1 0-1.1l6.03-4.28c.42-.27.97.03.97.53z" /><rect x="3" y="3.2" width="1.9" height="9.6" rx=".95" /></svg>
              </button>
              <button type="button" className="pb main" onClick={toggle} aria-label={playing ? 'pause' : 'play'}>
                <IconPlay />
                <IconPause />
              </button>
              <button type="button" className="pb" onClick={() => step(1)} aria-label="next" title="next">
                <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M3.4 3.2v9.6c0 .5.55.8.97.53l6.03-4.28a.65.65 0 0 0 0-1.1L4.37 3.67a.63.63 0 0 0-.97.53z" /><rect x="11.1" y="3.2" width="1.9" height="9.6" rx=".95" /></svg>
              </button>
              <button type="button" className="pb mode-pb" onClick={flipMode} aria-label="video or audio only" title="video / audio">
                <svg className="i-video" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" aria-hidden="true"><rect x="2.5" y="6" width="14" height="12" rx="2.5" /><path d="m16.5 10.2 5-2.7v9l-5-2.7" /></svg>
                <svg className="i-audio" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 18V6l11-2v12" /><circle cx="6.5" cy="18" r="2.5" /><circle cx="17.5" cy="16" r="2.5" /></svg>
              </button>
            </div>
            <div className="pl-tools">
              <button type="button" className="pb" onClick={fullscreen} aria-label="fullscreen" title="fullscreen">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" /></svg>
              </button>
              <a className="pb" href={current?.url} target="_blank" rel="noopener" aria-label="open on YouTube" title="YouTube">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" /></svg>
              </a>
              <button type="button" className="pb" onClick={() => shell.current?.minimize()} aria-label="minimize" title="minimize">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
              </button>
              <button type="button" className="pb" onClick={stop} aria-label="close" title="close">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
              </button>
            </div>
          </div>
        </div>

        <div className="pl-ui pl-mini" aria-hidden="true">
          <button type="button" className="pl-title" style={{ border: 0, background: 'none', textAlign: 'left', padding: 0 }} onClick={() => shell.current?.expand()} aria-label="expand player">
            <p className="t">{current?.title}</p>
            <p className="s">{current ? sub(current) ?? current.author : null}</p>
          </button>
          <button type="button" className="pb" onClick={toggle} aria-label={playing ? 'pause' : 'play'}>
            <IconPlay />
            <IconPause />
          </button>
          <button type="button" className="pb" onClick={() => step(1)} aria-label="next">
            <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M3.4 3.2v9.6c0 .5.55.8.97.53l6.03-4.28a.65.65 0 0 0 0-1.1L4.37 3.67a.63.63 0 0 0-.97.53z" /><rect x="11.1" y="3.2" width="1.9" height="9.6" rx=".95" /></svg>
          </button>
          <button type="button" className="pb" onClick={stop} aria-label="close">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        </div>
      </div>
    </>
  );
}
