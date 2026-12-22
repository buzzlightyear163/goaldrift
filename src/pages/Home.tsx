import { Link } from 'react-router-dom';
import { useAgents } from '../lib/agents';
import { useMemo } from 'react';
import { Field } from '../components/Field';
import { TOKEN } from '../data/token';
import { fieldEvents } from '../lib/events';
import { Monitor } from '../components/Monitor';
import { useMarkets } from '../lib/api';
import { LAMPORT } from '../data/registry';
import { CAInput } from '../components/CAInput';
import { CopyButton, Ext } from '../components/ui';
import { fmtUsd, fmtScore } from '../lib/format';
import { BANDS, WEIGHTS } from '../lib/drift';
import { Badge } from '../components/Badge';

export default function Home() {
  const { agents, scores, instar } = useAgents();
  const markets = useMarkets([instar.mint!, LAMPORT.mint!]);
  const instarResult = scores.instar;
  const result = instarResult;
  const instarScore = instarResult.score;
  const live = instar.mode === 'live';
  const hopTo = instar.entries.find((e) => e.dest === 'intermediary' && e.to)?.to;
  const hop = hopTo ? `${hopTo.slice(0, 4)}…${hopTo.slice(-4)}` : null;
  const events = useMemo(() => fieldEvents(instar), [instar]);

  return (
    <>
      <section className="v2-hero">
        <Field drift={instarScore ?? 0} events={events} />
        <div className="wrap v2-hero-in">
          <div className="v2-copy">
            <Link to="/agent/instar" className={`v2-badge ${live ? '' : 'snap'}`}>
              <span className="dotlive" />
              {live && instar.chain && instar.chain.signatures.found >= instar.chain.signatures.checked * 0.95 ? (
                <>
                  <b>Live</b> · INSTAR checked on Solana · {instar.chain.signatures.found}/{instar.chain.signatures.checked} transactions verified
                </>
              ) : live && instar.chain ? (
                <>
                  <b>Live</b> · INSTAR’s feed read now · chain check still running
                </>
              ) : live ? (
                <>
                  <b>Live</b> · INSTAR’s feed read now · chain check unavailable this minute
                </>
              ) : (
                <>
                  <b>Snapshot</b> · live chain checks run on the deployed site
                </>
              )}
            </Link>
            <h1 className="v2-h">Is your AI coin doing what it said?</h1>
            <p className="v2-sub">
              GOALDRIFT reads the wallets of AI agent tokens on Solana and checks every payment against the goal the agent declared. The gap is the Drift Score.
            </p>
            <CAInput />
            <div className="v2-trust">
              <span>
                <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                  <path d="M8 1.5l5.5 2v4c0 3.4-2.3 5.9-5.5 7-3.2-1.1-5.5-3.6-5.5-7v-4l5.5-2z" stroke="currentColor" strokeWidth="1.4" />
                </svg>
                Read-only. Nothing to connect, nothing to sign.
              </span>
              <span>Solana mainnet · DexScreener · agents’ own feeds</span>
            </div>
            {TOKEN.ca && (
              <div className="v2-ca">
                <span className="v2-ca-t">${TOKEN.ticker}</span>
                <span className="v2-ca-l">CA</span>
                <CopyButton value={TOKEN.ca} />
              </div>
            )}
          </div>
          <p className="v2-field-cap">
            <i /> Each pulse is a real INSTAR transaction{live ? ', read live' : ', from the 21 Dec snapshot'}
          </p>
          <div className="v2-float" aria-hidden="false">
            <Link to="/agent/instar" className="fcard fcard-decl">
              <small>INSTAR declared</small>
              <div className="bars">
                {instar.declaration.categories.map((c) => (
                  <i key={c.id} style={{ flexGrow: c.share ?? 0, background: c.id === 'body' ? 'var(--accent)' : '#9db0ff' }} />
                ))}
              </div>
              <div className="rows">
                {instar.declaration.categories.map((c) => (
                  <span key={c.id}>
                    {c.label}
                    <b>{c.share}%</b>
                  </span>
                ))}
              </div>
            </Link>
            {hop && (
              <Link to="/agent/instar" className="fcard fcard-find">
                <span className="dot" />
                <span>
                  <small>Finding · read from Solana</small>
                  <p>Buyback SOL goes to an unlisted wallet, {hop}.</p>
                </span>
              </Link>
            )}
            <Link to="/agent/instar" className="fcard fcard-score">
              <div className="top">
                <small>INSTAR Drift Score</small>
                <span className={`pill pill-${result.band.id}`}>
                  <i />
                  {result.band.label}
                </span>
              </div>
              <div className="n" style={{ color: result.band.color }}>
                {fmtScore(instarScore)}
              </div>
              <div className="meta">
                <span>On goal {fmtUsd(instarResult.totals.goalUsd, { compact: true })}</span>
                <span>Off-plan {fmtUsd(instarResult.totals.offplanUsd, { compact: true })}</span>
              </div>
            </Link>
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

      <section className="v2-sec" id="registry">
        <div className="wrap">
          <div className="v2-sec-head">
            <div>
              <h2>Agent monitor</h2>
              <p>Real agents are read live. Tokens that declare nothing are listed and left unscored. Demo agents are fictional and marked.</p>
            </div>
          </div>
          <Monitor agents={agents} scores={scores} markets={markets?.tokens} />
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
              <div className="wpt">How an agent is read</div>
              <h2 className="h2">Promise, ledger, gap.</h2>
            </div>
            <p className="lede">No sentiment, no price, no vibes. Four steps that anyone can repeat with a block explorer and the agent’s own words.</p>
          </div>
          <ol className="steps">
            <li>
              <span className="steps-ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 13h6M10 17h4"/></svg></span>
              <span className="steps-n">Step 1</span>
              <h3 className="h3">Declaration</h3>
              <p>What the agent said it will do with its money: the goal, the split, the addresses it may pay. Each line links to where it was said.</p>
              <div className="steps-eg mono">
                <span className="magenta">body</span> 80 · <span className="magenta">$LAMPORT buyback</span> 20
              </div>
            </li>
            <li>
              <span className="steps-ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="6" width="18" height="13" rx="3"/><path d="M3 10h18M16 15h2"/></svg></span>
              <span className="steps-n">Step 2</span>
              <h3 className="h3">Ledger</h3>
              <p>Every reward in and payment out of the wallet. Signatures are looked up on Solana mainnet and balances read directly, not taken on trust.</p>
              <div className="steps-eg mono">getSignatureStatuses · getBalance · getTransaction</div>
            </li>
            <li>
              <span className="steps-ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M4 6h16M4 12h10M4 18h6"/><circle cx="18" cy="16" r="3"/></svg></span>
              <span className="steps-n">Step 3</span>
              <h3 className="h3">Classification</h3>
              <p>Each outflow is goal spend, a neutral move (a swap inside the same wallet, a network fee), or off-plan. An address is off-plan when it was never declared.</p>
              <div className="steps-eg mono">
                goal <span className="dim">·</span> neutral <span className="dim">·</span> <span className="red">off-plan</span>
              </div>
            </li>
            <li>
              <span className="steps-ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M18.5 5.5l2 -2"/></svg></span>
              <span className="steps-n">Step 4</span>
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
            <div className="wpt">The Drift Score</div>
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
                  <span className="band-r" style={{ color: b.color }}>
                    <i style={{ background: b.color, width: `${Math.max(8, b.max - lo)}%`, marginLeft: `${lo}%` }} />
                  </span>
                  <div>
                    <span className={`pill pill-${b.id}`}>
                      <i />
                      {b.label}
                    </span>
                    <div className="band-lo num">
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
              <span className="band-r" />
              <div>
                <span className="pill pill-none">
                  <i />
                  Unscored
                </span>
                <div className="band-lo">no declaration</div>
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
              <div className="wpt">Upcoming</div>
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
