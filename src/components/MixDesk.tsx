'use client';
import { useState } from 'react';

/**
 * A little mixing console on the rate card. Purely for fun: drag the faders and
 * the meters follow; while a song is playing on the site the meters run hot.
 * No audio is touched.
 */
const CHANNELS = [
  { id: 'VOX', v: 0.82 },
  { id: 'HARM', v: 0.6 },
  { id: 'VERB', v: 0.45 },
  { id: 'INST', v: 0.7 },
  { id: 'MSTR', v: 0.78 },
];

const db = (v: number) => {
  if (v <= 0.01) return '-∞';
  const d = 20 * Math.log10(v / 0.78);
  return `${d > 0 ? '+' : ''}${d.toFixed(1)}`;
};

export default function MixDesk() {
  const [vals, setVals] = useState(CHANNELS.map((c) => c.v));
  return (
    <div className="desk">
      {CHANNELS.map((c, i) => (
        <div className="ch" key={c.id} style={{ '--v': vals[i], '--d': `${0.55 + ((i * 37) % 5) * 0.09}s` } as React.CSSProperties}>
          <span className="db mono" aria-hidden="true">{db(vals[i])}</span>
          <div className="ch-body">
            <div className="meter" aria-hidden="true"><i /><i /></div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={vals[i]}
              aria-label={`${c.id} fader`}
              onChange={(e) => setVals((v) => v.map((x, k) => (k === i ? Number(e.target.value) : x)))}
              onDoubleClick={() => setVals((v) => v.map((x, k) => (k === i ? CHANNELS[i].v : x)))}
            />
          </div>
          <span className="ch-name mono">{c.id}</span>
        </div>
      ))}
    </div>
  );
}
