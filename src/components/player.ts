'use client';
/**
 * The player is one fixed layer with three parts that are laid out by hand:
 *   panel  - the card background (only a box, cheap to resize)
 *   video  - the 16:9 box holding the YouTube iframe, never re-parented, so
 *            switching full / mini never restarts the song
 *   ui     - the full controls and the mini bar, cross-faded
 *
 * Every state (card, full, mini) is a set of rectangles. A transition captures
 * where things are on screen right now, applies the new rectangles, and plays
 * the difference back:
 *   video: translate + one uniform scale. Both ends are 16:9, so nothing is
 *          squashed and the iframe is not resized every frame.
 *   panel: left/top/width/height, so the corners stay round while it grows.
 * Interrupting a transition starts the next one from the on-screen position,
 * so rapid clicks never jump.
 */
export type Rect = { x: number; y: number; w: number; h: number };
export type PState = 'closed' | 'full' | 'mini';
type Layout = { panel: Rect; video: Rect; full: Rect; mini: Rect; rPanel: number; rVideo: string };

const reduce = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** A damped spring sampled into a CSS linear() easing, with a plain fallback. */
function springEasing(stiffness = 170, damping = 22, mass = 1): { easing: string; duration: number } {
  const w0 = Math.sqrt(stiffness / mass);
  const zeta = damping / (2 * Math.sqrt(stiffness * mass));
  const wd = w0 * Math.sqrt(Math.max(0, 1 - zeta * zeta));
  const pos = (t: number) =>
    zeta < 1
      ? 1 - Math.exp(-zeta * w0 * t) * (Math.cos(wd * t) + ((zeta * w0) / wd) * Math.sin(wd * t))
      : 1 - Math.exp(-w0 * t) * (1 + w0 * t);
  let end = 0.2;
  while (end < 3 && Math.abs(1 - pos(end)) > 0.001) end += 0.02;
  const n = 44;
  const pts: string[] = [];
  for (let i = 0; i <= n; i++) pts.push(pos((end * i) / n).toFixed(4));
  pts[n] = '1';
  const ok = typeof CSS !== 'undefined' && CSS.supports('animation-timing-function', 'linear(0, 1)');
  return ok ? { easing: `linear(${pts.join(',')})`, duration: Math.round(end * 1000) } : { easing: 'cubic-bezier(.2,.9,.1,1)', duration: 560 };
}

export class PlayerShell {
  state: PState = 'closed';
  private root: HTMLElement;
  private panel: HTMLElement;
  private video: HTMLElement;
  private full: HTMLElement;
  private mini: HTMLElement;
  private anims: Animation[] = [];
  private spring = springEasing(190, 24);
  private soft = springEasing(150, 26);
  private onResize = () => this.place(this.state === 'closed' ? 'full' : this.state);

  constructor(root: HTMLElement) {
    this.root = root;
    this.panel = root.querySelector('.pl-panel')!;
    this.video = root.querySelector('.pl-video')!;
    this.full = root.querySelector('.pl-full')!;
    this.mini = root.querySelector('.pl-mini')!;
    window.addEventListener('resize', this.onResize, { passive: true });
  }

  destroy() {
    window.removeEventListener('resize', this.onResize);
  }

  layout(state: Exclude<PState, 'closed'>): Layout {
    const vw = document.documentElement.clientWidth;
    const vh = window.innerHeight;
    if (state === 'full') {
      // Leave real breathing room around the card and keep it dead centre.
      const padX = vw < 640 ? 12 : Math.max(32, vw * 0.07);
      const padY = vw < 640 ? 16 : Math.max(28, vh * 0.08);
      const ctl = vw < 720 ? 150 : 112;
      let w = Math.min(1000, vw - padX * 2);
      let vhVid = (w * 9) / 16;
      if (vhVid + ctl > vh - padY * 2) {
        vhVid = Math.max(140, vh - padY * 2 - ctl);
        w = Math.min(w, (vhVid * 16) / 9);
        vhVid = (w * 9) / 16;
      }
      const h = vhVid + ctl;
      const x = (vw - w) / 2;
      const y = Math.max(12, (vh - h) / 2);
      return {
        panel: { x, y, w, h },
        video: { x, y, w, h: vhVid },
        full: { x, y: y + vhVid, w, h: ctl },
        mini: { x, y: y + vhVid, w, h: ctl },
        rPanel: 22,
        rVideo: '22px 22px 0 0',
      };
    }
    if (vw >= 720) {
      const w = 340, vH = (w * 9) / 16, bar = 62, m = 22;
      const x = vw - w - m, y = vh - vH - bar - m;
      return {
        panel: { x, y, w, h: vH + bar },
        video: { x, y, w, h: vH },
        full: { x, y: y + vH, w, h: bar },
        mini: { x, y: y + vH, w, h: bar },
        rPanel: 18,
        rVideo: '18px 18px 0 0',
      };
    }
    const m = 10, h = 68;
    const x = m, y = vh - h - m;
    const vH = h - 16, vW = (vH * 16) / 9;
    return {
      panel: { x, y, w: vw - m * 2, h },
      video: { x: x + 8, y: y + 8, w: vW, h: vH },
      full: { x: x + vW + 16, y, w: vw - m * 2 - vW - 16, h },
      mini: { x: x + vW + 16, y, w: vw - m * 2 - vW - 16, h },
      rPanel: 16,
      rVideo: '9px',
    };
  }

  private setRect(el: HTMLElement, r: Rect) {
    el.style.left = `${r.x}px`;
    el.style.top = `${r.y}px`;
    el.style.width = `${r.w}px`;
    el.style.height = `${r.h}px`;
  }

  /** Puts everything where `state` wants it, with no animation. */
  private place(state: Exclude<PState, 'closed'>) {
    const L = this.layout(state);
    this.setRect(this.panel, L.panel);
    this.setRect(this.video, L.video);
    this.setRect(this.full, L.full);
    this.setRect(this.mini, L.mini);
    this.panel.style.borderRadius = `${L.rPanel}px`;
    this.video.style.borderRadius = L.rVideo;
    return L;
  }

  private stopAnims() {
    this.anims.forEach((a) => a.cancel());
    this.anims = [];
    this.video.style.transform = '';
  }

  private visualRect(el: HTMLElement): Rect {
    const r = el.getBoundingClientRect();
    return { x: r.left, y: r.top, w: r.width, h: r.height };
  }

  private showUi(state: PState) {
    this.full.setAttribute('aria-hidden', String(state !== 'full'));
    this.mini.setAttribute('aria-hidden', String(state !== 'mini'));
    this.root.dataset.state = state;
    document.body.classList.toggle('has-mini', state === 'mini');
    document.documentElement.classList.toggle('lock', state === 'full');
  }

  private animate(fromVideo: Rect, fromPanel: Rect, to: Layout, opts: { fadeIn?: boolean; ease?: { easing: string; duration: number } } = {}) {
    const { easing, duration } = opts.ease ?? this.spring;
    const s = fromVideo.w / to.video.w;
    const dx = fromVideo.x - to.video.x;
    const dy = fromVideo.y - to.video.y;
    const fromRadius = getComputedStyle(this.video).borderRadius;
    this.anims.push(
      this.video.animate(
        [
          { transform: `translate(${dx}px, ${dy}px) scale(${s})`, borderRadius: scaleRadius(fromRadius, 1 / s) },
          { transform: 'translate(0, 0) scale(1)', borderRadius: to.rVideo },
        ],
        { duration, easing },
      ),
      this.panel.animate(
        [
          { left: `${fromPanel.x}px`, top: `${fromPanel.y}px`, width: `${fromPanel.w}px`, height: `${fromPanel.h}px`, opacity: opts.fadeIn ? 0 : 1 },
          { left: `${to.panel.x}px`, top: `${to.panel.y}px`, width: `${to.panel.w}px`, height: `${to.panel.h}px`, opacity: 1 },
        ],
        { duration, easing },
      ),
    );
    const ui = this.state === 'full' ? this.full : this.mini;
    this.anims.push(
      ui.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], {
        duration: 320,
        delay: duration * 0.35,
        easing: 'cubic-bezier(.2,.8,.2,1)',
        fill: 'backwards',
      }),
    );
  }

  /** Opens from `origin` (a card thumbnail on screen) or zooms in from the middle. */
  open(origin: Rect | null) {
    const wasClosed = this.state === 'closed';
    const fromVideo = wasClosed ? null : this.visualRect(this.video);
    const fromPanel = wasClosed ? null : this.visualRect(this.panel);
    this.stopAnims();
    this.root.hidden = false;
    this.state = 'full';
    this.showUi('full');
    const L = this.place('full');
    if (reduce()) return;
    if (fromVideo && fromPanel) return this.animate(fromVideo, fromPanel, L);
    const start = origin ?? centerShrink(L.video, 0.86);
    this.animate(start, origin ?? centerShrink(L.panel, 0.86), L, { fadeIn: !origin });
  }

  minimize() {
    if (this.state !== 'full') return;
    this.morphTo('mini');
  }

  expand() {
    if (this.state !== 'mini') return;
    this.morphTo('full');
  }

  private morphTo(state: 'full' | 'mini') {
    const fromVideo = this.visualRect(this.video);
    const fromPanel = this.visualRect(this.panel);
    this.stopAnims();
    this.state = state;
    this.showUi(state);
    const L = this.place(state);
    if (!reduce()) this.animate(fromVideo, fromPanel, L, { ease: state === 'mini' ? this.soft : this.spring });
  }

  /** Shrinks back into `target` (the card it came from) or zooms out and fades. */
  close(target: Rect | null): Promise<void> {
    if (this.state === 'closed') return Promise.resolve();
    const fromVideo = this.visualRect(this.video);
    const fromPanel = this.visualRect(this.panel);
    this.stopAnims();
    this.state = 'closed';
    this.full.setAttribute('aria-hidden', 'true');
    this.mini.setAttribute('aria-hidden', 'true');
    this.root.dataset.state = 'closing';
    document.body.classList.remove('has-mini');
    document.documentElement.classList.remove('lock');
    const done = () => {
      this.root.hidden = true;
      this.root.dataset.state = 'closed';
      this.stopAnims();
    };
    if (reduce()) {
      done();
      return Promise.resolve();
    }
    const end = target ?? centerShrink(fromVideo, 0.8);
    const endPanel = target ?? centerShrink(fromPanel, 0.8);
    const s = end.w / fromVideo.w;
    const duration = 420;
    const easing = 'cubic-bezier(.4,0,.2,1)';
    // Hold the current geometry as the base and animate away from it.
    this.setRect(this.video, fromVideo);
    this.setRect(this.panel, fromPanel);
    const a = this.video.animate(
      [
        { transform: 'translate(0,0) scale(1)', opacity: 1 },
        { transform: `translate(${end.x - fromVideo.x}px, ${end.y - fromVideo.y}px) scale(${s})`, opacity: target ? 1 : 0, offset: 0.85 },
        { transform: `translate(${end.x - fromVideo.x}px, ${end.y - fromVideo.y}px) scale(${s})`, opacity: 0 },
      ],
      { duration, easing, fill: 'forwards' },
    );
    this.anims.push(
      a,
      this.panel.animate(
        [
          { left: `${fromPanel.x}px`, top: `${fromPanel.y}px`, width: `${fromPanel.w}px`, height: `${fromPanel.h}px`, opacity: 1 },
          { left: `${endPanel.x}px`, top: `${endPanel.y}px`, width: `${endPanel.w}px`, height: `${endPanel.h}px`, opacity: 0 },
        ],
        { duration: duration * 0.9, easing, fill: 'forwards' },
      ),
    );
    return a.finished.then(done, done);
  }
}

function centerShrink(r: Rect, k: number): Rect {
  return { x: r.x + (r.w * (1 - k)) / 2, y: r.y + (r.h * (1 - k)) / 2, w: r.w * k, h: r.h * k };
}

/** Border radius values divided by the scale, so corners look right mid-zoom. */
function scaleRadius(value: string, k: number) {
  return value
    .split(' ')
    .map((v) => (v.endsWith('px') ? `${parseFloat(v) * k}px` : v))
    .join(' ');
}
