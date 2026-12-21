import { Link, useParams } from 'react-router-dom';
import { useAgents } from '../lib/agents';
import { confidence, daysBetween, planBudget, planSpent } from '../lib/drift';
import type { AgentModel, DriftResult } from '../lib/types';
import { RouteDisplay } from '../components/RouteDisplay';
import { CopyButton, Dial, Ext, ModeChip } from '../components/ui';
import { Daily, Evidence, FlowBar, Ledger, MarketPanel, PlanList, Signals, SplitBars } from '../components/Dossier';
import { useCluster, useMarkets } from '../lib/api';
import { ago, fmtNum, fmtPct, fmtScore, fmtTime, fmtUsd, short, solscanAccount, solscanTx, fmtDay } from '../lib/format';
import NotFound from './NotFound';

export default function Agent() {
  const { slug = '' } = useParams();
  const { agents, scores, instar } = useAgents();
  const agent = agents.find((a) => a.slug === slug);
  if (!agent) return <NotFound />;
  const result = scores[agent.slug];
  if (agent.mode === 'unscored') return <Unscored agent={agent} instar={instar} />;
  return <Scored agent={agent} result={result} />;
}

function Head({ agent, result }: { agent: AgentModel; result: DriftResult }) {
  const conf = confidence(agent);
  const deg = Math.min(90, (result.score ?? 0) * 0.9);
  return (
    <section className="ag-head">
      <div className="wrap">
        <nav className="crumbs label" aria-label="Breadcrumb">
          <Link to="/registry">Registry</Link> <span>/</span> <span className="on">{agent.ticker}</span>
        </nav>
        {agent.mode === 'demo' && (
          <div className="demo-banner hatch">
            <span className="chip demo">Demo data</span>
            <span>
              <b>{agent.name} is a fictional agent.</b> It has no token and no wallet. Its ledger was written to show how the score reacts to {agent.slug === 'orchard' ? 'small leaks and missing receipts' : agent.slug === 'relay' ? 'payments to undeclared wallets' : 'diversion and idle money'}.
            </span>
          </div>
        )}
        <div className="ag-head-grid">
          <div>
            <div className="ag-meta">
              <ModeChip mode={agent.mode} />
              <span className="label">{agent.operator === 'Fictional' ? 'Fictional operator' : `Operated by ${agent.operator}`}</span>
              <span className="label">Launched {fmtDay(agent.launchedAt)} · day {Math.max(1, Math.ceil(daysBetween(agent.launchedAt, agent.asOf)))}</span>
            </div>
            <h1 className="display ag-title">{agent.ticker}</h1>
            <p className="ag-goal">{agent.declaration.goal}</p>
            {(agent.mint || agent.wallet) && (
              <dl className="ag-addr">
                {agent.mint && (
                  <div>
                    <dt className="label">Token</dt>
                    <dd>
                      <CopyButton value={agent.mint} />
                      <Ext href={`https://solscan.io/token/${agent.mint}`} className="link small">
                        Solscan
                      </Ext>
                    </dd>
                  </div>
                )}
                {agent.wallet && (
                  <div>
                    <dt className="label">Agent wallet</dt>
                    <dd>
                      <CopyButton value={agent.wallet} />
                      <Ext href={solscanAccount(agent.wallet)} className="link small">
                        Solscan
                      </Ext>
                    </dd>
                  </div>
                )}
              </dl>
            )}
            {agent.links.length > 0 && (
              <div className="ag-links">
                {agent.links.map((l) => (
                  <Ext key={l.url} href={l.url}>
                    {l.label}
                  </Ext>
                ))}
              </div>
            )}
          </div>
          <div className="ag-score panel bezel">
            <div className="label">Drift Score</div>
            <div className="ag-score-main">
              <Dial score={result.score} band={result.band} size={96} />
              <div>
                <div className="ag-score-n num" style={{ color: result.band.color }}>
                  {fmtScore(result.score)}
                </div>
                <div className="ag-score-b" style={{ color: result.band.color }}>
                  {result.band.label}
                </div>
              </div>
            </div>
            <div className="mono small dim">{deg.toFixed(1)}° off the declared course</div>
            <hr className="rule" />
            <div className="ag-conf">
              <span className="label">Confidence</span>
              <b>{conf.level}</b>
              <p className="small dim">{conf.reason}</p>
            </div>
            <div className="mono small dim">
              {agent.mode === 'live' ? `Updated ${ago(agent.asOf)}` : agent.mode === 'snapshot' ? `Snapshot ${fmtTime(agent.asOf)}` : `As of ${fmtTime(agent.asOf)}`}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function Scored({ agent, result }: { agent: AgentModel; result: DriftResult }) {
  const markets = useMarkets(agent.mint && agent.mode !== 'demo' ? [agent.mint] : []);
  const m = agent.mint ? markets?.tokens?.[agent.mint] : undefined;
  const budget = planBudget(agent);
  const spentPlan = planSpent(agent.entries, agent);
  const hops = Object.values(
    agent.entries
      .filter((e) => e.dest === 'intermediary' && e.to)
      .reduce<Record<string, { to: string; n: number; sol: number; usd: number; label: string }>>((acc, e) => {
        const k = e.to as string;
        acc[k] = acc[k] ?? { to: k, n: 0, sol: 0, usd: 0, label: e.label };
        acc[k].n++;
        acc[k].sol += e.amount;
        acc[k].usd += e.usd;
        return acc;
      }, {}),
  );
  return (
    <>
      <Head agent={agent} result={result} />

      {hops.length > 0 && (
        <section className="finding-sec">
          <div className="wrap">
            {hops.map((h) => (
              <div key={h.to} className="finding panel">
                <div className="finding-k">
                  <span className="chip snapshot">Finding</span>
                  <span className="label">Read from Solana mainnet</span>
                </div>
                <div className="finding-b">
                  <h2 className="h3">The “{h.label}” payments go to a wallet that is not on the payee list.</h2>
                  <p className="muted">
                    {agent.name} labels {h.n} checked payment{h.n > 1 ? 's' : ''} as its {h.label} ({fmtNum(h.sol, 2)} SOL, {fmtUsd(h.usd)}). On chain, each is a plain SOL transfer to{' '}
                    <Ext href={solscanAccount(h.to)}>{short(h.to, 6)}</Ext>. No LAMPORT is bought in those transactions; any buying happens from that wallet, which GOALDRIFT does not follow yet. Until each transfer is matched to a buy, these payments count against Evidence. They are not counted as diversion, because the agent names their purpose.
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="section ag-sec">
        <div className="wrap ag-two">
          <div>
            <div className="wpt">Declaration</div>
            <blockquote className="ag-quote">
              <p>“{agent.declaration.quote}”</p>
              <footer className="small">
                {agent.declaration.quoteSource.url.startsWith('/') ? (
                  <Link to={agent.declaration.quoteSource.url} className="link">
                    {agent.declaration.quoteSource.label}
                  </Link>
                ) : (
                  <Ext href={agent.declaration.quoteSource.url}>{agent.declaration.quoteSource.label}</Ext>
                )}
              </footer>
            </blockquote>
            <SplitBars agent={agent} result={result} />
          </div>
          <div>
            <div className="label" style={{ marginBottom: 14 }}>
              Declared payees and targets
            </div>
            <ul className="payees">
              {agent.declaration.payees.map((p) => (
                <li key={p.name}>
                  <span className="payee-d" style={{ background: agent.declaration.categories.find((c) => c.id === p.category)?.color }} />
                  <div>
                    <div>{p.name}</div>
                    {p.note && <div className="dim small">{p.note}</div>}
                  </div>
                  {p.address ? <CopyButton value={p.address} /> : <span className="dim small mono">no address</span>}
                </li>
              ))}
            </ul>
            {hops.length > 0 && (
              <div className="seen">
                <div className="label">Seen on chain, not declared</div>
                {hops.map((h) => (
                  <div key={h.to} className="seen-row">
                    <CopyButton value={h.to} />
                    <span className="small muted">receives the {h.label} SOL</span>
                  </div>
                ))}
              </div>
            )}
            {agent.declaration.sources.length > 0 && (
              <div className="srcs">
                <div className="label">Where this was declared</div>
                {agent.declaration.sources.map((s) => (
                  <Ext key={s.url} href={s.url}>
                    {s.label}
                  </Ext>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="section ag-sec">
        <div className="wrap ag-route">
          <div className="panel bezel inst">
            <RouteDisplay agent={agent} result={result} />
          </div>
          <aside className="ag-side">
            {budget > 0 && (
              <div className="prog">
                <div className="label">Priced plan paid for</div>
                <div className="prog-n num">{fmtPct(spentPlan / budget, 0)}</div>
                <div className="prog-bar">
                  <div style={{ width: `${Math.min(100, (spentPlan / budget) * 100)}%` }} />
                </div>
                <div className="mono small dim">
                  {fmtUsd(spentPlan)} of {fmtUsd(budget)} · {agent.declaration.budgetLabel}
                </div>
              </div>
            )}
            <Daily agent={agent} />
            {agent.mode !== 'demo' && <MarketPanel m={m} mint={agent.mint} error={markets?.error} />}
            {agent.mode === 'demo' && agent.notes && (
              <div className="note-box hatch">
                <div className="label">Why this demo exists</div>
                {agent.notes.map((n) => (
                  <p key={n} className="small muted">
                    {n}
                  </p>
                ))}
              </div>
            )}
          </aside>
        </div>
      </section>

      <section className="section ag-sec">
        <div className="wrap">
          <div className="section-head">
            <div>
              <div className="wpt">Where the money went</div>
              <h2 className="h2">Everything earned, accounted for.</h2>
            </div>
            <p className="lede">Swaps inside the wallet are not spending. They are listed in the ledger as neutral and left out of this bar.</p>
          </div>
          <FlowBar agent={agent} result={result} />
        </div>
      </section>

      <section className="section ag-sec">
        <div className="wrap">
          <div className="section-head">
            <div>
              <div className="wpt">Score breakdown</div>
              <h2 className="h2">Four signals, shown working.</h2>
            </div>
            <p className="lede">
              Each signal runs from 0 (on the declaration) to 100. Signals without enough data sit out, and the weights of the rest are rescaled. <Link to="/method" className="link">Method</Link>.
            </p>
          </div>
          <Signals result={result} />
        </div>
      </section>

      {agent.orders.length > 0 && (
        <section className="section ag-sec">
          <div className="wrap">
            <div className="section-head">
              <div>
                <div className="wpt">Evidence</div>
                <h2 className="h2">Each card top-up, item by item.</h2>
              </div>
              <p className="lede">
                Money paid to a card leaves the chain, so it only counts as evidenced where the agent published what it bought with it. Here every top-up is matched against the itemised orders that name its transaction.
              </p>
            </div>
            <div className="ev-wrap">
              <Evidence agent={agent} />
              <PlanList agent={agent} />
            </div>
          </div>
        </section>
      )}

      <section className="section ag-sec">
        <div className="wrap">
          <div className="section-head">
            <div>
              <div className="wpt">Ledger</div>
              <h2 className="h2">Every movement, classified.</h2>
            </div>
            <p className="lede">
              {agent.mode === 'demo'
                ? 'Fictional movements. Real agents link every row to its transaction on Solscan.'
                : 'Labels come from the agent’s feed. Classes, signature checks and destination checks are GOALDRIFT’s.'}
            </p>
          </div>
          <Ledger agent={agent} />
        </div>
      </section>

      {agent.mode !== 'demo' && <Reconcile agent={agent} />}
    </>
  );
}

function Reconcile({ agent }: { agent: AgentModel }) {
  const c = agent.chain;
  return (
    <section className="section ag-sec">
      <div className="wrap">
        <div className="section-head">
          <div>
            <div className="wpt">Reconciliation</div>
            <h2 className="h2">The feed, checked against the chain.</h2>
          </div>
          <p className="lede">
            An agent’s own feed is a claim. GOALDRIFT reads the wallet on Solana mainnet, looks up every signature the feed lists, and opens the payments to see where they landed.
          </p>
        </div>
        {c ? (
          <div className="rec">
            <div className="rec-grid">
              <RecRow label="SOL balance" feed={`${fmtNum(agent.held.sol, 4)} SOL`} chain={c.balanceSol == null ? '—' : `${fmtNum(c.balanceSol, 4)} SOL`} ok={c.balanceSol != null && Math.abs(c.balanceSol - agent.held.sol) <= Math.max(0.05, agent.held.sol * 0.01)} />
              <RecRow label="USDC balance" feed={`${fmtNum(agent.held.usdc, 2)} USDC`} chain={c.usdc == null ? '—' : `${fmtNum(c.usdc, 2)} USDC`} ok={c.usdc != null && Math.abs(c.usdc - agent.held.usdc) <= Math.max(1, agent.held.usdc * 0.01)} />
              <RecRow label="Signatures" feed={`${c.signatures.checked} listed`} chain={`${c.signatures.found} found · ${c.signatures.finalized} finalized`} ok={c.signatures.found === c.signatures.checked} />
            </div>
            <div className="rec-out">
              <div className="label">Payments opened on chain</div>
              <ul>
                {c.outflows.map((o) => (
                  <li key={o.tx}>
                    <span className={o.ok === true ? 'green' : o.ok === false ? 'red' : o.mode === 'transfer' ? 'amber' : 'dim'}>
                      {o.ok === true ? '✓' : o.ok === false ? '✕' : o.mode === 'transfer' ? '→' : '?'}
                    </span>
                    <span className="mono small">{o.kind === 'payee' ? 'Card top-up' : '$LAMPORT buyback'}</span>
                    <span className="small muted">{o.detail}</span>
                    <Ext href={solscanTx(o.tx)}>{short(o.tx, 4)}</Ext>
                  </li>
                ))}
              </ul>
              <p className="dim small">
                Read via {c.rpc} {ago(c.checkedAt)}. Balances can differ by a few seconds of activity between the feed and the chain read.
              </p>
            </div>
          </div>
        ) : (
          <div className="panel rec-none">
            <span className="chip snapshot">
              <span className="dot" />
              Not checked in this view
            </span>
            <p className="muted">
              {agent.mode === 'snapshot'
                ? 'This preview cannot reach Solana mainnet, so it shows the agent’s feed as captured. On the live site this panel compares balances, signatures and payment destinations against the chain on every refresh.'
                : 'The chain check did not complete on this refresh. It runs again within a minute.'}
            </p>
            {agent.errors?.map((e) => (
              <p key={e} className="mono small dim">
                {e}
              </p>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function RecRow({ label, feed, chain, ok }: { label: string; feed: string; chain: string; ok: boolean }) {
  return (
    <div className="rec-row panel">
      <div className="label">{label}</div>
      <div className="rec-cols">
        <div>
          <span className="dim small">Feed says</span>
          <b className="mono num">{feed}</b>
        </div>
        <div>
          <span className="dim small">Chain says</span>
          <b className="mono num">{chain}</b>
        </div>
      </div>
      <div className={ok ? 'green small mono' : 'amber small mono'}>{ok ? '✓ reconciles' : '≠ differs, see note'}</div>
    </div>
  );
}

/* ───────── unscored entries ───────── */
function Unscored({ agent, instar }: { agent: AgentModel; instar: AgentModel }) {
  const markets = useMarkets(agent.mint ? [agent.mint] : []);
  const m = agent.mint ? markets?.tokens?.[agent.mint] : undefined;
  const buybacks = instar.entries.filter((e) => e.category === 'buyback').sort((a, b) => b.at.localeCompare(a.at));
  const bbUsd = buybacks.reduce((s, e) => s + e.usd, 0);
  const owed = instar.earmarks?.find((e) => /owed/i.test(e.label))?.usd ?? 0;
  return (
    <>
      <section className="ag-head">
        <div className="wrap">
          <nav className="crumbs label" aria-label="Breadcrumb">
            <Link to="/registry">Registry</Link> <span>/</span> <span className="on">{agent.ticker}</span>
          </nav>
          <div className="ag-head-grid">
            <div>
              <div className="ag-meta">
                <ModeChip mode="unscored" />
                <span className="label">{agent.kind === 'cluster' ? 'Narrative cluster' : 'Issuer token'}</span>
              </div>
              <h1 className="display ag-title">{agent.ticker}</h1>
              <p className="ag-goal">{agent.declaration.goal}</p>
              {agent.mint && (
                <dl className="ag-addr">
                  <div>
                    <dt className="label">Token</dt>
                    <dd>
                      <CopyButton value={agent.mint} />
                      <Ext href={`https://solscan.io/token/${agent.mint}`} className="link small">
                        Solscan
                      </Ext>
                    </dd>
                  </div>
                </dl>
              )}
              {agent.links.length > 0 && (
                <div className="ag-links">
                  {agent.links.map((l) => (
                    <Ext key={l.url} href={l.url}>
                      {l.label}
                    </Ext>
                  ))}
                </div>
              )}
            </div>
            <div className="ag-score panel bezel">
              <div className="label">Drift Score</div>
              <div className="ag-score-main">
                <Dial score={null} band={{ id: 'unscored', label: 'Unscored', color: 'var(--ink-3)' }} size={96} />
                <div>
                  <div className="ag-score-n dim ag-score-none">n/a</div>
                  <div className="ag-score-b dim">Unscored</div>
                </div>
              </div>
              <hr className="rule" />
              <p className="small muted">
                {agent.kind === 'cluster'
                  ? 'Nothing in this cluster declares a wallet or a goal. There is no course to drift from.'
                  : 'No fee wallet or allocation is declared. GOALDRIFT does not guess one.'}
              </p>
              <Link to="/method#unscored" className="link small">
                Why some entries are unscored
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="section ag-sec">
        <div className="wrap ag-two">
          <div>
            <div className="wpt">What we know</div>
            <div className="notes">
              {agent.notes?.map((n) => (
                <p key={n}>{n}</p>
              ))}
            </div>
            <blockquote className="ag-quote">
              <p>“{agent.declaration.quote}”</p>
              <footer className="small">
                <Ext href={agent.declaration.quoteSource.url}>{agent.declaration.quoteSource.label}</Ext>
              </footer>
            </blockquote>
          </div>
          <div>
            {agent.mint && <MarketPanel m={m} mint={agent.mint} error={markets?.error} />}
            <div className="need panel">
              <div className="label">What it would take to be scored</div>
              <ol className="small muted">
                <li>Publish the wallet that receives the token’s fees.</li>
                <li>Say what that money is for, with a split if there is more than one use.</li>
                <li>Name the addresses it may pay, and publish receipts for anything that leaves the chain.</li>
              </ol>
              <Link to="/upcoming#declare" className="link small">
                Open declarations (upcoming)
              </Link>
            </div>
          </div>
        </div>
      </section>

      {agent.slug === 'lamport' && (
        <section className="section ag-sec">
          <div className="wrap">
            <div className="section-head">
              <div>
                <div className="wpt">Inbound · from INSTAR</div>
                <h2 className="h2">20% of Instar’s rewards buy LAMPORT.</h2>
              </div>
              <p className="lede">
                Read from Instar’s wallet{instar.mode === 'live' ? ', live' : ' (snapshot in this preview)'}. {buybacks.length} buybacks worth {fmtUsd(bbUsd)} so far; by Instar’s own count {fmtUsd(owed)} more is owed to the buyback.
              </p>
            </div>
            <div className="ledger-scroll">
              <table className="table">
                <thead>
                  <tr>
                    <th>Time</th>
                    <th className="r">SOL</th>
                    <th className="r">USD</th>
                    <th>Checked</th>
                    <th>Tx</th>
                  </tr>
                </thead>
                <tbody>
                  {buybacks.map((b) => (
                    <tr key={b.id}>
                      <td className="mono small dim">{fmtTime(b.at)}</td>
                      <td className="r mono num">{fmtNum(b.amount, 3)}</td>
                      <td className="r mono num">{fmtUsd(b.usd)}</td>
                      <td className="mono small">{b.dest === 'match' ? <span className="green">✓ {b.destNote}</span> : <span className="dim">not checked</span>}</td>
                      <td className="mono small">{b.tx && <Ext href={solscanTx(b.tx)}>{short(b.tx, 4)}</Ext>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="section-cta">
              <Link to="/agent/instar" className="btn">
                Instar’s dossier <span className="arr">→</span>
              </Link>
            </div>
          </div>
        </section>
      )}

      {agent.slug === 'daughter' && <Cluster />}
    </>
  );
}

function Cluster() {
  const { data, error } = useCluster('DAUGHTER,EIM1');
  return (
    <section className="section ag-sec">
      <div className="wrap">
        <div className="section-head">
          <div>
            <div className="wpt">The cluster, live</div>
            <h2 className="h2">{data ? `${data.count}+ tokens, zero declarations.` : 'Tokens named DAUGHTER or EIM1.'}</h2>
          </div>
          <p className="lede">
            {data
              ? `${data.thin} of them have under $1,000 of liquidity, so their market caps mean little. ${data.withInfo} list a website or social link. None declares an agent wallet.`
              : 'Pulled from DexScreener on each visit.'}
          </p>
        </div>
        {data ? (
          <div className="ledger-scroll">
            <table className="table">
              <thead>
                <tr>
                  <th>Token</th>
                  <th>Mint</th>
                  <th className="r">Liquidity</th>
                  <th className="r">Volume 24h</th>
                  <th className="r">Reported mcap</th>
                  <th>First pair</th>
                  <th>Declared wallet</th>
                </tr>
              </thead>
              <tbody>
                {data.tokens.slice(0, 20).map((t) => (
                  <tr key={t.mint}>
                    <td>
                      <b>{t.symbol}</b> <span className="dim small">{t.name}</span>
                    </td>
                    <td className="mono small">
                      <Link to={`/investigate/${t.mint}`} className="link">
                        {short(t.mint, 4)}
                      </Link>
                    </td>
                    <td className="r mono num" style={{ color: t.liquidityUsd < 1000 ? 'var(--amber)' : undefined }}>
                      {fmtUsd(t.liquidityUsd, { compact: true })}
                    </td>
                    <td className="r mono num">{fmtUsd(t.volume24, { compact: true })}</td>
                    <td className="r mono num dim">{fmtUsd(t.marketCap, { compact: true })}</td>
                    <td className="mono small dim">{t.createdAt ? fmtTime(new Date(t.createdAt).toISOString()) : '—'}</td>
                    <td className="mono small dim">none</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="dim small" style={{ marginTop: 12 }}>
              {data.note} Fetched {ago(data.fetchedAt)}.
            </p>
          </div>
        ) : (
          <div className="panel rec-none">
            <p className="muted">{error ? 'The live cluster view needs the GOALDRIFT data service, which this preview cannot reach.' : 'Loading the cluster…'}</p>
          </div>
        )}
      </div>
    </section>
  );
}
