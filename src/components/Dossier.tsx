import { useMemo, useState } from 'react';
import type { AgentModel, DriftResult, Entry } from '../lib/types';
import { fmtNum, fmtPct, fmtScore, fmtTime, fmtUsd, short, solscanTx, fmtDay } from '../lib/format';
import { NEUTRAL, OFFPLAN } from '../lib/palette';
import { Ext } from './ui';
import type { Market } from '../lib/api';

/* ───────── declared vs actual split ───────── */
export function SplitBars({ agent, result }: { agent: AgentModel; result: DriftResult }) {
  const cats = agent.declaration.categories;
  const goal = result.totals.goalUsd;
  const spend = goal + result.totals.offplanUsd;
  if (!cats.length) return null;
  return (
    <div className="split">
      <div className="split-row">
        <div className="label">Declared</div>
        <div className="split-bar">
          {cats.map((c) => (
            <div key={c.id} className="split-seg declared" style={{ flexGrow: c.share ?? 0, borderColor: 'var(--magenta)' }}>
              <span>
                {c.label} <b>{c.share}%</b>
              </span>
            </div>
          ))}
        </div>
      </div>
      <div className="split-row">
        <div className="label">Actual</div>
        <div className="split-bar">
          {spend > 0 ? (
            <>
              {cats.map((c) => {
                const v = result.totals.byCategory[c.id] ?? 0;
                if (v <= 0) return null;
                return (
                  <div key={c.id} className="split-seg" style={{ flexGrow: v, background: c.color }} title={`${c.label}: ${fmtUsd(v)}`}>
                    <span>
                      {c.label} <b>{fmtPct(v / spend, 0)}</b>
                    </span>
                  </div>
                );
              })}
              {result.totals.offplanUsd > 0 && (
                <div className="split-seg" style={{ flexGrow: result.totals.offplanUsd, background: OFFPLAN }}>
                  <span>
                    Off-plan <b>{fmtPct(result.totals.offplanUsd / spend, 0)}</b>
                  </span>
                </div>
              )}
            </>
          ) : (
            <div className="split-empty dim">Nothing spent yet</div>
          )}
        </div>
      </div>
      <p className="dim small split-note">
        Actual is all spending so far, including off-plan. {result.totals.deployedShare < 0.25 && cats.length > 1 ? `Only ${fmtPct(result.totals.deployedShare, 0)} of inflow has been deployed on the goal, so the split is shown but not scored yet.` : ''}
      </p>
    </div>
  );
}

/* ───────── where the money went ───────── */
export function FlowBar({ agent, result }: { agent: AgentModel; result: DriftResult }) {
  const t = result.totals;
  const segs = [
    ...agent.declaration.categories.map((c) => ({ id: c.id, label: c.label, v: t.byCategory[c.id] ?? 0, color: c.color, kind: 'Goal' })),
    { id: 'off', label: 'Off-plan', v: t.offplanUsd, color: OFFPLAN, kind: 'Drift' },
    { id: 'held', label: 'Still in the wallet', v: t.heldUsd, color: 'transparent', kind: 'Held' },
  ].filter((s) => s.v > 0);
  const accounted = segs.reduce((s, x) => s + x.v, 0);
  const rest = t.inflowUsd - accounted;
  if (rest > t.inflowUsd * 0.005) segs.push({ id: 'val', label: 'Valuation & fees', v: rest, color: NEUTRAL, kind: 'Other' });
  const total = Math.max(t.inflowUsd, accounted);
  return (
    <div className="flow">
      <div className="flow-head">
        <div>
          <div className="label">Earned to date</div>
          <div className="flow-total num">{fmtUsd(t.inflowUsd)}</div>
          <div className="dim small">
            {agent.inflowSol ? `${fmtNum(agent.inflowSol, 2)} SOL` : ''}
            {agent.mode !== 'demo' && agent.rate ? ` at $${fmtNum(agent.rate, 2)} per SOL` : ''}
          </div>
        </div>
      </div>
      <div className="flow-bar" role="img" aria-label="Split of everything earned">
        {segs.map((s) => (
          <div
            key={s.id}
            className={`flow-seg ${s.id === 'held' ? 'held' : ''}`}
            style={{ flexGrow: s.v / total, background: s.color }}
            title={`${s.label}: ${fmtUsd(s.v)}`}
          />
        ))}
      </div>
      <div className="flow-legend">
        {segs.map((s) => (
          <div key={s.id} className="flow-li">
            <span className={`flow-sw ${s.id === 'held' ? 'held' : ''}`} style={{ background: s.color }} />
            <div>
              <div className="small">
                {s.label} <span className="dim mono">· {s.kind}</span>
              </div>
              <div className="mono num">
                {fmtUsd(s.v)} <span className="dim">{fmtPct(s.v / total, 1)}</span>
              </div>
            </div>
          </div>
        ))}
      </div>
      {segs.some((s) => s.id === 'val') && (
        <p className="dim small">
          Valuation &amp; fees: SOL is valued at today’s rate while USDC carries the rate it was swapped at, plus network and swap costs. It is not counted against the agent.
        </p>
      )}
      {agent.earmarks && (
        <div className="flow-ear">
          <span className="label">The agent’s own earmarks</span>
          {agent.earmarks.map((e) => (
            <span key={e.label} className="mono small">
              {e.label}: <b>{fmtUsd(e.usd)}</b>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

/* ───────── signals ───────── */
export function Signals({ result }: { result: DriftResult }) {
  const scored = result.signals.filter((s) => s.value != null);
  const wsum = scored.reduce((s, x) => s + x.weight, 0);
  return (
    <div className="sig">
      <div className="sig-grid">
        {result.signals.map((s) => {
          const v = s.value;
          const color = v == null ? 'var(--ink-4)' : v <= 15 ? 'var(--green)' : v <= 35 ? 'var(--amber)' : v <= 60 ? 'var(--orange)' : 'var(--red)';
          return (
            <div key={s.id} className={`sig-card panel ${v == null ? 'out' : ''}`}>
              <div className="sig-top">
                <div>
                  <div className="h3">{s.name}</div>
                  <div className="label">weight {s.weight}</div>
                </div>
                <div className="sig-v num" style={{ color }}>
                  {v == null ? 'sits out' : fmtNum(v, 1)}
                </div>
              </div>
              <div className="sig-meter">
                <div style={{ width: `${v ?? 0}%`, background: color }} />
              </div>
              <p className="small muted">{s.reason}</p>
              <dl className="sig-in mono small">
                {s.inputs.map((i) => (
                  <div key={i.label}>
                    <dt>{i.label}</dt>
                    <dd className="num">{i.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          );
        })}
      </div>
      <div className="sig-sum mono">
        <span className="dim">DRIFT =</span> (
        {scored.map((s, i) => (
          <span key={s.id}>
            {i > 0 && ' + '}
            <span className="magenta">{s.weight}</span>×{fmtNum(s.value!, 1)}
          </span>
        ))}
        ) ÷ {fmtNum(wsum, 2)} = <b style={{ color: result.band.color }}>{result.score == null ? '—' : fmtNum(result.score, 1)}</b>
        <span className="dim"> → {fmtScore(result.score)} · {result.band.label}</span>
      </div>
    </div>
  );
}

/* ───────── ledger ───────── */
const CLS: Record<Entry['cls'], { label: string; color: string }> = {
  reward: { label: 'Reward', color: 'var(--ink-2)' },
  inflow: { label: 'Inflow', color: 'var(--ink-2)' },
  goal: { label: 'Goal', color: 'var(--green)' },
  neutral: { label: 'Neutral', color: 'var(--ink-3)' },
  offplan: { label: 'Off-plan', color: 'var(--red)' },
};

export function Ledger({ agent }: { agent: AgentModel }) {
  const [f, setF] = useState<'all' | 'spend' | 'goal' | 'offplan' | 'neutral' | 'in'>('spend');
  const [all, setAll] = useState(false);
  const rows = useMemo(() => {
    const list = [...agent.entries].sort((a, b) => b.at.localeCompare(a.at));
    return list.filter((e) =>
      f === 'all'
        ? true
        : f === 'spend'
          ? e.dir === 'out'
          : f === 'in'
            ? e.dir === 'in'
            : e.cls === f,
    );
  }, [agent.entries, f]);
  const shown = all ? rows : rows.slice(0, 20);
  const counts = {
    all: agent.entries.length,
    spend: agent.entries.filter((e) => e.dir === 'out').length,
    goal: agent.entries.filter((e) => e.cls === 'goal').length,
    offplan: agent.entries.filter((e) => e.cls === 'offplan').length,
    neutral: agent.entries.filter((e) => e.cls === 'neutral').length,
    in: agent.entries.filter((e) => e.dir === 'in').length,
  };
  const cat = (id?: string) => agent.declaration.categories.find((c) => c.id === id)?.label;
  return (
    <div className="ledger">
      <div className="ledger-f" role="tablist" aria-label="Filter ledger">
        {(
          [
            ['spend', 'Outflows'],
            ['goal', 'Goal'],
            ['offplan', 'Off-plan'],
            ['neutral', 'Neutral'],
            ['in', 'Inflows'],
            ['all', 'All'],
          ] as const
        ).map(([k, l]) => (
          <button key={k} role="tab" aria-selected={f === k} className={`ledger-fb ${f === k ? 'on' : ''}`} onClick={() => setF(k)}>
            {l} <span className="dim">{counts[k]}</span>
          </button>
        ))}
      </div>
      <div className="ledger-scroll">
        <table className="table ledger-t">
          <thead>
            <tr>
              <th>Time</th>
              <th>Movement</th>
              <th>Class</th>
              <th className="r">Amount</th>
              <th className="r">USD</th>
              <th>Checked</th>
              <th>Tx</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((e) => (
              <tr key={e.id} className={`lg-${e.cls}`}>
                <td className="mono small dim nowrap">{fmtTime(e.at)}</td>
                <td>
                  <div className="lg-l">{e.label}</div>
                  {(e.destNote || e.evidenceNote) && (
                    <div className="dim small">
                      {e.cls === 'goal' && cat(e.category) ? `${cat(e.category)} · ` : ''}
                      {e.evidenceNote ?? e.destNote}
                    </div>
                  )}
                </td>
                <td>
                  <span className="chip" style={{ color: CLS[e.cls].color, borderColor: 'currentColor' }}>
                    {CLS[e.cls].label}
                  </span>
                </td>
                <td className="r mono num nowrap">
                  {e.dir === 'in' ? '+' : '−'}
                  {fmtNum(e.amount, e.unit === 'USDC' ? 2 : 3)} {e.unit}
                </td>
                <td className="r mono num nowrap">{fmtUsd(e.usd)}</td>
                <td className="mono small nowrap">
                  <Check e={e} />
                </td>
                <td className="mono small nowrap">
                  {e.tx ? (
                    <Ext href={solscanTx(e.tx)}>{short(e.tx, 4)}</Ext>
                  ) : (
                    <span className="dim">{agent.mode === 'demo' ? 'demo' : '—'}</span>
                  )}
                </td>
              </tr>
            ))}
            {!shown.length && (
              <tr>
                <td colSpan={7} className="dim">
                  Nothing in this view.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <div className="ledger-foot">
        {rows.length > 20 && (
          <button className="btn btn-sm" onClick={() => setAll((v) => !v)}>
            {all ? 'Show fewer' : `Show all ${rows.length}`}
          </button>
        )}
        {agent.ledgerTruncated && (
          <span className="dim small">
            {agent.mode === 'snapshot'
              ? 'Snapshot holds the 30 most recent ledger rows. Totals for rewards and balances come from the agent’s wallet summary.'
              : 'The agent’s feed lists its 200 most recent rows; totals come from its wallet summary.'}
          </span>
        )}
      </div>
    </div>
  );
}

function Check({ e }: { e: Entry }) {
  if (e.dest === 'mismatch') return <span className="red">✕ {e.cls === 'offplan' ? 'undeclared' : 'wrong payee'}</span>;
  if (e.dest === 'match') return <span className="green">✓ destination</span>;
  if (e.dest === 'intermediary')
    return (
      <span className="amber" title={e.to}>
        → {e.to ? `${e.to.slice(0, 4)}…${e.to.slice(-4)}` : 'other wallet'} · unlisted
      </span>
    );
  if (e.sig === 'found') return <span className="green">✓ on chain</span>;
  if (e.sig === 'missing') return <span className="red">✕ not found</span>;
  return <span className="dim">not checked</span>;
}

/* ───────── evidence: card top-ups vs itemised orders ───────── */
export function Evidence({ agent }: { agent: AgentModel }) {
  const topups = agent.entries.filter((e) => e.cls === 'goal' && e.unit === 'USDC' && e.tx);
  if (!topups.length) return null;
  return (
    <div className="ev">
      {topups.map((t) => {
        const orders = agent.orders.filter((o) => o.tx === t.tx);
        const sum = orders.reduce((s, o) => s + o.usd, 0);
        const rest = t.usd - sum;
        return (
          <div key={t.id} className="ev-card panel">
            <div className="ev-top">
              <div>
                <div className="label">{fmtTime(t.at)}</div>
                <div className="h3">{t.label}</div>
                <div className="mono small dim">
                  {t.tx && <Ext href={solscanTx(t.tx)}>{short(t.tx, 6)}</Ext>} · {t.dest === 'match' ? <span className="green">destination checked on chain</span> : 'destination as reported'}
                </div>
              </div>
              <div className="ev-amt mono num">{fmtUsd(t.usd, { cents: false })}</div>
            </div>
            <table className="table ev-t">
              <tbody>
                {orders.map((o, i) => (
                  <tr key={i}>
                    <td>{o.part}</td>
                    <td className="dim mono small">{o.host}</td>
                    <td className="r mono num">{fmtUsd(o.usd, { cents: true })}</td>
                  </tr>
                ))}
                <tr className="ev-sum">
                  <td>Itemised</td>
                  <td />
                  <td className="r mono num">{fmtUsd(sum, { cents: true })}</td>
                </tr>
                <tr className="ev-rest">
                  <td>Not itemised</td>
                  <td className="dim small">card margin, delivery or credit left on the card</td>
                  <td className="r mono num" style={{ color: rest > 0.01 ? 'var(--amber)' : undefined }}>
                    {fmtUsd(Math.max(0, rest), { cents: true })}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        );
      })}
    </div>
  );
}

export function PlanList({ agent }: { agent: AgentModel }) {
  if (!agent.plan.length) return null;
  const total = agent.plan.reduce((s, p) => s + (p.usd ?? 0), 0);
  return (
    <div className="plan">
      <div className="label">Still to buy · {fmtUsd(total)}</div>
      <ul>
        {agent.plan.map((p) => (
          <li key={p.part}>
            <span>{p.part}</span>
            <span className={`chip ${p.status === 'next' || p.status === 'saving' ? 'snapshot' : ''}`}>{p.status}</span>
            <span className="mono num">{p.usd == null ? 'unpriced' : fmtUsd(p.usd, { cents: true })}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ───────── daily rewards ───────── */
export function Daily({ agent }: { agent: AgentModel }) {
  const d = agent.daily ?? [];
  if (!d.length) return null;
  const max = Math.max(...d.map((x) => x.sol), 1);
  return (
    <div className="daily">
      <div className="label">Creator rewards, last 7 days (SOL)</div>
      <div className="daily-bars">
        {d.map((x) => (
          <div key={x.day} className="daily-b" title={`${x.day}: ${fmtNum(x.sol, 2)} SOL`}>
            <span className="mono small num">{x.sol > 0 ? fmtNum(x.sol, 0) : ''}</span>
            <div style={{ height: `${Math.max(2, (x.sol / max) * 100)}%` }} />
            <span className="mono small dim">{x.day.slice(8)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ───────── market ───────── */
export function MarketPanel({ m, mint, error }: { m: Market | null | undefined; mint?: string; error?: string }) {
  return (
    <div className="mkt">
      <div className="mkt-head">
        <div className="label">Market · DexScreener</div>
        {m && <span className="chip live"><span className="dot" />live</span>}
      </div>
      {m ? (
        <dl className="mkt-dl">
          <div>
            <dt>Price</dt>
            <dd className="mono num">${m.priceUsd != null ? (m.priceUsd < 0.01 ? m.priceUsd.toPrecision(3) : fmtNum(m.priceUsd, 4)) : '—'}</dd>
          </div>
          <div>
            <dt>Market cap</dt>
            <dd className="mono num">{fmtUsd(m.marketCap, { compact: true })}</dd>
          </div>
          <div>
            <dt>Liquidity</dt>
            <dd className="mono num">{fmtUsd(m.liquidityUsd, { compact: true })}</dd>
          </div>
          <div>
            <dt>Volume 24h</dt>
            <dd className="mono num">{fmtUsd(m.volume24, { compact: true })}</dd>
          </div>
          <div>
            <dt>24h</dt>
            <dd className="mono num" style={{ color: (m.change24 ?? 0) >= 0 ? 'var(--green)' : 'var(--red)' }}>
              {m.change24 == null ? '—' : `${m.change24 > 0 ? '+' : ''}${fmtNum(m.change24, 1)}%`}
            </dd>
          </div>
          <div>
            <dt>Pairs</dt>
            <dd className="mono num">{m.pairs}</dd>
          </div>
        </dl>
      ) : (
        <p className="dim small">{error ? 'Market data not reachable from this preview.' : m === null ? 'No trading pair found.' : 'Loading…'}</p>
      )}
      {mint && (
        <div className="mkt-links small">
          <Ext href={`https://dexscreener.com/solana/${mint}`}>DexScreener</Ext>
          <Ext href={`https://solscan.io/token/${mint}`}>Solscan</Ext>
          {m?.pairCreatedAt && isFinite(m.pairCreatedAt) ? <span className="dim">first pair {fmtDay(new Date(m.pairCreatedAt).toISOString())}</span> : null}
        </div>
      )}
      <p className="dim small mkt-note">Shown for context only. Price never enters the Drift Score.</p>
    </div>
  );
}
