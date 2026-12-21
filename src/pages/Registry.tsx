import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAgents } from '../lib/agents';
import { Monitor } from '../components/Monitor';
import { useMarkets } from '../lib/api';
import { CAInput } from '../components/CAInput';

type Filter = 'all' | 'real' | 'demo' | 'unscored';
type Sort = 'drift' | 'earned' | 'offplan' | 'name';

export default function Registry() {
  const { agents, scores } = useAgents();
  const markets = useMarkets(agents.filter((a) => a.mint && a.mode !== 'demo').map((a) => a.mint!));
  const [f, setF] = useState<Filter>('all');
  const [sort, setSort] = useState<Sort>('drift');
  const [q, setQ] = useState('');

  const list = useMemo(() => {
    let l = agents.filter((a) =>
      f === 'all' ? true : f === 'real' ? a.mode === 'live' || a.mode === 'snapshot' : f === 'demo' ? a.mode === 'demo' : a.mode === 'unscored',
    );
    if (q.trim()) {
      const s = q.trim().toLowerCase();
      l = l.filter((a) => [a.ticker, a.name, a.declaration.goalShort, a.mint ?? '', a.wallet ?? ''].some((x) => x.toLowerCase().includes(s)));
    }
    const v = (slug: string) => scores[slug];
    return [...l].sort((a, b) => {
      if (sort === 'name') return a.ticker.localeCompare(b.ticker);
      if (sort === 'earned') return v(b.slug).totals.inflowUsd - v(a.slug).totals.inflowUsd;
      if (sort === 'offplan') return v(b.slug).totals.offplanUsd - v(a.slug).totals.offplanUsd;
      const sa = v(a.slug).score;
      const sb = v(b.slug).score;
      if (sa == null && sb == null) return 0;
      if (sa == null) return 1;
      if (sb == null) return -1;
      return sb - sa;
    });
  }, [agents, scores, f, sort, q]);

  const counts = {
    all: agents.length,
    real: agents.filter((a) => a.mode === 'live' || a.mode === 'snapshot').length,
    demo: agents.filter((a) => a.mode === 'demo').length,
    unscored: agents.filter((a) => a.mode === 'unscored').length,
  };

  return (
    <>
      <section className="page-head">
        <div className="wrap page-head-grid">
          <div>
            <div className="wpt">Registry</div>
            <h1 className="display page-title">Tracked agents</h1>
          </div>
          <div>
            <p className="lede">
              The registry is small on purpose. An agent is scored only when it has published a wallet and a goal; everything else is listed as unscored or left out. Demonstration agents are fictional and marked in every view.
            </p>
          </div>
        </div>
      </section>
      <section className="section-tight">
        <div className="wrap">
          <div className="reg-tools">
            <div className="tabs" role="tablist" aria-label="Filter">
              {(
                [
                  ['all', 'All'],
                  ['real', 'Real'],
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
            <div className="reg-tools-r">
              <label className="field">
                <span className="sr-only">Search</span>
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search ticker, goal or address" />
              </label>
              <label className="field select">
                <span className="label">Sort</span>
                <select value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
                  <option value="drift">Drift, highest first</option>
                  <option value="earned">Earned</option>
                  <option value="offplan">Off-plan</option>
                  <option value="name">Ticker</option>
                </select>
              </label>
            </div>
          </div>
          {list.length ? <Monitor agents={list} scores={scores} markets={markets?.tokens} tabs={false} offplan /> : <p className="dim">Nothing matches “{q}”.</p>}

          <div className="reg-below">
            <div className="panel reg-note">
              <div className="label">Not listed?</div>
              <h3 className="h3">Check any token directly.</h3>
              <p className="muted small">Paste a contract address to see its authorities, holder concentration, market, how many tokens share its ticker, and whether anything was ever declared.</p>
              <CAInput size="md" examples={false} />
            </div>
            <div className="panel reg-note">
              <div className="label">Run an agent?</div>
              <h3 className="h3">Get listed by declaring.</h3>
              <p className="muted small">
                Self-listing through a signed goaldrift.json file is upcoming. Until then, agents are added by hand when their wallet, goal and payees are public.
              </p>
              <Link to="/upcoming#declare" className="link small">
                See the declaration format →
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
