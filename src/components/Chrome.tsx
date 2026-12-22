import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Logo, Mark } from './Logo';
import { CAInput } from './CAInput';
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
          {TOKEN.x && (
            <a href={TOKEN.x} className="hdr-x" target="_blank" rel="noopener noreferrer" aria-label="GOALDRIFT on X">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M18.9 2H22l-6.8 7.8L23.2 22h-6.3l-4.9-6.4L6.3 22H3.2l7.3-8.3L2.8 2h6.4l4.4 5.9L18.9 2zm-1.1 18h1.7L7.3 3.9H5.5L17.8 20z"/></svg>
            </a>
          )}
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
            {TOKEN.x && (
              <a href={TOKEN.x} target="_blank" rel="noopener noreferrer" className="link">
                @Goaldriftapp on X
              </a>
            )}
          </div>
        </nav>
      </div>
    </header>
  );
}

export function Footer() {
  const { pathname } = useLocation();
  const showCta = !pathname.startsWith('/investigate');
  return (
    <footer className="ftr2">
      {showCta && (
        <div className="wrap">
          <div className="cta2">
            <div className="cta2-copy">
              <h2>Check any AI coin before you buy it.</h2>
              <p>Paste a Solana contract address. You get its authorities, holders, market and copies, and a full Drift Score when the agent has declared a goal.</p>
            </div>
            <CAInput />
          </div>
        </div>
      )}
      <div className="wrap ftr2-grid">
        <div className="ftr2-brand">
          <Link to="/" className="brand" aria-label="GOALDRIFT home">
            <Mark size={22} />
            <span>GOALDRIFT</span>
          </Link>
          <p>Independent monitoring for AI agent tokens on Solana. We read what agents declare and what their wallets do, and publish the gap.</p>
          {TOKEN.ca && (
            <div className="ftr-ca">
              <span>CA</span> <CopyButton value={TOKEN.ca} full />
            </div>
          )}
          {TOKEN.x && (
            <a href={TOKEN.x} target="_blank" rel="noopener noreferrer" className="ftr2-x">
              Follow @Goaldriftapp on X
            </a>
          )}
        </div>
        <div>
          <h4>Product</h4>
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
          <h4>Data</h4>
          <ul>
            <li>Solana mainnet RPC</li>
            <li>DexScreener API</li>
            <li>Agents’ own public feeds</li>
          </ul>
        </div>
        <div>
          <h4>Read this</h4>
          <p className="ftr2-fine">
            A Drift Score compares an agent’s spending with its own declaration. It says nothing about price and is not financial advice. Demonstration agents are fictional and marked as such everywhere they appear.
          </p>
        </div>
      </div>
      <div className="wrap ftr2-base">
        <span>© 2026 GOALDRIFT</span>
        <span>Every number links to where it came from.</span>
      </div>
    </footer>
  );
}
