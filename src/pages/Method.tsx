import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAgents } from '../lib/agents';
import {
  ALLOCATION_MIN_DEPLOYED,
  BANDS,
  IDLE_FULL_DAYS,
  IDLE_GRACE_DAYS,
  METHOD_DATE,
  METHOD_VERSION,
  WEIGHTS,
  bandFor,
} from '../lib/drift';
import { Signals } from '../components/Dossier';
import { ScoreBlock } from '../components/ui';
import { fmtNum, fmtScore } from '../lib/format';

const TOC = [
  ['question', 'The question'],
  ['inputs', 'Inputs'],
  ['classes', 'Classification'],
  ['signals', 'The four signals'],
  ['combine', 'Combining them'],
  ['example', 'Worked example'],
  ['calc', 'Try the formula'],
  ['bands', 'Bands'],
  ['confidence', 'Confidence'],
  ['unscored', 'Unscored and too early'],
  ['limits', 'Limitations'],
  ['demo', 'Demonstration agents'],
  ['version', 'Version'],
];

export default function Method() {
  const { instar, scores } = useAgents();
  const r = scores.instar;
  return (
    <>
      <section className="page-head">
        <div className="wrap page-head-grid">
          <div>
            <div className="wpt">Method v{METHOD_VERSION}</div>
            <h1 className="display page-title">How the Drift Score works</h1>
          </div>
          <p className="lede">
            Everything that decides a score is on this page: the rules, the constants, and a worked example on live data. If two people apply it to the same wallet, they get the same number.
          </p>
        </div>
      </section>
      <section className="section-tight">
        <div className="wrap doc">
          <aside className="doc-toc">
            <div className="label">On this page</div>
            <ol>
              {TOC.map(([id, l]) => (
                <li key={id}>
                  <a href={`#${id}`}>{l}</a>
                </li>
              ))}
            </ol>
          </aside>
          <article className="doc-body">
            <h2 id="question" className="h2s">The question</h2>
            <p>
              <b>Is the agent spending its money the way it said it would?</b> The score answers that and nothing else. It does not judge whether the goal is good, whether the token will go up, or whether the agent is clever. An agent that promised to buy a robot body and buys robot parts scores well, even if the robot never walks.
            </p>
            <p>The score runs from 0 to 100. Zero means every dollar went where the declaration said and can be shown to have done so. A hundred means none of it did.</p>

            <h2 id="inputs" className="h2s">Inputs</h2>
            <dl className="doc-dl">
              <div>
                <dt>Declaration</dt>
                <dd>
                  What the agent or its operator published: the wallet, the goal, the split between uses (if more than one), and the addresses or targets it may pay. Each line on a dossier links to the source. We never infer a declaration from behaviour.
                </dd>
              </div>
              <div>
                <dt>Ledger</dt>
                <dd>
                  Every movement in and out of the declared wallet. Where an agent publishes its own labelled ledger (INSTAR does), we use its labels for description only. Signatures are looked up on Solana mainnet, balances are read directly, and payments to payees and targets are opened to see where the money landed.
                </dd>
              </div>
              <div>
                <dt>Valuation</dt>
                <dd>
                  Amounts are compared in US dollars. USDC counts at face value. SOL counts at the current SOL/USD spot rate. Using one rate for everything keeps the comparison about where money went, not about SOL’s price on a given day.
                </dd>
              </div>
            </dl>

            <h2 id="classes" className="h2s">Classification</h2>
            <p>Every outflow gets exactly one class.</p>
            <div className="doc-table">
              <table className="table">
                <thead>
                  <tr>
                    <th>Class</th>
                    <th>Rule</th>
                    <th>Counts as</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>
                      <span className="green">Goal</span>
                    </td>
                    <td>Lands at a declared payee or target. Checked on chain where possible; a payment that lands elsewhere is reclassified as off-plan.</td>
                    <td>Spending</td>
                  </tr>
                  <tr>
                    <td>
                      <span className="dim">Neutral</span>
                    </td>
                    <td>A swap that stays in the same wallet (SOL to USDC), a network fee, opening or locking its own token.</td>
                    <td>Not spending</td>
                  </tr>
                  <tr>
                    <td>
                      <span className="red">Off-plan</span>
                    </td>
                    <td>Anything else: undeclared wallets, exchange deposits, payees nobody announced. Off-plan is a fact about the declaration, not an accusation.</td>
                    <td>Spending</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <h2 id="signals" className="h2s">The four signals</h2>
            <p>Each signal is a number from 0 to 100, or it sits out when there is not enough data to judge.</p>
            <div className="doc-sig">
              <h3 className="h3">
                Diversion <span className="mono small magenta">weight {WEIGHTS.diversion}</span>
              </h3>
              <pre className="mono">Diversion = off-plan outflows ÷ (goal outflows + off-plan outflows) × 100</pre>
              <p>The share of all spending that went somewhere the declaration does not name. Sits out until the agent has spent anything.</p>

              <h3 className="h3">
                Allocation <span className="mono small magenta">weight {WEIGHTS.allocation}</span>
              </h3>
              <pre className="mono">Allocation = ½ × Σ | actual share of goal spend − declared share | × 100</pre>
              <p>
                Total variation distance between the split the agent declared and the split it has actually spent. It sits out for single-purpose declarations, and until at least {ALLOCATION_MIN_DEPLOYED * 100}% of everything earned has been spent on the goal: a robot leg costs more than a week of buybacks, so early splits are lumpy by nature.
              </p>

              <h3 className="h3">
                Evidence <span className="mono small magenta">weight {WEIGHTS.evidence}</span>
              </h3>
              <pre className="mono">Evidence = (1 − evidenced goal spend ÷ goal spend) × 100</pre>
              <p>
                Goal spending that stays on chain is evidenced by the chain itself, for example a buyback that lands in the declared token. Money that leaves the chain (a card top-up, an exchange, an invoice) is only evidenced up to the value of the itemised orders or receipts the agent published for that transaction. Whatever is left over counts against it. A transfer to a go-between wallet that is supposed to do the buying is not evidence on its own: it counts once the go-between’s purchase is matched to it (matching that second hop is upcoming), and the dossier names the wallet in the meantime.
              </p>

              <h3 className="h3">
                Idle capital <span className="mono small magenta">weight {WEIGHTS.idle}</span>
              </h3>
              <pre className="mono">{`Idle = held ÷ earned × ramp × 100
ramp = clamp((age − ${IDLE_GRACE_DAYS}) ÷ (${IDLE_FULL_DAYS} − ${IDLE_GRACE_DAYS}), 0, 1)`}</pre>
              <p>
                Saving up for a big purchase is not drift, so for the first {IDLE_GRACE_DAYS} days this signal sits out. After that, money that just sits in the wallet counts more each day, at full strength from day {IDLE_FULL_DAYS}.
              </p>
            </div>

            <h2 id="combine" className="h2s">Combining them</h2>
            <pre className="mono doc-formula">{`DRIFT = Σ (weight × signal) ÷ Σ weight      over signals that have data

weights  diversion ${WEIGHTS.diversion} · allocation ${WEIGHTS.allocation} · evidence ${WEIGHTS.evidence} · idle ${WEIGHTS.idle}`}</pre>
            <p>
              Half of the weight sits on diversion, because money landing at an undeclared address is the clearest form of drift. When a signal sits out, the others are rescaled so the score stays on the same 0–100 range. If every signal sits out, the agent is <b>Too early</b> rather than scored.
            </p>

            <h2 id="example" className="h2s">Worked example: INSTAR, {instar.mode === 'live' ? 'live' : 'snapshot'}</h2>
            <p>
              The numbers below are computed on this page from INSTAR’s {instar.mode === 'live' ? 'live feed and chain reads' : 'feed as captured'}, with the same code as its dossier.
            </p>
            <Signals result={r} />
            <p className="small dim">
              <Link to="/agent/instar" className="link">
                Open INSTAR’s dossier
              </Link>{' '}
              for the ledger and evidence behind each input.
            </p>

            <h2 id="calc" className="h2s">Try the formula</h2>
            <Calculator />

            <h2 id="bands" className="h2s">Bands</h2>
            <div className="doc-bands">
              {BANDS.map((b, i) => (
                <div key={b.id}>
                  <span className="mono" style={{ color: b.color }}>
                    {i === 0 ? 0 : BANDS[i - 1].max + 1}–{b.max}
                  </span>
                  <b style={{ color: b.color }}>{b.label}</b>
                </div>
              ))}
            </div>
            <p>
              On the dial, one point is 0.9°: an agent at 100 is moving at right angles to its goal, spending without getting any closer. The dial is a picture of the number, not a second measurement.
            </p>

            <h2 id="confidence" className="h2s">Confidence</h2>
            <dl className="doc-dl">
              <div>
                <dt>High</dt>
                <dd>At least 95% of the feed’s signatures were found on mainnet, the SOL balance reconciles within 1%, and every payment we opened landed where declared.</dd>
              </div>
              <div>
                <dt>Medium</dt>
                <dd>The score rests on the agent’s own feed, without a completed chain check on this read (for example a stored snapshot).</dd>
              </div>
              <div>
                <dt>Low</dt>
                <dd>A chain check ran and something did not match: missing signatures, a balance gap, or a payment that landed elsewhere.</dd>
              </div>
            </dl>

            <h2 id="unscored" className="h2s">Unscored and too early</h2>
            <p>
              <b>Unscored</b> means nothing was declared: no wallet, no goal, or no way to tell spending from anything else. LAMPORT publishes its mint but no fee wallet. The DAUGHTER tokens declare nothing at all. We list them so the absence is visible, and we do not invent a promise to hold them to.
            </p>
            <p>
              <b>Too early</b> means a declaration exists but every signal is still sitting out, typically an agent that has earned but not yet spent.
            </p>

            <h2 id="limits" className="h2s">Limitations</h2>
            <ul className="doc-list">
              <li>Once money leaves the chain, GOALDRIFT sees only what the agent publishes about it. Evidence measures whether that record exists and adds up, not whether a parcel arrived.</li>
              <li>Valuing SOL at today’s rate means historical dollar amounts move with SOL. Off-plan and goal outflows move together, so shares stay comparable.</li>
              <li>A declaration can be vague. We score against what was said, and quote it, so readers can judge its quality themselves.</li>
              <li>Public RPC endpoints can lag or rate-limit. When a chain check does not complete, confidence drops to Medium and the panel says so.</li>
              <li>An agent’s feed may list a window of recent rows. Totals for rewards and balances then come from its wallet summary, and the dossier says so.</li>
            </ul>

            <h2 id="demo" className="h2s">Demonstration agents</h2>
            <p>
              ORCHARD, RELAY and LANTERN are fictional. They have no token and no wallet, their ledgers were written by hand, and every view that shows them carries a Demo label and a hatched background. They exist so a first-time reader can see what drift looks like before a real agent shows it. Their scores are computed with the same code as INSTAR’s.
            </p>

            <h2 id="version" className="h2s">Version</h2>
            <p className="mono small">
              v{METHOD_VERSION} · {METHOD_DATE} · first published method. Any change to a rule or constant gets a new version number and an entry here.
            </p>
          </article>
        </div>
      </section>
    </>
  );
}

function Calculator() {
  const [v, setV] = useState({ diversion: 10, allocation: 15, evidence: 20, idle: 0 });
  const [on, setOn] = useState({ diversion: true, allocation: false, evidence: true, idle: false });
  const score = useMemo(() => {
    const keys = (Object.keys(v) as (keyof typeof v)[]).filter((k) => on[k]);
    const ws = keys.reduce((s, k) => s + WEIGHTS[k], 0);
    return ws ? keys.reduce((s, k) => s + WEIGHTS[k] * v[k], 0) / ws : null;
  }, [v, on]);
  const band = bandFor(score);
  const names = { diversion: 'Diversion', allocation: 'Allocation', evidence: 'Evidence', idle: 'Idle capital' };
  return (
    <div className="calc panel">
      <div className="calc-rows">
        {(Object.keys(v) as (keyof typeof v)[]).map((k) => (
          <div key={k} className={`calc-row ${on[k] ? '' : 'off'}`}>
            <label className="calc-l">
              <input type="checkbox" checked={on[k]} onChange={(e) => setOn({ ...on, [k]: e.target.checked })} />
              <span>{names[k]}</span>
              <span className="mono small magenta">×{WEIGHTS[k]}</span>
            </label>
            <input
              type="range"
              min={0}
              max={100}
              value={v[k]}
              disabled={!on[k]}
              onChange={(e) => setV({ ...v, [k]: Number(e.target.value) })}
              aria-label={`${names[k]} value`}
            />
            <span className="mono num calc-v">{on[k] ? v[k] : 'sits out'}</span>
          </div>
        ))}
      </div>
      <div className="calc-out">
        <ScoreBlock score={score} band={band} size="lg" />
        <div>
          <div style={{ color: band.color }} className="h3">
            {band.label}
          </div>
          <div className="mono small dim">{score == null ? 'every signal sits out' : `${fmtNum(score, 1)} → ${fmtScore(score)} · ${(Math.min(90, score * 0.9)).toFixed(1)}°`}</div>
        </div>
      </div>
    </div>
  );
}
