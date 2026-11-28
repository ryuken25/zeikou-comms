'use client';
import { useState } from 'react';
import type { L } from '@/lib/content/copy';
import { T } from './T';

export default function Faq({ items }: { items: { q: L; a: L }[] }) {
  const [open, setOpen] = useState<number>(-1);
  return (
    <div className="qa">
      {items.map((it, i) => {
        const on = open === i;
        return (
          <div className="qa-item" data-open={on ? '1' : '0'} key={i}>
            <button type="button" className="qa-q" aria-expanded={on} aria-controls={`qa-${i}`} onClick={() => setOpen(on ? -1 : i)}>
              <span className="n mono">{String(i + 1).padStart(2, '0')}</span>
              <span><T v={it.q} /></span>
              <span className="pm" aria-hidden="true" />
            </button>
            <div className="qa-a" id={`qa-${i}`} role="region">
              <div><p><T v={it.a} /></p></div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
