import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CAInput, EXAMPLES } from '../components/CAInput';
import { fetchToken, type TokenReport } from '../lib/api';
import { useAgents } from '../lib/agents';
import { KNOWN_MINTS } from '../data/registry';
import { TOKEN } from '../data/token';
import { isSolanaAddress, fmtNum, fmtPct, fmtUsd, short, fmtDay, solscanAccount } from '../lib/format';
import { CopyButton, Ext, ScoreBlock, ModeChip } from '../components/ui';
import { INSTAR } from '../lib/instar';

export default function Investigate() {
  const { ca = '' } = useParams();
  const { agents, scores } = useAgents();
  const [rep, setRep] = useState<TokenReport | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const valid = isSolanaAddress(ca);

  useEffect(() => {
    setRep(null);
    setErr(null);
    if (!valid) return;
    let live = true;
    setLoading(true);
    fetchToken(ca)
      .then((r) => live && setRep(r))
      .catch((e: Error) => live && setErr(e.message))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [ca, valid]);

  const trackedSlug = KNOWN_MINTS[ca];
  const tracked = trackedSlug ? agents.find((a) => a.slug === trackedSlug) : undefined;
  const walletOf = agents.find((a) => a.wallet === ca);
  const sym = rep?.symbol?.toUpperCase();
  const lookalike = !tracked && sym ? agents.find((a) => a.ticker === sym && a.mint && a.mint !== ca) : undefined;

  return (
    <>
      <section className="page-head">
        <div className="wrap">
          <div className="wpt">Investigate</div>
          <h1 className="display page-title">{ca ? 'Investigation' : 'Paste a contract address'}</h1>
          <div className="inv-input">
            <CAInput key={ca} initial={ca} size="md" />
          </div>
        </div>
      </section>

      <section className="section-tight">
        <div className="wrap">
          {!ca && <Intro />}
          {ca && !valid && (
            <div className="panel inv-msg">
              <span className="chip snapshot">Not an address</span>
              <p>“{ca}” is not a Solana address. Addresses are 32–44 base58 characters (no 0, O, I or l).</p>
            </div>
          )}

          {valid && ca === TOKEN.ca && (
            <div className="panel inv-own">
              <span className="chip live">${TOKEN.ticker}</span>
              <p>
                This is GOALDRIFT’s own token. It is the monitor, not an AI agent, so it has no declared goal and no Drift Score. The checks below still run on it like on any other CA.
              </p>
            </div>
          )}
          {valid && (
            <div className="inv">
              <div className="inv-id panel">
                <div>
                  <div className="label">Address</div>
                  <div className="inv-ca">
                    <CopyButton value={ca} full />
                  </div>
                </div>
                <div className="inv-id-r">
                  {rep?.name && (
                    <div>
                      <div className="label">Token</div>
                      <div className="h3">
                        {rep.name} {rep.symbol && <span className="dim">${rep.symbol}</span>}
                      </div>
                    </div>
                  )}
                  <div className="inv-links small">
                    <Ext href={`https://solscan.io/${rep?.kind === 'mint' || !rep ? 'token' : 'account'}/${ca}`}>Solscan</Ext>
                    <Ext href={`https://dexscreener.com/solana/${ca}`}>DexScreener</Ext>
                  </div>
                </div>
              </div>

              {/* verdict */}
              {tracked ? (
                <Link to={`/agent/${tracked.slug}`} className="inv-verdict panel tracked">
                  <div>
                    <div className="label">In the registry</div>
                    <div className="h3">
                      {tracked.ticker} · {tracked.declaration.goalShort}
                    </div>
                    <p className="small muted">{tracked.mode === 'unscored' ? 'Listed, unscored: nothing declared to measure against.' : `Declared wallet ${short(tracked.wallet)}, scored with method v1.0.`}</p>
                  </div>
                  <div className="inv-verdict-r">
                    <ScoreBlock score={scores[tracked.slug].score} band={scores[tracked.slug].band} size="lg" />
                    <span className="link small">Open dossier →</span>
                  </div>
                </Link>
              ) : walletOf ? (
                <Link to={`/agent/${walletOf.slug}`} className="inv-verdict panel tracked">
                  <div>
                    <div className="label">This is an agent wallet</div>
                    <div className="h3">{walletOf.ticker}’s declared wallet</div>
                  </div>
                  <span className="link small">Open dossier →</span>
                </Link>
              ) : (
                <div className={`inv-verdict panel ${lookalike ? 'warn' : ''}`}>
                  <div>
                    {lookalike ? (
                      <>
                        <div className="label red">Not the tracked {lookalike.ticker}</div>
                        <div className="h3">This token shares the ticker ${sym}, but it is not the {lookalike.ticker} GOALDRIFT tracks.</div>
                        <p className="small muted">
                          The tracked {lookalike.ticker} is <Link to={`/investigate/${lookalike.mint}`} className="link mono">{short(lookalike.mint, 6)}</Link>. A copy inherits the name, not the agent, its wallet or its promises.
                        </p>
                      </>
                    ) : (
                      <>
                        <div className="label">No declaration on file</div>
                        <div className="h3">Unscored. Nothing was promised to GOALDRIFT’s knowledge.</div>
                        <p className="small muted">
                          A Drift Score needs a declared wallet and goal. Below is what can be read without one: who controls the token, how concentrated it is, and how many others wear its name.
                        </p>
                      </>
                    )}
                  </div>
                  <ScoreBlock score={null} band={{ id: 'unscored', label: 'Unscored', color: 'var(--ink-3)' }} size="lg" />
                </div>
              )}

              {loading && <div className="panel inv-msg label">Reading Solana mainnet and DexScreener…</div>}
              {err && (
                <div className="panel inv-msg">
                  <span className="chip snapshot">
                    <span className="dot" />
                    Service not reachable
                  </span>
                  <p className="muted">
                    {err}. The investigation reads Solana mainnet and DexScreener through GOALDRIFT’s data service, which runs on the deployed site. Registry matches above still work offline.
                  </p>
                </div>
              )}

              {rep && <Report rep={rep} />}
            </div>
          )}
        </div>
      </section>
    </>
  );
}

function Report({ rep }: { rep: TokenReport }) {
  const m = rep.mint;
  const mk = rep.market;
  const ns = rep.namesakes;
  const h = rep.holders;
  if (rep.kind !== 'mint') {
    return (
      <div className="panel inv-msg">
        <span className="chip">{rep.kind === 'wallet' ? 'Wallet' : rep.kind === 'missing' ? 'No account' : rep.kind}</span>
        <p className="muted">
          {rep.kind === 'wallet'
            ? 'This is a wallet, not a token. If it belongs to an agent, its token’s mint is what to paste here.'
            : rep.kind === 'missing'
              ? 'No account exists at this address on mainnet.'
              : 'This address is not a token mint.'}{' '}
          <Ext href={solscanAccount(rep.ca)}>Open on Solscan</Ext>
        </p>
      </div>
    );
  }
  return (
    <div className="inv-grid">
      <div className="panel inv-card">
        <div className="label">Control</div>
        <ul className="facts">
          <Fact k="Program" v={m?.program ?? '—'} />
          <Fact k="Supply" v={m ? fmtNum(m.supply, 0) : '—'} />
          <Fact
            k="Mint authority"
            v={m?.mintAuthority ? <span className="amber">Active · {short(m.mintAuthority)}</span> : <span className="green">Revoked</span>}
            note={m?.mintAuthority ? 'Someone can still create new tokens.' : 'Nobody can mint more.'}
          />
          <Fact
            k="Freeze authority"
            v={m?.freezeAuthority ? <span className="amber">Active · {short(m.freezeAuthority)}</span> : <span className="green">Revoked</span>}
            note={m?.freezeAuthority ? 'Someone can freeze holders’ tokens.' : 'Nobody can freeze holders.'}
          />
          {m?.transferFee != null && <Fact k="Transfer fee" v={`${(m.transferFee / 100).toFixed(2)}%`} />}
          {m && m.extensions.length > 0 && <Fact k="Extensions" v={m.extensions.join(', ')} />}
        </ul>
      </div>

      <div className="panel inv-card">
        <div className="label">Market · DexScreener</div>
        {mk ? (
          <ul className="facts">
            <Fact k="Price" v={mk.priceUsd != null ? `$${mk.priceUsd < 0.01 ? mk.priceUsd.toPrecision(3) : fmtNum(mk.priceUsd, 4)}` : '—'} />
            <Fact k="Market cap" v={fmtUsd(mk.marketCap, { compact: true })} />
            <Fact
              k="Liquidity"
              v={<span className={mk.liquidityUsd < 1000 ? 'amber' : ''}>{fmtUsd(mk.liquidityUsd, { compact: true })}</span>}
              note={mk.liquidityUsd < 1000 && (mk.marketCap ?? 0) > 100000 ? 'Market cap far above liquidity: the number is not tradable.' : undefined}
            />
            <Fact k="Volume 24h" v={fmtUsd(mk.volume24, { compact: true })} />
            <Fact k="First pair" v={isFinite(mk.pairCreatedAt) ? fmtDay(new Date(mk.pairCreatedAt).toISOString()) : '—'} />
            <Fact
              k="Links"
              v={
                mk.websites.length || mk.socials.length ? (
                  <span className="inv-ws">
                    {mk.websites.slice(0, 2).map((w) => (
                      <Ext key={w} href={w}>
                        {w.replace(/^https?:\/\//, '').replace(/\/$/, '')}
                      </Ext>
                    ))}
                    {mk.socials.slice(0, 2).map((s) => (
                      <Ext key={s.url} href={s.url}>
                        {s.type}
                      </Ext>
                    ))}
                  </span>
                ) : (
                  <span className="dim">none listed</span>
                )
              }
            />
          </ul>
        ) : (
          <p className="dim small">No trading pair found on DexScreener.</p>
        )}
        <p className="dim small">Price never enters a Drift Score.</p>
      </div>

      <div className="panel inv-card">
        <div className="label">Holders · top 10 accounts</div>
        {h ? (
          <>
            <div className="conc">
              <div className="conc-n num">{fmtPct(h.top10Share, 1)}</div>
              <div className="conc-bar">
                <div style={{ width: `${Math.min(100, (h.top10Share ?? 0) * 100)}%` }} />
              </div>
            </div>
            <ol className="holders mono small">
              {h.top.map((t) => (
                <li key={t.account}>
                  <Ext href={solscanAccount(t.account)}>{short(t.account, 4)}</Ext>
                  <span className="num">{fmtPct(t.share, 2)}</span>
                </li>
              ))}
            </ol>
            <p className="dim small">Token accounts, not people. Pools and bonding curves are included and often hold the most.</p>
          </>
        ) : (
          <p className="dim small">Free public Solana RPCs refuse holder lookups. This fills in once a private RPC is set as SOLANA_RPC.</p>
        )}
      </div>

      <div className="panel inv-card">
        <div className="label">Same ticker</div>
        {ns ? (
          <>
            <div className="h3">
              {ns.count} token{ns.count === 1 ? '' : 's'} use ${ns.symbol}
            </div>
            <p className="small muted">
              This one ranks #{ns.rankByLiquidity} by liquidity and #{ns.rankByAge} by age.
            </p>
            <ol className="namesakes mono small">
              {ns.top.map((t) => (
                <li key={t.mint} className={t.mint === rep.ca ? 'me' : ''}>
                  <Link to={`/investigate/${t.mint}`} className="link">
                    {short(t.mint, 4)}
                  </Link>
                  <span className="num">{fmtUsd(t.liquidityUsd, { compact: true })} liq</span>
                  <span className="dim">{t.createdAt ? fmtDay(new Date(t.createdAt).toISOString()) : '—'}</span>
                  {t.mint === rep.ca && <span className="magenta">this</span>}
                </li>
              ))}
            </ol>
            <p className="dim small">{ns.note}</p>
          </>
        ) : (
          <p className="dim small">No ticker to compare.</p>
        )}
      </div>

      {rep.errors.filter((e) => !/getTokenLargestAccounts/.test(e)).length > 0 && (
        <div className="inv-errs mono small dim">
          {rep.errors.filter((e) => !/getTokenLargestAccounts/.test(e)).map((e) => (
            <div key={e}>{e}</div>
          ))}
        </div>
      )}
    </div>
  );
}

function Fact({ k, v, note }: { k: string; v: React.ReactNode; note?: string }) {
  return (
    <li>
      <span className="dim small">{k}</span>
      <span className="mono small">{v}</span>
      {note && <span className="facts-note dim small">{note}</span>}
    </li>
  );
}

function Intro() {
  const { agents } = useAgents();
  const instar = agents.find((a) => a.slug === 'instar')!;
  return (
    <div className="inv-intro">
      <div className="inv-intro-list">
        {[
          ['Registry match', 'If the token belongs to a tracked agent, you get its Drift Score and dossier.'],
          ['Copy check', 'Copies of tracked agents are flagged, with a link to the real one. INSTAR alone has more than a dozen.'],
          ['Control', 'Whether anyone can still mint or freeze, read from the mint account itself.'],
          ['Concentration', 'How much the ten largest token accounts hold.'],
          ['Market', 'Price, liquidity and volume, with a warning when market cap far exceeds liquidity.'],
        ].map(([h, p], i) => (
          <div key={h} className="inv-intro-i">
            <span className="mono magenta small">0{i + 1}</span>
            <div>
              <div className="h3">{h}</div>
              <p className="muted small">{p}</p>
            </div>
          </div>
        ))}
      </div>
      <div className="panel inv-intro-ex">
        <div className="label">Examples</div>
        {EXAMPLES.map((x) => (
          <Link key={x.ca} to={`/investigate/${x.ca}`} className="inv-ex">
            <span>{x.label}</span>
            <span className="mono small dim">{short(x.ca, 6)}</span>
          </Link>
        ))}
        <div className="inv-ex-note small dim">
          The real INSTAR is <span className="mono">{short(INSTAR.mint, 6)}</span>. <ModeChip mode={instar.mode} />
        </div>
      </div>
    </div>
  );
}
