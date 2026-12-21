import type { VercelRequest, VercelResponse } from '@vercel/node';

/**
 * Investigate any Solana address: is it a token mint, who controls it, how concentrated is it,
 * what does the market say, and how many other tokens wear the same ticker.
 */

type Json = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const B58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const RPCS = [process.env.SOLANA_RPC, 'https://api.mainnet-beta.solana.com', 'https://solana-rpc.publicnode.com'].filter(
  Boolean,
) as string[];
const TOKEN = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA';
const TOKEN22 = 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PQnBsNz6nk2zoDQ';

async function get(url: string, ms = 8000): Promise<Json> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctl.signal, headers: { accept: 'application/json' } });
    if (!r.ok) throw new Error(`${new URL(url).host} answered ${r.status}`);
    return await r.json();
  } finally {
    clearTimeout(t);
  }
}

async function rpc(method: string, params: unknown[], ms = 7000): Promise<Json> {
  let last: unknown;
  for (const url of RPCS) {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), ms);
    try {
      const r = await fetch(url, {
        method: 'POST',
        signal: ctl.signal,
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
      });
      if (!r.ok) throw new Error(`${method}: ${r.status}`);
      const j = await r.json();
      if (j.error) throw new Error(`${method}: ${j.error.message ?? 'error'}`);
      return j.result;
    } catch (e) {
      last = e;
    } finally {
      clearTimeout(t);
    }
  }
  throw last instanceof Error ? last : new Error(`${method} failed`);
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const ca = String(req.query.ca ?? '').trim();
  if (!B58.test(ca)) return res.status(400).json({ error: 'That is not a Solana address (base58, 32–44 characters).' });

  const errors: string[] = [];
  const [acc, dex] = await Promise.allSettled([
    rpc('getAccountInfo', [ca, { encoding: 'jsonParsed', commitment: 'confirmed' }]),
    get(`https://api.dexscreener.com/tokens/v1/solana/${ca}`),
  ]);

  let kind: 'mint' | 'wallet' | 'program' | 'other' | 'missing' | 'unknown' = 'unknown';
  let mint: Json = null;
  let account: Json = null;
  if (acc.status === 'fulfilled') {
    const raw = acc.value?.value;
    if (raw) account = { owner: raw.owner, executable: !!raw.executable, encoding: Array.isArray(raw.data) ? raw.data[1] : raw.data?.program ?? typeof raw.data, parsedType: raw.data?.parsed?.type ?? null };
    const v = acc.value?.value;
    if (!v) kind = 'missing';
    else if ((v.owner === TOKEN || v.owner === TOKEN22) && v.data?.parsed?.type === 'mint') {
      kind = 'mint';
      const info = v.data.parsed.info;
      const exts: Json[] = info.extensions ?? [];
      mint = {
        program: v.owner === TOKEN22 ? 'Token-2022' : 'SPL Token',
        decimals: info.decimals,
        supply: Number(info.supply) / 10 ** info.decimals,
        mintAuthority: info.mintAuthority ?? null,
        freezeAuthority: info.freezeAuthority ?? null,
        extensions: exts.map((e) => e.extension),
        transferFee: exts.find((e) => e.extension === 'transferFeeConfig')?.state?.newerTransferFee?.transferFeeBasisPoints ?? null,
      };
    } else if (v.executable) kind = 'program';
    else if (v.owner === '11111111111111111111111111111111') kind = 'wallet';
    else kind = 'other';
  } else errors.push(`Chain lookup failed: ${(acc.reason as Error)?.message ?? 'unknown'}`);

  let holders: Json = null;
  if (kind === 'mint') {
    try {
      const top = await rpc('getTokenLargestAccounts', [ca, { commitment: 'confirmed' }]);
      const rows: Json[] = (top?.value ?? []).slice(0, 10);
      const supply = mint.supply || 0;
      holders = {
        top: rows.map((r) => ({ account: r.address, amount: Number(r.uiAmount ?? 0), share: supply ? Number(r.uiAmount ?? 0) / supply : null })),
        top10Share: supply ? rows.reduce((s, r) => s + Number(r.uiAmount ?? 0), 0) / supply : null,
      };
    } catch (e) {
      errors.push(`Holder lookup failed: ${(e as Error).message}`);
    }
  }

  let market: Json = null;
  let symbol: string | null = null;
  let name: string | null = null;
  if (dex.status === 'fulfilled' && Array.isArray(dex.value) && dex.value.length) {
    const pairs: Json[] = dex.value.filter((p) => p?.baseToken?.address === ca);
    const list = pairs.length ? pairs : dex.value;
    const best = [...list].sort((a, b) => (b?.liquidity?.usd ?? 0) - (a?.liquidity?.usd ?? 0))[0];
    symbol = best.baseToken?.symbol ?? null;
    name = best.baseToken?.name ?? null;
    market = {
      priceUsd: Number(best.priceUsd ?? 0) || null,
      marketCap: best.marketCap ?? best.fdv ?? null,
      liquidityUsd: list.reduce((s, p) => s + (p?.liquidity?.usd ?? 0), 0),
      volume24: list.reduce((s, p) => s + (p?.volume?.h24 ?? 0), 0),
      change24: best.priceChange?.h24 ?? null,
      pairs: list.length,
      dexId: best.dexId,
      url: best.url,
      pairCreatedAt: Math.min(...list.map((p) => p.pairCreatedAt ?? Infinity)),
      websites: (best.info?.websites ?? []).map((x: Json) => x.url),
      socials: (best.info?.socials ?? []).map((x: Json) => ({ type: x.type, url: x.url })),
      imageUrl: best.info?.imageUrl ?? null,
    };
  } else if (dex.status === 'rejected') errors.push(`Market lookup failed: ${(dex.reason as Error)?.message ?? 'unknown'}`);

  let namesakes: Json = null;
  if (symbol) {
    try {
      const s = await get(`https://api.dexscreener.com/latest/dex/search?q=${encodeURIComponent(symbol)}`);
      const by = new Map<string, Json>();
      for (const p of s?.pairs ?? []) {
        if (p.chainId !== 'solana') continue;
        if (String(p.baseToken?.symbol ?? '').toLowerCase() !== symbol.toLowerCase()) continue;
        const a = p.baseToken.address;
        const cur = by.get(a) ?? { mint: a, name: p.baseToken.name, liquidityUsd: 0, marketCap: null, createdAt: Infinity, hasSite: false };
        cur.liquidityUsd += p.liquidity?.usd ?? 0;
        cur.marketCap = cur.marketCap ?? p.marketCap ?? null;
        cur.createdAt = Math.min(cur.createdAt, p.pairCreatedAt ?? Infinity);
        cur.hasSite = cur.hasSite || !!(p.info?.websites?.length);
        by.set(a, cur);
      }
      if (!by.has(ca) && market) by.set(ca, { mint: ca, name, liquidityUsd: market.liquidityUsd, marketCap: market.marketCap, createdAt: market.pairCreatedAt, hasSite: !!market.websites.length });
      const list = [...by.values()].sort((a, b) => b.liquidityUsd - a.liquidityUsd);
      const byAge = [...list].sort((a, b) => a.createdAt - b.createdAt);
      namesakes = {
        symbol,
        count: list.length,
        rankByLiquidity: list.findIndex((x) => x.mint === ca) + 1,
        rankByAge: byAge.findIndex((x) => x.mint === ca) + 1,
        top: list.slice(0, 8).map((x) => ({ ...x, createdAt: isFinite(x.createdAt) ? x.createdAt : null })),
        note: 'DexScreener search returns at most 30 pairs; counts are a floor.',
      };
    } catch (e) {
      errors.push(`Namesake search failed: ${(e as Error).message}`);
    }
  }

  res.setHeader('Cache-Control', 's-maxage=30, stale-while-revalidate=120');
  return res.status(200).json({ ca, fetchedAt: new Date().toISOString(), kind, account, name, symbol, mint, holders, market, namesakes, errors });
}
