import { useMemo, useState } from 'react';
import type { AgentModel, Band } from '../lib/types';
import { BANDS, driftTrack } from '../lib/drift';
import { fmtScore, fmtTime } from '../lib/format';

/** 0–100 track split into the four bands, with a marker at the score. */
export function BandMeter({ score, band }: { score: number | null; band: Band }) {
  return (
    <div className="bmeter" role="img" aria-label={score == null ? band.label : `${fmtScore(score)} of 100, ${band.label}`}>
      <div className="bmeter-track">
        {BANDS.map((b, i) => {
          const lo = i === 0 ? 0 : BANDS[i - 1].max;
          return <i key={b.id} style={{ width: `${b.max - lo}%`, background: b.color, opacity: band.id === b.id ? 1 : 0.22 }} />;
        })}
      </div>
      {score != null && <span className="bmeter-mark" style={{ left: `${Math.min(100, Math.max(0, score))}%`, borderColor: band.color }} />}
      <div className="bmeter-scale">
        <span>0</span>
        <span>15</span>
        <span>35</span>
        <span>60</span>
        <span>100</span>
      </div>
    </div>
  );
}

/** The Drift Score replayed event by event, on the band background. */
export function DriftChart({ agent, height = 168 }: { agent: AgentModel; height?: number }) {
  const track = useMemo(() => driftTrack(agent), [agent]);
  const [hover, setHover] = useState<number | null>(null);
  if (track.length < 2) return <div className="dchart-none">Not enough history yet.</div>;
  const W = 600;
  const H = height;
  const pad = { l: 28, r: 8, t: 10, b: 22 };
  const t0 = new Date(track[0].at).getTime();
  const t1 = new Date(track[track.length - 1].at).getTime();
  const span = Math.max(1, t1 - t0);
  const top = Math.min(100, Math.max(40, Math.ceil((Math.max(...track.map((p) => p.score)) + 10) / 10) * 10));
  const X = (at: string) => pad.l + ((new Date(at).getTime() - t0) / span) * (W - pad.l - pad.r);
  const Y = (v: number) => pad.t + (1 - Math.min(v, top) / top) * (H - pad.t - pad.b);
  const pts = track.map((p) => [X(p.at), Y(p.score)] as const);
  const line = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join('');
  const area = `${line}L${pts[pts.length - 1][0].toFixed(1)},${Y(0)}L${pts[0][0].toFixed(1)},${Y(0)}Z`;
  const last = track[track.length - 1];
  const band = BANDS.find((b) => last.score <= b.max) ?? BANDS[3];
  const h = hover != null ? track[hover] : null;
  const onMove = (ev: React.PointerEvent<SVGSVGElement>) => {
    const r = ev.currentTarget.getBoundingClientRect();
    const x = ((ev.clientX - r.left) / r.width) * W;
    let best = 0;
    let bd = Infinity;
    pts.forEach(([px], i) => {
      const d = Math.abs(px - x);
      if (d < bd) {
        bd = d;
        best = i;
      }
    });
    setHover(best);
  };
  return (
    <div className="dchart">
      <svg viewBox={`0 0 ${W} ${H}`} onPointerMove={onMove} onPointerLeave={() => setHover(null)} role="img" aria-label={`Drift Score over time, now ${fmtScore(last.score)}`}>
        {BANDS.map((b, i) => {
          const lo = i === 0 ? 0 : BANDS[i - 1].max;
          if (lo >= top) return null;
          return <rect key={b.id} x={pad.l} width={W - pad.l - pad.r} y={Y(Math.min(b.max, top))} height={Y(lo) - Y(Math.min(b.max, top))} fill={b.color} opacity={0.06} />;
        })}
        {[0, 15, 35, 60, 100].filter((v) => v <= top).map((v) => (
          <g key={v}>
            <line x1={pad.l} x2={W - pad.r} y1={Y(v)} y2={Y(v)} stroke="var(--line)" strokeDasharray={v === 0 ? undefined : '2 4'} />
            <text x={pad.l - 6} y={Y(v) + 3.5} textAnchor="end" className="dchart-ax">
              {v}
            </text>
          </g>
        ))}
        <path d={area} fill="url(#dg)" />
        <defs>
          <linearGradient id="dg" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="var(--accent)" stopOpacity="0.18" />
            <stop offset="1" stopColor="var(--accent)" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={line} fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        <circle cx={pts[pts.length - 1][0]} cy={pts[pts.length - 1][1]} r="4" fill="#fff" stroke={band.color} strokeWidth="2" vectorEffect="non-scaling-stroke" />
        {h && hover != null && (
          <line x1={pts[hover][0]} x2={pts[hover][0]} y1={pad.t} y2={H - pad.b} stroke="var(--ink-3)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        )}
        <text x={pad.l} y={H - 5} className="dchart-ax">
          {fmtTime(track[0].at)}
        </text>
        <text x={W - pad.r} y={H - 5} textAnchor="end" className="dchart-ax">
          {fmtTime(last.at)}
        </text>
      </svg>
      <div className="dchart-tip" aria-live="polite">
        {h ? (
          <>
            <b>{fmtScore(h.score)}</b> after {h.entry.label} · {fmtTime(h.entry.at)}
          </>
        ) : (
          <>Hover to replay the score, one ledger row at a time.</>
        )}
      </div>
    </div>
  );
}
