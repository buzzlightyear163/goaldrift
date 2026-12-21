import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { AgentModel, DriftResult } from '../lib/types';
import { driftTrack } from '../lib/drift';
import { fmtUsd, fmtScore } from '../lib/format';
import type { Market } from '../lib/api';

export function Spark({ agent, color }: { agent: AgentModel; color: string }) {
  const pts = useMemo(() => {
    const tr = driftTrack(agent);
    if (tr.length < 2) return '';
    const step = Math.max(1, Math.floor(tr.length / 28));
    const s = tr.filter((_, i) => i % step === 0 || i === tr.length - 1).map((x) => x.score);
    const max = Math.max(20, ...s);
    return s.map((v, i) => `${((i / (s.length - 1)) * 80).toFixed(1)},${(22 - (v / max) * 18).toFixed(1)}`).join(' ');
  }, [agent]);
  if (!pts) return <span className="spark-none" />;
  return (
    <svg className="spark" viewBox="0 0 80 24" aria-hidden="true">
      <polyline points={pts} fill="none" stroke={color} strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

export function Avatar({ agent, image }: { agent: AgentModel; image?: string | null }) {
  const [broken, setBroken] = useState(false);
  if (image && !broken) return <img className="av" src={image} alt="" onError={() => setBroken(true)} loading="lazy" />;
  return (
    <span className={`av av-mono ${agent.mode === 'demo' ? 'demo' : ''}`} aria-hidden="true">
      {agent.ticker.slice(0, 1)}
    </span>
  );
}

export function StatusPill({ result, agent }: { result: DriftResult; agent: AgentModel }) {
  const id = agent.mode === 'unscored' ? 'none' : result.band.id;
  const label = agent.mode === 'unscored' ? 'No declaration' : result.band.label;
  return (
    <span className={`pill pill-${id}`}>
      <i />
      {label}
    </span>
  );
}

type Filter = 'all' | 'live' | 'unscored' | 'demo';

export function Monitor({
  agents,
  scores,
  markets,
  compact = false,
  tabs = true,
  offplan = false,
}: {
  agents: AgentModel[];
  scores: Record<string, DriftResult>;
  markets?: Record<string, Market | null>;
  compact?: boolean;
  /** Show the built-in filter tabs. Off when the page filters the list itself. */
  tabs?: boolean;
  /** Add an off-plan column. */
  offplan?: boolean;
}) {
  const nav = useNavigate();
  const [f, setF] = useState<Filter>('all');
  const list = agents.filter((a) =>
    !tabs || f === 'all' ? true : f === 'live' ? a.mode === 'live' || a.mode === 'snapshot' : a.mode === f,
  );
  const counts = {
    all: agents.length,
    live: agents.filter((a) => a.mode === 'live' || a.mode === 'snapshot').length,
    unscored: agents.filter((a) => a.mode === 'unscored').length,
    demo: agents.filter((a) => a.mode === 'demo').length,
  };
  return (
    <div className="mon">
      {tabs && (
      <div className="mon-bar">
        <div className="tabs" role="tablist" aria-label="Filter agents">
          {(
            [
              ['all', 'All'],
              ['live', 'Live'],
              ['unscored', 'Unscored'],
              ['demo', 'Demo'],
            ] as const
          ).map(([k, l]) => (
            <button key={k} role="tab" aria-selected={f === k} className={f === k ? 'on' : ''} onClick={() => setF(k)}>
              {l}
              <span>{counts[k]}</span>
            </button>
          ))}
        </div>
        {!compact && (
          <Link to="/method" className="mon-how">
            How scoring works
          </Link>
        )}
      </div>
      )}
      <div className="mon-card">
        <table className="mon-t">
          <thead>
            <tr>
              <th>Agent</th>
              <th>Stated goal</th>
              <th className="r">Earned</th>
              <th className="r">On the goal</th>
              {offplan && <th className="r">Off-plan</th>}
              <th className="r">Held</th>
              <th>Drift Score</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {list.map((a) => {
              const r = scores[a.slug];
              const t = r.totals;
              const un = a.mode === 'unscored';
              const m = a.mint ? markets?.[a.mint] : undefined;
              return (
                <tr key={a.slug} onClick={() => nav(`/agent/${a.slug}`)} className={a.mode === 'demo' ? 'is-demo' : ''}>
                  <td>
                    <Link to={`/agent/${a.slug}`} className="mon-agent" onClick={(e) => e.stopPropagation()}>
                      <Avatar agent={a} image={m?.imageUrl} />
                      <span>
                        <b>{a.ticker}</b>
                        <small>
                          {a.mode === 'demo' ? 'Demo agent' : a.kind === 'cluster' ? 'Narrative cluster' : a.kind === 'issuer' ? 'Issuer token' : a.operator}
                          {a.mode === 'live' && <em className="live-dot" title="Live" />}
                        </small>
                      </span>
                    </Link>
                  </td>
                  <td className="mon-goal">{a.declaration.goalShort}</td>
                  <td className="r num">{un ? <span className="muted">—</span> : fmtUsd(t.inflowUsd, { compact: true })}</td>
                  <td className="r num">{un ? <span className="muted">—</span> : fmtUsd(t.goalUsd, { compact: true })}</td>
                  {offplan && (
                    <td className="r num" style={{ color: !un && t.offplanUsd > 0 ? 'var(--red)' : undefined }}>
                      {un ? <span className="muted">—</span> : fmtUsd(t.offplanUsd, { compact: true })}
                    </td>
                  )}
                  <td className="r num">{un ? <span className="muted">—</span> : fmtUsd(t.heldUsd, { compact: true })}</td>
                  <td>
                    <span className="mon-score">
                      <b style={{ color: un ? 'var(--ink-3)' : r.band.color }}>{un ? '—' : fmtScore(r.score)}</b>
                      {!un && <Spark agent={a} color={r.band.color} />}
                    </span>
                  </td>
                  <td>
                    <StatusPill result={r} agent={a} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <div className="mon-cards">
          {list.map((a) => {
            const r = scores[a.slug];
            const t = r.totals;
            const un = a.mode === 'unscored';
            const m = a.mint ? markets?.[a.mint] : undefined;
            return (
              <Link key={a.slug} to={`/agent/${a.slug}`} className={`mon-c ${a.mode === 'demo' ? 'is-demo' : ''}`}>
                <div className="mon-c-top">
                  <span className="mon-agent">
                    <Avatar agent={a} image={m?.imageUrl} />
                    <span>
                      <b>{a.ticker}</b>
                      <small>{a.declaration.goalShort}</small>
                    </span>
                  </span>
                  <StatusPill result={r} agent={a} />
                </div>
                {!un && (
                  <div className="mon-c-nums">
                    <span>
                      <i>Earned</i>
                      {fmtUsd(t.inflowUsd, { compact: true })}
                    </span>
                    <span>
                      <i>On goal</i>
                      {fmtUsd(t.goalUsd, { compact: true })}
                    </span>
                    <span>
                      <i>Drift</i>
                      <b style={{ color: r.band.color }}>{fmtScore(r.score)}</b>
                    </span>
                  </div>
                )}
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
