import type { VercelRequest, VercelResponse } from '@vercel/node';

/** Every Solana token wearing a narrative's name, e.g. ?q=DAUGHTER,EIM1 */

type Json = any; // eslint-disable-line @typescript-eslint/no-explicit-any

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const terms = String(req.query.q ?? 'DAUGHTER')
    .split(',')
    .map((s) => s.trim())
    .filter((s) => /^[\w$ -]{2,24}$/.test(s))
    .slice(0, 4);
  if (!terms.length) return res.status(400).json({ error: 'Pass ?q=<name>[,<name>]' });
  try {
    const results = await Promise.all(
      terms.map(async (q) => {
        const ctl = new AbortController();
        const t = setTimeout(() => ctl.abort(), 8000);
        const r = await fetch(`https://api.dexscreener.com/latest/dex/search?q=${encodeURIComponent(q)}`, { signal: ctl.signal });
        clearTimeout(t);
        if (!r.ok) throw new Error(`DexScreener answered ${r.status}`);
        return (await r.json())?.pairs ?? [];
      }),
    );
    const want = terms.map((t) => t.toLowerCase());
    const by = new Map<string, Json>();
    for (const p of results.flat()) {
      if (p.chainId !== 'solana') continue;
      const sym = String(p.baseToken?.symbol ?? '').toLowerCase();
      const nm = String(p.baseToken?.name ?? '').toLowerCase();
      if (!want.some((w) => sym.includes(w) || nm.includes(w))) continue;
      const a = p.baseToken.address;
      const cur =
        by.get(a) ??
        { mint: a, name: p.baseToken.name, symbol: p.baseToken.symbol, liquidityUsd: 0, volume24: 0, marketCap: null, createdAt: Infinity, hasInfo: false, url: p.url };
      cur.liquidityUsd += p.liquidity?.usd ?? 0;
      cur.volume24 += p.volume?.h24 ?? 0;
      cur.marketCap = cur.marketCap ?? p.marketCap ?? p.fdv ?? null;
      cur.createdAt = Math.min(cur.createdAt, p.pairCreatedAt ?? Infinity);
      cur.hasInfo = cur.hasInfo || !!(p.info?.websites?.length || p.info?.socials?.length);
      by.set(a, cur);
    }
    const tokens = [...by.values()]
      .map((x) => ({ ...x, createdAt: isFinite(x.createdAt) ? x.createdAt : null }))
      .sort((a, b) => b.volume24 - a.volume24);
    res.setHeader('Cache-Control', 's-maxage=120, stale-while-revalidate=600');
    return res.status(200).json({
      fetchedAt: new Date().toISOString(),
      terms,
      count: tokens.length,
      thin: tokens.filter((t) => t.liquidityUsd < 1000).length,
      withInfo: tokens.filter((t) => t.hasInfo).length,
      tokens,
      note: 'DexScreener search returns at most 30 pairs per term; counts are a floor.',
    });
  } catch (e) {
    res.setHeader('Cache-Control', 's-maxage=10');
    return res.status(502).json({ error: (e as Error).message });
  }
}
