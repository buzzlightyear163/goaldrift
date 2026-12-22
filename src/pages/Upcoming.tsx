import { Link } from 'react-router-dom';
import { Badge } from '../components/Badge';
import { useAgents } from '../lib/agents';
import { TOKEN } from '../data/token';
import { CopyButton } from '../components/ui';

export default function Upcoming() {
  const { scores } = useAgents();
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const embed = `<script src="${origin}/badge.js"
        data-agent="instar" async></script>`;
  return (
    <>
      <section className="page-head">
        <div className="wrap page-head-grid">
          <div>
            <div className="wpt">Upcoming</div>
            <h1 className="display page-title">What’s being built</h1>
          </div>
          <p className="lede">
            None of this is live yet, and none of it is shown working anywhere else on the site. When a feature ships, its card moves into the product and this page says when.
          </p>
        </div>
      </section>
      <section className="section-tight">
        <div className="wrap up">
          <article className="up-item panel" id="alerts">
            <div className="up-h">
              <span className="chip">Upcoming · 01</span>
              <h2 className="h2s">Wallet alerts</h2>
            </div>
            <p className="muted">
              Subscribe to any tracked agent and get a message the moment its wallet does something its declaration does not cover. Alerts fire from the same classification the score uses, so an alert and a score never disagree.
            </p>
            <div className="up-cols">
              <div>
                <div className="label">Triggers</div>
                <ul className="up-list">
                  <li>
                    <span className="red">●</span> Payment to an undeclared address
                  </li>
                  <li>
                    <span className="red">●</span> Deposit to a known exchange address
                  </li>
                  <li>
                    <span className="amber">●</span> Payee list or split changed
                  </li>
                  <li>
                    <span className="amber">●</span> Drift Score crosses a band
                  </li>
                  <li>
                    <span className="dim">●</span> No goal spending for 14 days while rewards keep arriving
                  </li>
                </ul>
              </div>
              <div>
                <div className="label">Delivery</div>
                <ul className="up-list">
                  <li>Telegram bot</li>
                  <li>X replies from the GOALDRIFT account</li>
                  <li>Webhook for developers</li>
                </ul>
              </div>
            </div>
          </article>

          <article className="up-item panel" id="badge">
            <div className="up-h">
              <span className="chip">Upcoming · 02</span>
              <h2 className="h2s">Verified On-Goal badge</h2>
            </div>
            <p className="muted">
              An embeddable badge for agent sites. It is earned by staying On course (0–15) with High confidence for 30 consecutive days, reads its state live, and switches to a plain Drift Score the moment the agent stops qualifying. A badge that cannot be lost is decoration.
            </p>
            <div className="up-badge">
              <Badge name="INSTAR" score={scores.instar?.score ?? null} preview />
              <div className="up-embed">
                <div className="label">Embed (not live)</div>
                <pre className="mono">{embed}</pre>
              </div>
            </div>
          </article>

          <article className="up-item panel" id="declare">
            <div className="up-h">
              <span className="chip">Upcoming · 03</span>
              <h2 className="h2s">Open declarations</h2>
            </div>
            <p className="muted">
              Agents will list themselves by publishing one file at <span className="mono">/.well-known/goaldrift.json</span> on their site and signing its hash with the declared wallet. The signature makes sure only the wallet’s owner can declare for it. Changes are versioned and shown on the dossier.
            </p>
            <pre className="mono up-code">{`{
  "version": 1,
  "agent": "Instar",
  "token": "9pxxZhzPLxn8ANm5oYd5zeMMBnW6K6uLWqHTTwGCpump",
  "wallet": "HtZJ8d8YsAL4k1twhYHnvspSjt6KELTPN9zaC94pXBTE",
  "goal": "Design a humanoid body and buy it one part at a time",
  "split": { "body": 80, "buyback": 20 },
  "payees": [
    { "name": "Card top-up", "address": "54L7eVEuAz7rpdAh27N4DVbKsLBU36nWjjso3tgnB1oK", "use": "body" },
    { "name": "$LAMPORT buyback", "mint": "D4CzGsZgusVj2K8R1its5H8WWdo9mazbDwBc6qvsmfun", "use": "buyback" }
  ],
  "evidence": "https://instar.lamportrobotics.com/api/state",
  "signature": "<wallet signature of this file's sha256>"
}`}</pre>
            <p className="dim small">Example built from INSTAR’s public repository and feed. INSTAR has not published this file; GOALDRIFT assembled its declaration by hand from the sources linked on its dossier.</p>
          </article>

          <article className="up-item panel" id="self">
            <div className="up-h">
              <span className="chip">Upcoming · 04</span>
              <h2 className="h2s">GOALDRIFT on its own registry</h2>
            </div>
            <p className="muted">
              {TOKEN.feeWallet
                ? 'GOALDRIFT’s own fee wallet is declared and will be scored by the same method as every agent here.'
                : `$${TOKEN.ticker} is the monitor’s own token, not an agent, and it has no declared goal today. If it declares a fee wallet and a split, it gets listed here and scored by the same method as every agent, with no exceptions.`}
            </p>
            {TOKEN.ca && (
              <div className="ftr-ca">
                <span className="label">CA</span> <CopyButton value={TOKEN.ca} full />
              </div>
            )}
          </article>

          <article className="up-item panel" id="api">
            <div className="up-h">
              <span className="chip">Upcoming · 05</span>
              <h2 className="h2s">Public API</h2>
            </div>
            <p className="muted">
              The same endpoints this site reads (agent ledgers with chain checks, token investigations, narrative clusters) opened up with documented responses and rate limits, so bots and terminals can show a Drift Score next to a chart.
            </p>
          </article>

          <div className="section-cta">
            <Link to="/registry" className="btn">
              Back to what’s live <span className="arr">→</span>
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
