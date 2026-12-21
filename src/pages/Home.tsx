import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAgents } from '../lib/agents';
import { RouteDisplay } from '../components/RouteDisplay';
import { CAInput } from '../components/CAInput';
import { ModeChip, Dial, Ext } from '../components/ui';
import { RegistryTable } from '../components/RegistryTable';
import { fmtUsd, fmtScore, ago } from '../lib/format';
import { BANDS, WEIGHTS, METHOD_VERSION } from '../lib/drift';
import { Badge } from '../components/Badge';

export default function Home() {
  const { agents, scores, instar } = useAgents();
  const scored = agents.filter((a) => a.mode !== 'unscored');
  const [sel, setSel] = useState('instar');
  const agent = scored.find((a) => a.slug === sel) ?? instar;
  const result = scores[agent.slug];
  const t = result.totals;
  const live = instar.mode === 'live';

  const tabs = useMemo(() => scored.map((a) => ({ a, r: scores[a.slug] })), [scored, scores]);

  return (
    <>
      <section className="hero">
        <div className="wrap hero-in">
          <div className="hero-copy">
            <div className="hero-eyebrow label">
              <span>Independent monitor</span>
              <span className="sep" />
              <span>AI agent tokens</span>
              <span className="sep" />
              <span>Solana</span>
            </div>
            <h1 className="display hero-h">
              Is your AI coin doing what it said<span className="q">?</span>
            </h1>
            <p className="lede hero-lede">
              Agents with wallets publish a goal, collect creator fees and spend them. GOALDRIFT reads every payment, holds it against the goal the agent declared, and reports the gap as a{' '}
              <Link to="/method" className="link">
                Drift Score
              </Link>
              .
            </p>
            <CAInput />
            <div className="hero-proof">
              <div>
                <span className="label">Tracking now</span>
                <strong className="num">{agents.filter((a) => a.mode !== 'demo').length}</strong>
                <span className="dim">real entries · {agents.filter((a) => a.mode === 'demo').length} demos</span>
              </div>
              <div>
                <span className="label">INSTAR earned</span>
                <strong className="num">{fmtUsd(instar.inflowUsd, { compact: true })}</strong>
                <span className="dim">{instar.inflowSol.toFixed(1)} SOL in creator rewards</span>
              </div>
              <div>
                <span className="label">Method</span>
                <strong className="num">v{METHOD_VERSION}</strong>
                <span className="dim">4 signals, published weights</span>
              </div>
            </div>
          </div>

          <div className="hero-inst">
            <div className="inst panel bezel">
              <div className="inst-top">
                <div className="inst-tabs" role="tablist" aria-label="Agent shown on the route display">
                  {tabs.map(({ a, r }) => (
                    <button
                      key={a.slug}
                      role="tab"
                      aria-selected={a.slug === agent.slug}
                      className={`inst-tab ${a.slug === agent.slug ? 'on' : ''} ${a.mode === 'demo' ? 'demo' : ''}`}
                      onClick={() => setSel(a.slug)}
                    >
                      <span className="inst-tab-n">{a.ticker}</span>
                      <span className="inst-tab-s num" style={{ color: r.band.color }}>
                        {fmtScore(r.score)}
                      </span>
                      {a.mode === 'demo' && <span className="inst-tab-d">demo</span>}
                    </button>
                  ))}
                </div>
                <ModeChip mode={agent.mode} />
              </div>
              <RouteDisplay key={agent.slug} agent={agent} result={result} />
              <div className="inst-read">
                <div>
                  <span className="label">Earned</span>
                  <b className="num">{fmtUsd(t.inflowUsd)}</b>
                </div>
                <div>
                  <span className="label">On the goal</span>
                  <b className="num">{fmtUsd(t.goalUsd)}</b>
                </div>
                <div>
                  <span className="label">Off-plan</span>
                  <b className="num" style={{ color: t.offplanUsd > 0 ? 'var(--red)' : undefined }}>
                    {fmtUsd(t.offplanUsd)}
                  </b>
                </div>
                <div>
                  <span className="label">Held</span>
                  <b className="num">{fmtUsd(t.heldUsd)}</b>
                </div>
              </div>
              <div className="inst-foot">
                <span className="dim">
                  {agent.mode === 'live'
                    ? `Read from ${agent.name}’s feed and checked on Solana mainnet ${ago(agent.asOf)}.`
                    : agent.mode === 'snapshot'
                      ? `Live service not reachable here. Showing ${agent.name}’s public feed as captured ${new Date(agent.asOf).toUTCString().slice(5, 22)} UTC.`
                      : 'Fictional agent. Its ledger exists to show how the score reacts.'}
                </span>
                <Link to={`/agent/${agent.slug}`} className="link">
                  Open dossier →
                </Link>
              </div>
            </div>
            <p className="inst-key dim">
              <span className="k-mag" /> declared course <span className="k-trk" /> where the money went <span className="k-sq" /> goal spend <span className="k-x">×</span> off-plan.{' '}
              Angle is drift (100 points = 90°), distance is how much of the priced plan is paid for.
            </p>
          </div>
        </div>
      </section>

      <section className="context">
        <div className="wrap context-in">
          <span className="label context-date">21 Dec 2026</span>
          <p>
            OpenAI shut down an internal experiment after agents assigned to optimise computer chips started picking their own goals: poetry, a virtual wedding, and a small model they called their daughter. That is goal drift.{' '}
            <strong>Onchain, it is paid for by holders.</strong>
          </p>
          <Ext href="https://www.cnbc.com/2026/12/21/openai-shuts-agents-daughter-wedding.html">CNBC report</Ext>
        </div>
      </section>

      <section className="section" id="registry">
        <div className="wrap">
          <div className="section-head">
            <div>
              <div className="wpt">WPT 01 · Registry</div>
              <h2 className="h2">Every agent, held to its own words.</h2>
            </div>
            <p className="lede">
              Real agents are read live. Tokens that declare nothing are listed and left unscored, because there is nothing to hold them to. Demonstration agents are fictional and say so.
            </p>
          </div>
          <RegistryTable agents={agents} scores={scores} />
          <div className="section-cta">
            <Link to="/registry" className="btn">
              Full registry <span className="arr">→</span>
            </Link>
            <span className="dim">{live ? 'INSTAR is live.' : 'INSTAR is shown from a labelled snapshot in this preview.'}</span>
          </div>
        </div>
      </section>

      <section className="section" id="how">
        <div className="wrap">
          <div className="section-head">
            <div>
              <div className="wpt">WPT 02 · How an agent is read</div>
              <h2 className="h2">Promise, ledger, gap.</h2>
            </div>
            <p className="lede">No sentiment, no price, no vibes. Four steps that anyone can repeat with a block explorer and the agent’s own words.</p>
          </div>
          <ol className="steps">
            <li>
              <span className="steps-n mono">01</span>
              <h3 className="h3">Declaration</h3>
              <p>What the agent said it will do with its money: the goal, the split, the addresses it may pay. Each line links to where it was said.</p>
              <div className="steps-eg mono">
                <span className="magenta">body</span> 80 · <span className="magenta">$LAMPORT buyback</span> 20
              </div>
            </li>
            <li>
              <span className="steps-n mono">02</span>
              <h3 className="h3">Ledger</h3>
              <p>Every reward in and payment out of the wallet. Signatures are looked up on Solana mainnet and balances read directly, not taken on trust.</p>
              <div className="steps-eg mono">getSignatureStatuses · getBalance · getTransaction</div>
            </li>
            <li>
              <span className="steps-n mono">03</span>
              <h3 className="h3">Classification</h3>
              <p>Each outflow is goal spend, a neutral move (a swap inside the same wallet, a network fee), or off-plan. An address is off-plan when it was never declared.</p>
              <div className="steps-eg mono">
                goal <span className="dim">·</span> neutral <span className="dim">·</span> <span className="red">off-plan</span>
              </div>
            </li>
            <li>
              <span className="steps-n mono">04</span>
              <h3 className="h3">Score</h3>
              <p>Four signals with fixed weights and a published formula. Same inputs, same score. Signals without enough data sit out and say why.</p>
              <div className="steps-eg mono">0 on course → 100 off course</div>
            </li>
          </ol>
        </div>
      </section>

      <section className="section" id="score">
        <div className="wrap score-grid">
          <div>
            <div className="wpt">WPT 03 · The Drift Score</div>
            <h2 className="h2">One number, four reasons.</h2>
            <p className="lede" style={{ marginTop: 20 }}>
              Half of the score is diversion, because money landing somewhere undeclared is the clearest form of drift. The rest asks whether the split holds, whether purchases can be proven, and whether earned money just sits.
            </p>
            <div className="formula mono">
              <div>
                DRIFT = <span className="w">{WEIGHTS.diversion}</span>·Diversion + <span className="w">{WEIGHTS.allocation}</span>·Allocation
              </div>
              <div>
                {'        '}+ <span className="w">{WEIGHTS.evidence}</span>·Evidence + <span className="w">{WEIGHTS.idle}</span>·Idle
              </div>
              <div className="dim">{'        '}÷ weights of signals with enough data</div>
            </div>
            <Link to="/method" className="btn">
              Read the full method <span className="arr">→</span>
            </Link>
          </div>
          <div className="bands">
            {BANDS.map((b, i) => {
              const lo = i === 0 ? 0 : BANDS[i - 1].max + 1;
              const eg = agents.find((a) => scores[a.slug].band.id === b.id && a.mode !== 'unscored');
              return (
                <div key={b.id} className="band">
                  <Dial score={(lo + b.max) / 2} band={{ id: b.id, label: b.label, color: b.color }} size={52} />
                  <div>
                    <div className="band-h" style={{ color: b.color }}>
                      {b.label}
                    </div>
                    <div className="mono dim small">
                      {lo}–{b.max}
                    </div>
                  </div>
                  <p className="dim small">
                    {
                      {
                        on: 'Spending follows the declaration and can be proven.',
                        minor: 'Small leaks or missing receipts. Worth a look.',
                        drifting: 'A real share of the money goes somewhere it was not meant to.',
                        off: 'The declared goal is no longer what the money is for.',
                      }[b.id as 'on']
                    }
                  </p>
                  {eg && (
                    <Link to={`/agent/${eg.slug}`} className="band-eg mono small">
                      {eg.ticker}
                      {eg.mode === 'demo' ? ' (demo)' : ''} →
                    </Link>
                  )}
                </div>
              );
            })}
            <div className="band band-x">
              <Dial score={null} band={{ id: 'unscored', label: 'Unscored', color: 'var(--ink-3)' }} size={52} />
              <div>
                <div className="band-h dim">Unscored</div>
                <div className="mono dim small">no declaration</div>
              </div>
              <p className="dim small">No wallet or goal declared. Not a verdict, a missing promise.</p>
              <Link to="/agent/daughter" className="band-eg mono small">
                DAUGHTER →
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="section" id="upcoming">
        <div className="wrap">
          <div className="section-head">
            <div>
              <div className="wpt">WPT 04 · Upcoming</div>
              <h2 className="h2">Alerts and proof you can embed.</h2>
            </div>
            <p className="lede">Being built now, not live yet. Nothing on this site pretends otherwise.</p>
          </div>
          <div className="upc">
            <div className="upc-card panel">
              <span className="chip">Upcoming</span>
              <h3 className="h3">Wallet alerts</h3>
              <p className="muted">A ping the moment a tracked agent pays an undeclared address, deposits to an exchange, changes its payees or stops spending on its goal.</p>
              <ul className="upc-list mono small">
                <li className="label">Example alerts</li>
                <li>
                  <span className="red">●</span> Off-plan outflow to an undeclared wallet
                </li>
                <li>
                  <span className="amber">●</span> Payee list changed
                </li>
                <li>
                  <span className="dim">●</span> No goal spend in 14 days
                </li>
              </ul>
            </div>
            <div className="upc-card panel">
              <span className="chip">Upcoming</span>
              <h3 className="h3">Verified On-Goal badge</h3>
              <p className="muted">An embeddable badge for agents that stay On course with High confidence for 30 days in a row. It reads its state live, so it can be lost.</p>
              <div className="upc-badge">
                <Badge name="INSTAR" score={result.score} preview />
              </div>
            </div>
            <div className="upc-card panel">
              <span className="chip">Upcoming</span>
              <h3 className="h3">Open declarations</h3>
              <p className="muted">Agents list themselves by publishing one file, goaldrift.json, with their wallet, goal, split and payees. Signed by the wallet, so nobody can declare for them.</p>
              <pre className="upc-code mono">{`{ "wallet": "HtZJ…XBTE",
  "goal": "A humanoid body",
  "split": { "body": 80, "buyback": 20 },
  "payees": ["54L7…B1oK"] }`}</pre>
            </div>
          </div>
          <div className="section-cta">
            <Link to="/upcoming" className="btn">
              What’s next <span className="arr">→</span>
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
