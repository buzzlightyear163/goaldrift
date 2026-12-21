import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { DriftWord, Logo } from './Logo';
import { useInstarFeed } from '../lib/api';
import { ago } from '../lib/format';
import { METHOD_VERSION } from '../lib/drift';
import { TOKEN } from '../data/token';
import { CopyButton } from './ui';

export function FeedPill() {
  const { feed, loading } = useInstarFeed();
  const [, tick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => tick((x) => x + 1), 5000);
    return () => clearInterval(id);
  }, []);
  if (loading) return <span className="chip">Connecting</span>;
  const live = feed.source === 'live';
  return (
    <Link to="/agent/instar" className={`chip ${live ? 'live' : 'snapshot'}`} title={live ? 'INSTAR feed read live and checked against Solana mainnet' : 'Live data unavailable here: showing the labelled snapshot'}>
      <span className="dot" />
      {live ? `INSTAR live · ${ago(feed.fetchedAt)}` : 'INSTAR snapshot'}
    </Link>
  );
}

const NAV = [
  { to: '/registry', label: 'Registry' },
  { to: '/investigate', label: 'Investigate' },
  { to: '/method', label: 'Method' },
  { to: '/upcoming', label: 'Upcoming' },
];

export function Header() {
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  useEffect(() => setOpen(false), [loc.pathname]);
  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
  }, [open]);
  return (
    <header className={`hdr ${open ? 'open' : ''}`}>
      <div className="wrap hdr-in">
        <Link to="/" className="hdr-logo" aria-label="GOALDRIFT home">
          <Logo />
        </Link>
        <nav className="hdr-nav" aria-label="Main">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} className={({ isActive }) => (isActive ? 'on' : '')}>
              {n.label}
            </NavLink>
          ))}
        </nav>
        <div className="hdr-right">
          <FeedPill />
          <Link to="/investigate" className="btn btn-solid btn-sm hdr-cta">
            Paste a CA
          </Link>
          <button className="hdr-burger" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} onClick={() => setOpen((v) => !v)}>
            <span />
            <span />
          </button>
        </div>
      </div>
      <div className="hdr-sheet" hidden={!open}>
        <nav className="wrap">
          {[{ to: '/', label: 'Overview' }, ...NAV].map((n, i) => (
            <NavLink key={n.to} to={n.to} end className={({ isActive }) => (isActive ? 'on' : '')}>
              <span className="label">0{i}</span>
              {n.label}
            </NavLink>
          ))}
          <div className="hdr-sheet-foot">
            <FeedPill />
          </div>
        </nav>
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="ftr">
      <div className="wrap">
        <div className="ftr-word">
          <DriftWord />
        </div>
        <div className="ftr-grid">
          <div>
            <div className="label">GOALDRIFT{TOKEN.ticker ? ` · $${TOKEN.ticker}` : ''}</div>
            <p className="muted">
              Independent monitoring for AI agent tokens on Solana. We read what agents declare and what their wallets do, and publish the gap.
            </p>
            {TOKEN.ca && (
              <div className="ftr-ca">
                <span className="label">CA</span> <CopyButton value={TOKEN.ca} full />
              </div>
            )}
          </div>
          <div>
            <div className="label">Product</div>
            <ul>
              <li>
                <Link to="/registry">Registry</Link>
              </li>
              <li>
                <Link to="/investigate">Investigate a CA</Link>
              </li>
              <li>
                <Link to="/method">Drift Score method v{METHOD_VERSION}</Link>
              </li>
              <li>
                <Link to="/upcoming">Alerts &amp; badges</Link>
              </li>
            </ul>
          </div>
          <div>
            <div className="label">Data</div>
            <ul>
              <li>Solana mainnet RPC</li>
              <li>DexScreener API</li>
              <li>Agents’ own public feeds</li>
              {TOKEN.x && (
                <li>
                  <a href={TOKEN.x} target="_blank" rel="noopener noreferrer">
                    X
                  </a>
                </li>
              )}
            </ul>
          </div>
          <div>
            <div className="label">Read this</div>
            <p className="dim small">
              A Drift Score compares an agent’s spending with its own declaration. It says nothing about price and is not financial advice. Demonstration agents are fictional and marked as such everywhere they appear.
            </p>
          </div>
        </div>
        <div className="ftr-base label">
          <span>© 2026 GOALDRIFT</span>
          <span>Every number links to where it came from.</span>
        </div>
      </div>
    </footer>
  );
}
