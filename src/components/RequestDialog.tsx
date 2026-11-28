'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { L } from '@/lib/content/copy';
import { T } from './T';
import { useLang } from './lang';

type Labels = Record<'title' | 'lead' | 'name' | 'namePh' | 'contact' | 'contactPh' | 'deadline' | 'deadlinePh' | 'refs' | 'refsPh' | 'brief' | 'briefPh' | 'send' | 'note' | 'close', L>;

/** Any element with [data-open-request] opens this. It writes a mailto, nothing is stored. */
export default function RequestDialog({ email, labels: t }: { email: string; labels: Labels }) {
  const [open, setOpen] = useState(false);
  const lang = useLang();
  const lastFocus = useRef<HTMLElement | null>(null);
  const card = useRef<HTMLDivElement>(null);

  const close = useCallback(() => {
    setOpen(false);
    document.documentElement.classList.remove('lock');
    lastFocus.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const opener = (e.target as HTMLElement).closest('[data-open-request]');
      if (!opener) return;
      e.preventDefault();
      lastFocus.current = opener as HTMLElement;
      setOpen(true);
      document.documentElement.classList.add('lock');
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, []);

  useEffect(() => {
    if (!open) return;
    card.current?.querySelector<HTMLInputElement>('input')?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopPropagation(); close(); }
      if (e.key === 'Tab' && card.current) {
        const f = card.current.querySelectorAll<HTMLElement>('button, input, textarea, a[href]');
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open, close]);

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const g = (k: string) => String(fd.get(k) ?? '').trim();
    const body = [
      `name: ${g('name')}`,
      `contact: ${g('contact')}`,
      `deadline: ${g('deadline') || 'flexible'}`,
      `links: ${g('refs') || '-'}`,
      '',
      g('brief'),
      '',
      '(sent from the zeikou site)',
    ].join('\n');
    window.location.href = `mailto:${email}?subject=${encodeURIComponent(`[mix request] ${g('name') || 'someone'}`)}&body=${encodeURIComponent(body)}`;
  };

  return (
    <div className="req" hidden={!open}>
      <div className="req-bg" onClick={close} />
      <div className="req-card" role="dialog" aria-modal="true" aria-labelledby="req-title" ref={card}>
        <div className="req-head">
          <h2 id="req-title"><T v={t.title} /></h2>
          <button type="button" className="icon-btn" onClick={close} aria-label={t.close[lang]}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        </div>
        <p className="req-lead"><T v={t.lead} /></p>
        <form className="form" onSubmit={submit}>
          <label className="field"><span><T v={t.name} /></span><input name="name" required maxLength={80} placeholder={t.namePh[lang]} autoComplete="name" /></label>
          <label className="field"><span><T v={t.contact} /></span><input name="contact" required maxLength={120} placeholder={t.contactPh[lang]} /></label>
          <label className="field"><span><T v={t.deadline} /></span><input name="deadline" maxLength={80} placeholder={t.deadlinePh[lang]} /></label>
          <label className="field"><span><T v={t.refs} /></span><input name="refs" maxLength={400} placeholder={t.refsPh[lang]} /></label>
          <label className="field wide"><span><T v={t.brief} /></span><textarea name="brief" required rows={4} maxLength={2000} placeholder={t.briefPh[lang]} /></label>
          <button className="btn btn-primary" type="submit"><T v={t.send} /></button>
          <p className="form-note"><T v={t.note} />: <a href={`mailto:${email}`}>{email}</a></p>
        </form>
      </div>
    </div>
  );
}
