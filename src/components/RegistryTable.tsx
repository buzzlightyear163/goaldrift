import { Link, useNavigate } from 'react-router-dom';
import type { AgentModel, DriftResult } from '../lib/types';
import { ModeChip, ScoreBlock } from './ui';
import { fmtUsd, fmtPct } from '../lib/format';
import { confidence } from '../lib/drift';

export function RegistryTable({ agents, scores }: { agents: AgentModel[]; scores: Record<string, DriftResult> }) {
  const nav = useNavigate();
  return (
    <div className="reg">
      <table className="table reg-table">
        <thead>
          <tr>
            <th>Agent</th>
            <th>Declared goal</th>
            <th>Drift</th>
            <th className="r">Earned</th>
            <th className="r">On the goal</th>
            <th className="r">Off-plan</th>
            <th className="r">Held</th>
            <th>Data</th>
          </tr>
        </thead>
        <tbody>
          {agents.map((a) => {
            const r = scores[a.slug];
            const t = r.totals;
            const un = a.mode === 'unscored';
            return (
              <tr key={a.slug} className={`reg-row ${a.mode}`} onClick={() => nav(`/agent/${a.slug}`)}>
                <td>
                  <Link to={`/agent/${a.slug}`} className="reg-name" onClick={(e) => e.stopPropagation()}>
                    <span className="reg-tk">{a.ticker}</span>
                    <span className="dim small">{a.kind === 'cluster' ? 'Narrative cluster' : a.kind === 'issuer' ? 'Issuer token' : a.operator}</span>
                  </Link>
                </td>
                <td className="reg-goal">
                  <span>{a.declaration.goalShort}</span>
                  {a.declaration.categories.length > 1 && (
                    <span className="mono dim small">{a.declaration.categories.map((c) => `${c.label.split(' ')[0].toLowerCase()} ${c.share}`).join(' · ')}</span>
                  )}
                </td>
                <td>
                  <div className="reg-score">
                    <ScoreBlock score={r.score} band={r.band} size="sm" />
                    <span className="small" style={{ color: r.band.color }}>
                      {r.band.label}
                    </span>
                  </div>
                </td>
                <td className="r num">{un ? <span className="dim">—</span> : fmtUsd(t.inflowUsd, { compact: true })}</td>
                <td className="r num">
                  {un ? (
                    <span className="dim">—</span>
                  ) : (
                    <>
                      {fmtUsd(t.goalUsd, { compact: true })}
                      <span className="dim small reg-sub">{fmtPct(t.inflowUsd ? t.goalUsd / t.inflowUsd : 0, 0)}</span>
                    </>
                  )}
                </td>
                <td className="r num" style={{ color: t.offplanUsd > 0 ? 'var(--red)' : undefined }}>
                  {un ? <span className="dim">—</span> : fmtUsd(t.offplanUsd, { compact: true })}
                </td>
                <td className="r num">{un ? <span className="dim">—</span> : fmtUsd(t.heldUsd, { compact: true })}</td>
                <td>
                  <div className="reg-data">
                    <ModeChip mode={a.mode} />
                    {(a.mode === 'live' || a.mode === 'snapshot') && <span className="dim small">{confidence(a).level} confidence</span>}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <div className="reg-cards">
        {agents.map((a) => {
          const r = scores[a.slug];
          const t = r.totals;
          const un = a.mode === 'unscored';
          return (
            <Link to={`/agent/${a.slug}`} key={a.slug} className={`reg-card panel ${a.mode === 'demo' ? 'hatch' : ''}`}>
              <div className="reg-card-top">
                <div>
                  <div className="reg-tk">{a.ticker}</div>
                  <div className="dim small">{a.declaration.goalShort}</div>
                </div>
                <ScoreBlock score={r.score} band={r.band} size="md" />
              </div>
              <div className="reg-card-mid">
                <span style={{ color: r.band.color }} className="small">
                  {r.band.label}
                </span>
                <ModeChip mode={a.mode} />
              </div>
              {!un && (
                <div className="reg-card-nums mono small">
                  <span>
                    <i>Earned</i> {fmtUsd(t.inflowUsd, { compact: true })}
                  </span>
                  <span>
                    <i>On goal</i> {fmtUsd(t.goalUsd, { compact: true })}
                  </span>
                  <span style={{ color: t.offplanUsd > 0 ? 'var(--red)' : undefined }}>
                    <i>Off-plan</i> {fmtUsd(t.offplanUsd, { compact: true })}
                  </span>
                </div>
              )}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
