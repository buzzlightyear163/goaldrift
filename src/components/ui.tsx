import { useState, type ReactNode } from 'react';
import type { AgentModel, Band } from '../lib/types';
import { fmtScore } from '../lib/format';

export function ModeChip({ mode, title }: { mode: AgentModel['mode']; title?: string }) {
  const text = { live: 'Live', snapshot: 'Snapshot', demo: 'Demo data', unscored: 'Unscored' }[mode];
  return (
    <span className={`chip ${mode}`} title={title}>
      {(mode === 'live' || mode === 'snapshot') && <span className="dot" />}
      {text}
    </span>
  );
}

export function BandChip({ band }: { band: Band }) {
  return (
    <span className="chip" style={{ color: band.color, borderColor: 'currentColor' }}>
      {band.label}
    </span>
  );
}

export function CopyButton({ value, label, full }: { value: string; label?: string; full?: boolean }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="copy"
      title={`Copy ${value}`}
      onClick={() => {
        navigator.clipboard?.writeText(value).then(() => {
          setDone(true);
          setTimeout(() => setDone(false), 1400);
        });
      }}
    >
      <span>{label ?? (full ? value : `${value.slice(0, 4)}…${value.slice(-4)}`)}</span>
      {done ? (
        <span style={{ color: 'var(--green)' }}>Copied</span>
      ) : (
        <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <rect x="5" y="5" width="9" height="9" stroke="currentColor" strokeWidth="1.4" />
          <path d="M11 2H2v9" stroke="currentColor" strokeWidth="1.4" />
        </svg>
      )}
    </button>
  );
}

export function Ext({ href, children, className = 'link' }: { href: string; children: ReactNode; className?: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
      {children}
    </a>
  );
}

/** Quarter dial: 0° is the declared course, 90° is spending nothing on it. 1 point = 0.9°. */
export function Dial({ score, band, size = 44 }: { score: number | null; band: Band; size?: number }) {
  const o = { x: 5, y: 39 };
  const r = 32;
  const pt = (deg: number, rr = r) => {
    const a = (deg * Math.PI) / 180;
    return [o.x + rr * Math.sin(a), o.y - rr * Math.cos(a)];
  };
  const arc = (a0: number, a1: number, rr = r) => {
    const [x0, y0] = pt(a0, rr);
    const [x1, y1] = pt(a1, rr);
    return `M${x0.toFixed(2)} ${y0.toFixed(2)}A${rr} ${rr} 0 0 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
  };
  const segs: [number, number, string][] = [
    [0, 13.5, 'var(--green)'],
    [13.5, 31.5, 'var(--amber)'],
    [31.5, 54, 'var(--orange)'],
    [54, 90, 'var(--red)'],
  ];
  const deg = score == null ? null : Math.min(90, score * 0.9);
  const [nx, ny] = deg == null ? [0, 0] : pt(deg, r + 2);
  return (
    <svg width={size} height={size} viewBox="0 0 44 44" aria-hidden="true" style={{ flex: 'none' }}>
      {segs.map(([a, b, c]) => (
        <path key={a} d={arc(a, b)} stroke={c} strokeWidth="2.4" fill="none" opacity={0.35} />
      ))}
      <path d={`M${o.x} ${o.y}V${o.y - r - 3}`} stroke="var(--magenta)" strokeWidth="1.6" />
      {deg != null ? (
        <>
          <path d={`M${o.x} ${o.y}L${nx.toFixed(2)} ${ny.toFixed(2)}`} stroke={band.color} strokeWidth="2.2" />
          <circle cx={o.x} cy={o.y} r="2.4" fill={band.color} />
        </>
      ) : (
        <circle cx={o.x} cy={o.y} r="2.4" fill="var(--ink-4)" />
      )}
    </svg>
  );
}

/** Score as a small ring: the filled share is the score, coloured by band. */
export function ScoreBlock({ score, band, size = 'md' }: { score: number | null; band: Band; size?: 'sm' | 'md' | 'lg' }) {
  const px = size === 'lg' ? 64 : size === 'md' ? 44 : 34;
  const r = 15;
  const c = 2 * Math.PI * r;
  const v = score == null ? 0 : Math.max(0, Math.min(100, score));
  return (
    <span className={`sblock sblock-${size}`}>
      <svg width={px} height={px} viewBox="0 0 36 36" aria-hidden="true">
        <circle cx="18" cy="18" r={r} fill="none" stroke="var(--bg-3)" strokeWidth="4" />
        {score != null && (
          <circle cx="18" cy="18" r={r} fill="none" stroke={band.color} strokeWidth="4" strokeLinecap="round" strokeDasharray={`${(v / 100) * c} ${c}`} transform="rotate(-90 18 18)" />
        )}
      </svg>
      <b className="num" style={{ color: score == null ? 'var(--ink-3)' : band.color }}>
        {fmtScore(score)}
      </b>
    </span>
  );
}

export function Stat({ label, value, sub, tone }: { label: string; value: ReactNode; sub?: ReactNode; tone?: string }) {
  return (
    <div className="stat">
      <div className="label">{label}</div>
      <div className="stat-v num" style={tone ? { color: tone } : undefined}>
        {value}
      </div>
      {sub && <div className="stat-s">{sub}</div>}
    </div>
  );
}
