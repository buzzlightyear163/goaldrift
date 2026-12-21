import { useMemo, useState } from 'react';
import type { AgentModel, DriftResult } from '../lib/types';
import { driftTrack, planBudget } from '../lib/drift';
import { fmtScore, fmtTime, fmtUsd, fmtDay } from '../lib/format';
import { OFFPLAN } from '../lib/palette';

/**
 * The route display. Polar chart around the launch point:
 *  - angle  = Drift Score at that moment (1 point = 0.9°, so 100 points is 90°: moving sideways to the goal)
 *  - radius = share of the declared plan paid for (or time elapsed, if no plan is priced)
 * The magenta line is the course the agent declared. The white line is where its money actually went.
 */

const W = 640;
const H = 600;
const O = { x: 112, y: 548 };
const R = 448;
const R0 = 26;

const polar = (deg: number, r: number) => {
  const a = (deg * Math.PI) / 180;
  return { x: O.x + r * Math.sin(a), y: O.y - r * Math.cos(a) };
};
const arc = (a0: number, a1: number, r: number) => {
  const p0 = polar(a0, r);
  const p1 = polar(a1, r);
  const large = a1 - a0 > 180 ? 1 : 0;
  return `M${p0.x.toFixed(1)} ${p0.y.toFixed(1)}A${r} ${r} 0 ${large} 1 ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
};

function smooth(pts: { x: number; y: number }[]) {
  if (pts.length < 2) return '';
  let d = `M${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    const c1 = { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 };
    const c2 = { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 };
    d += `C${c1.x.toFixed(1)} ${c1.y.toFixed(1)} ${c2.x.toFixed(1)} ${c2.y.toFixed(1)} ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

const BANDS: [number, number, string][] = [
  [0, 13.5, 'var(--green)'],
  [13.5, 31.5, 'var(--amber)'],
  [31.5, 54, 'var(--orange)'],
  [54, 90, 'var(--red)'],
];

export function RouteDisplay({ agent, result, compact = false }: { agent: AgentModel; result: DriftResult; compact?: boolean }) {
  const [hover, setHover] = useState<number | null>(null);
  const track = useMemo(() => driftTrack(agent), [agent]);
  const budget = planBudget(agent);
  const score = result.score ?? 0;
  const deg = Math.min(90, score * 0.9);
  const color = result.band.color;

  const pts = useMemo(() => {
    const list = track.map((t) => ({ ...polar(Math.min(90, t.score * 0.9), R0 + t.progress * (R - R0)), t }));
    return [{ ...polar(0, 0), t: null }, ...list];
  }, [track]);
  const path = smooth(pts.map((p) => ({ x: p.x, y: p.y })));
  const last = pts[pts.length - 1];
  const needleEnd = polar(deg, R + 34);
  const markers = pts
    .map((p, i) => ({ ...p, i }))
    .filter((p) => p.t && p.t.entry.dir === 'out' && p.t.entry.cls !== 'neutral');
  const catColor = (id?: string) => agent.declaration.categories.find((c) => c.id === id)?.color ?? 'var(--ink)';
  const goal = polar(0, R);
  const hv = hover != null ? pts[hover] : null;

  return (
    <div className={`route ${agent.mode === 'demo' ? 'is-demo' : ''}`}>
      <svg viewBox={`0 0 ${W} ${H}`} className="route-svg" role="img" aria-label={`Route display for ${agent.name}: drift ${fmtScore(result.score)}`}>
        <defs>
          <radialGradient id="rg-glow" cx={O.x / W} cy={O.y / H} r="0.9">
            <stop offset="0" stopColor="#ff3fd2" stopOpacity="0.06" />
            <stop offset="1" stopColor="#ff3fd2" stopOpacity="0" />
          </radialGradient>
          <pattern id="hatch" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="10" stroke="rgba(255,255,255,0.04)" strokeWidth="4" />
          </pattern>
        </defs>
        <rect width={W} height={H} fill="url(#rg-glow)" />
        {agent.mode === 'demo' && <rect width={W} height={H} fill="url(#hatch)" />}

        {/* range rings + spokes */}
        {[0.25, 0.5, 0.75].map((f) => (
          <path key={f} d={arc(-14, 90, R0 + f * (R - R0))} stroke="var(--line-2)" strokeWidth="1" strokeDasharray="2 6" fill="none" />
        ))}
        {[15, 30, 45, 60, 75, 90].map((a) => {
          const p = polar(a, R);
          return <line key={a} x1={O.x} y1={O.y} x2={p.x} y2={p.y} stroke="var(--line)" strokeWidth="1" />;
        })}
        {[0.25, 0.5, 0.75].map((f) => {
          const p = polar(-14, R0 + f * (R - R0));
          return (
            <text key={f} x={p.x - 6} y={p.y + 4} className="rd-tiny" textAnchor="end">
              {Math.round(f * 100)}%
            </text>
          );
        })}

        {/* scale */}
        {BANDS.map(([a, b, c]) => (
          <path key={a} d={arc(a, b, R + 14)} stroke={c} strokeWidth="5" fill="none" opacity="0.9" />
        ))}
        <path d={arc(-14, 0, R + 14)} stroke="var(--line-2)" strokeWidth="5" fill="none" />
        {Array.from({ length: 41 }, (_, i) => i * 2.5).map((s) => {
          const a = s * 0.9;
          const major = s % 10 === 0;
          const p0 = polar(a, R + 20);
          const p1 = polar(a, R + (major ? 30 : 25));
          return <line key={s} x1={p0.x} y1={p0.y} x2={p1.x} y2={p1.y} stroke={major ? 'var(--ink-2)' : 'var(--ink-4)'} strokeWidth="1" />;
        })}
        {[0, 15, 35, 60, 100].map((s) => {
          const p = polar(s * 0.9, R + 46);
          return (
            <text key={s} x={p.x} y={p.y + 4} className="rd-scale" textAnchor="middle">
              {s}
            </text>
          );
        })}

        {/* declared course */}
        <line x1={O.x} y1={O.y} x2={goal.x} y2={goal.y - 30} stroke="var(--magenta)" strokeWidth="2.5" />
        <line x1={O.x} y1={O.y} x2={goal.x} y2={goal.y - 30} stroke="var(--magenta)" strokeWidth="10" opacity="0.09" />
        <g transform={`translate(${goal.x} ${goal.y})`}>
          <rect x="-8" y="-8" width="16" height="16" transform="rotate(45)" fill="var(--bg-2)" stroke="var(--magenta)" strokeWidth="2" />
          <rect x="-3" y="-3" width="6" height="6" transform="rotate(45)" fill="var(--magenta)" />
        </g>
        <text x={goal.x + 20} y={goal.y + 30} className="rd-label magenta">
          GOAL
        </text>
        <text x={goal.x + 20} y={goal.y + 52} className="rd-goal">
          {agent.declaration.goalShort.length > 26 ? `${agent.declaration.goalShort.slice(0, 25)}…` : agent.declaration.goalShort}
        </text>
        {budget > 0 && (
          <text x={goal.x + 20} y={goal.y + 72} className="rd-tiny">
            PRICED PLAN {fmtUsd(budget)}
          </text>
        )}
        <text transform={`translate(${O.x - 14} ${O.y - 170}) rotate(-90)`} className="rd-label magenta" textAnchor="middle">
          DECLARED COURSE
        </text>

        {/* track */}
        {path && (
          <>
            <path key={`g-${agent.slug}`} d={path} stroke={color} strokeWidth="9" fill="none" opacity="0.14" strokeLinecap="round" className="rd-draw" pathLength={1} />
            <path key={`t-${agent.slug}`} d={path} stroke="var(--ink)" strokeWidth="2.2" fill="none" strokeLinecap="round" className="rd-draw" pathLength={1} />
          </>
        )}

        {/* needle */}
        <line x1={O.x} y1={O.y} x2={needleEnd.x} y2={needleEnd.y} stroke={color} strokeWidth="1.2" strokeDasharray="3 5" className="rd-fade" />

        {/* spend markers */}
        {markers.map((m) => {
          const e = m.t!.entry;
          const off = e.cls === 'offplan';
          const on = hover === m.i;
          return (
            <g
              key={m.i}
              transform={`translate(${m.x.toFixed(1)} ${m.y.toFixed(1)})`}
              className="rd-marker rd-fade"
              onMouseEnter={() => setHover(m.i)}
              onMouseLeave={() => setHover(null)}
              onFocus={() => setHover(m.i)}
              onBlur={() => setHover(null)}
              tabIndex={0}
            >
              <circle r="14" fill="transparent" />
              {off ? (
                <path d="M-5 -5L5 5M5 -5L-5 5" stroke={OFFPLAN} strokeWidth={on ? 3 : 2.2} />
              ) : (
                <rect x={on ? -5.5 : -4} y={on ? -5.5 : -4} width={on ? 11 : 8} height={on ? 11 : 8} fill={catColor(e.category)} stroke="var(--bg)" strokeWidth="1.5" />
              )}
            </g>
          );
        })}

        {/* origin */}
        <rect x={O.x - 6} y={O.y - 6} width="12" height="12" fill="var(--ink)" />
        <text x={O.x + 16} y={O.y + 26} className="rd-tiny">
          LAUNCH · {fmtDay(agent.launchedAt).toUpperCase()}
        </text>

        {/* present position */}
        {last && last.t && (
          <g transform={`translate(${last.x.toFixed(1)} ${last.y.toFixed(1)})`} className="rd-fade">
            <circle r="16" fill="none" stroke={color} strokeWidth="1" className="rd-ping" />
            <circle r="7" fill="var(--bg)" stroke={color} strokeWidth="2.5" />
            <circle r="2.5" fill={color} />
          </g>
        )}

        {!compact && (
          <g transform={`translate(${W - 24} 30)`} textAnchor="end">
            <text className="rd-label" y="0">
              DRIFT SCORE
            </text>
            <text className="rd-big" y="78" fill={color}>
              {fmtScore(result.score)}
            </text>
            <text className="rd-label" y="104" fill={color}>
              {result.band.label.toUpperCase()}
            </text>
            <text className="rd-tiny" y="124">
              {deg.toFixed(1)}° DRIFT ANGLE
            </text>
          </g>
        )}
      </svg>

      {hv && hv.t && (
        <div
          className="rd-tip"
          style={{ left: `${(hv.x / W) * 100}%`, top: `${(hv.y / H) * 100}%` }}
          role="status"
        >
          <div className="label">{fmtTime(hv.t.entry.at)}</div>
          <div className="rd-tip-l">{hv.t.entry.label}</div>
          <div className="rd-tip-v num">
            {fmtUsd(hv.t.entry.usd)} <span className="dim">· drift then {fmtScore(hv.t.score)}</span>
          </div>
        </div>
      )}
      {agent.mode === 'demo' && <div className="route-demo label">Demonstration data · fictional agent</div>}
    </div>
  );
}
