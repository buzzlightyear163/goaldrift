import type { VercelRequest, VercelResponse } from '@vercel/node';

/** Market data for up to 30 Solana mints, best pair per mint, from DexScreener. */

type Json = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const B58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const mints = String(req.query.mints ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter((s) => B58.test(s))
    .slice(0, 30);
  if (!mints.length) return res.status(400).json({ error: 'Pass ?mints=<address>[,<address>]' });

  try {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 8000);
    const r = await fetch(`https://api.dexscreener.com/tokens/v1/solana/${mints.join(',')}`, {
      signal: ctl.signal,
      headers: { accept: 'application/json' },
    });
    clearTimeout(t);
    if (!r.ok) throw new Error(`DexScreener answered ${r.status}`);
    const pairs: Json[] = await r.json();
    const out: Record<string, Json> = {};
    for (const m of mints) {
      const mine = (Array.isArray(pairs) ? pairs : []).filter((p) => p?.baseToken?.address === m);
      if (!mine.length) {
        out[m] = null;
        continue;
      }
      const best = mine.sort((a, b) => (b?.liquidity?.usd ?? 0) - (a?.liquidity?.usd ?? 0))[0];
      out[m] = {
        name: best.baseToken?.name,
        symbol: best.baseToken?.symbol,
        priceUsd: Number(best.priceUsd ?? 0) || null,
        marketCap: best.marketCap ?? best.fdv ?? null,
        liquidityUsd: mine.reduce((s, p) => s + (p?.liquidity?.usd ?? 0), 0),
        volume24: mine.reduce((s, p) => s + (p?.volume?.h24 ?? 0), 0),
        change24: best.priceChange?.h24 ?? null,
        pairAddress: best.pairAddress,
        dexId: best.dexId,
        url: best.url,
        pairs: mine.length,
        pairCreatedAt: Math.min(...mine.map((p) => p.pairCreatedAt ?? Infinity)),
        imageUrl: best.info?.imageUrl ?? null,
      };
    }
    res.setHeader('Cache-Control', 's-maxage=30, stale-while-revalidate=120');
    return res.status(200).json({ fetchedAt: new Date().toISOString(), source: 'dexscreener', tokens: out });
  } catch (e) {
    res.setHeader('Cache-Control', 's-maxage=10');
    return res.status(502).json({ error: (e as Error).message });
  }
}
