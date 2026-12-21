import type { VercelRequest, VercelResponse } from '@vercel/node';

/**
 * INSTAR, read two ways:
 *  1. the agent's own public feed (what it says it did), and
 *  2. Solana mainnet (what the chain says), used to check the feed.
 * Nothing here signs or sends.
 */

const FEED = 'https://instar.lamportrobotics.com/api/state';
const WALLET = 'HtZJ8d8YsAL4k1twhYHnvspSjt6KELTPN9zaC94pXBTE';
const CARD = '54L7eVEuAz7rpdAh27N4DVbKsLBU36nWjjso3tgnB1oK';
const USDC = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
const LAMPORT = 'D4CzGsZgusVj2K8R1its5H8WWdo9mazbDwBc6qvsmfun';
const RPCS = [process.env.SOLANA_RPC, 'https://api.mainnet-beta.solana.com', 'https://solana-rpc.publicnode.com'].filter(
  Boolean,
) as string[];

type Json = any; // eslint-disable-line @typescript-eslint/no-explicit-any

async function get(url: string, ms = 8000): Promise<Json> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctl.signal, headers: { accept: 'application/json', 'user-agent': 'goaldrift/1.0' } });
    if (!r.ok) throw new Error(`${new URL(url).host} answered ${r.status}`);
    return await r.json();
  } finally {
    clearTimeout(t);
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

let rpcUsed = '';
/**
 * Calls the first endpoint that answers. With needResult, an endpoint that answers null
 * (for example one without old history) does not count as an answer, and the next one is asked.
 */
async function rpc(method: string, params: unknown[], opts: { ms?: number; needResult?: boolean; endpoints?: string[] } = {}): Promise<Json> {
  const { ms = 7000, needResult = false, endpoints = RPCS } = opts;
  let last: unknown;
  for (const url of endpoints) {
    for (let attempt = 0; attempt < 2; attempt++) {
      const ctl = new AbortController();
      const t = setTimeout(() => ctl.abort(), ms);
      try {
        const r = await fetch(url, {
          method: 'POST',
          signal: ctl.signal,
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
        });
        if (r.status === 429 && attempt === 0) {
          await sleep(700);
          continue;
        }
        if (!r.ok) throw new Error(`${method}: ${r.status}`);
        const j = await r.json();
        if (j.error) throw new Error(`${method}: ${j.error.message ?? 'error'}`);
        if (needResult && (j.result == null)) throw new Error(`${method}: no record`);
        rpcUsed = new URL(url).host;
        return j.result;
      } catch (e) {
        last = e;
        break;
      } finally {
        clearTimeout(t);
      }
    }
  }
  if (needResult && last instanceof Error && /no record/.test(last.message)) return null;
  throw last instanceof Error ? last : new Error(`${method} failed`);
}


function deltas(tx: Json, mint: string) {
  const pre = new Map<string, number>();
  const post = new Map<string, number>();
  for (const b of tx?.meta?.preTokenBalances ?? []) if (b.mint === mint) pre.set(b.owner, (pre.get(b.owner) ?? 0) + Number(b.uiTokenAmount?.uiAmount ?? 0));
  for (const b of tx?.meta?.postTokenBalances ?? []) if (b.mint === mint) post.set(b.owner, (post.get(b.owner) ?? 0) + Number(b.uiTokenAmount?.uiAmount ?? 0));
  const owners = new Set([...pre.keys(), ...post.keys()]);
  return [...owners].map((o) => ({ owner: o, delta: (post.get(o) ?? 0) - (pre.get(o) ?? 0) }));
}

const short = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`;

export default async function handler(_req: VercelRequest, res: VercelResponse) {
  const errors: string[] = [];
  let feed: Json;
  try {
    feed = await get(FEED, 9000);
  } catch (e) {
    res.setHeader('Cache-Control', 's-maxage=15');
    return res.status(502).json({ error: `Instar's feed did not answer: ${(e as Error).message}` });
  }

  const w = feed.wallet ?? {};
  const ledger = (Array.isArray(w.ledger) ? w.ledger : [])
    .slice(0, 200)
    .map((r: Json) => ({ at: r.at, dir: r.dir, sol: Number(r.sol ?? 0), what: String(r.what ?? ''), tx: r.tx ?? undefined }));
  const orders = (Array.isArray(feed.asks) ? feed.asks : [])
    .filter((a: Json) => a.kind === 'purchase')
    .map((a: Json) => {
      let host: string | null = null;
      try {
        host = a.source_url ? new URL(a.source_url).host : null;
      } catch {
        host = null;
      }
      return { part: a.part ?? a.what, what: a.what, at: a.at, state: a.state, price_usd: a.price_usd ?? null, tx: a.tx ?? null, host };
    });
  const plan = (Array.isArray(feed.wishlist) ? feed.wishlist : []).map((x: Json) => ({
    part: x.part,
    price_usd: x.price_usd ?? null,
    status: x.status,
  }));

  let rate: number | null = null;
  try {
    const cb = await get('https://api.coinbase.com/v2/prices/SOL-USD/spot', 4000);
    rate = Number(cb?.data?.amount) || null;
  } catch {
    if (w.body_usd != null && w.body_sol && w.usdc != null) rate = (w.body_usd - w.usdc) / w.body_sol;
  }

  // Independent checks against mainnet.
  let chain: Json = null;
  try {
    const address = w.address ?? WALLET;
    const [bal, tokens] = await Promise.all([
      rpc('getBalance', [address, { commitment: 'confirmed' }]),
      rpc('getTokenAccountsByOwner', [address, { mint: USDC }, { encoding: 'jsonParsed', commitment: 'confirmed' }]),
    ]);
    const usdc = (tokens?.value ?? []).reduce(
      (s: number, a: Json) => s + Number(a?.account?.data?.parsed?.info?.tokenAmount?.uiAmount ?? 0),
      0,
    );
    const sigs: string[] = ledger.map((r: Json) => r.tx).filter(Boolean);
    const sigStatus: Record<string, 'found' | 'missing'> = {};
    let found = 0;
    let finalized = 0;
    let pending = [...sigs];
    for (const ep of RPCS) {
      if (!pending.length) break;
      try {
        const st = await rpc('getSignatureStatuses', [pending, { searchTransactionHistory: true }], { endpoints: [ep] });
        const still: string[] = [];
        pending.forEach((s, i) => {
          const v = st?.value?.[i];
          if (v && !v.err) {
            found++;
            sigStatus[s] = 'found';
            if (v.confirmationStatus === 'finalized') finalized++;
          } else still.push(s);
        });
        pending = still;
      } catch {
        /* try the next endpoint */
      }
    }
    pending.forEach((s) => (sigStatus[s] = 'missing'));

    const toCheck = ledger.filter((r: Json) => r.dir === 'out' && r.tx && /buyback|^paid/i.test(r.what)).slice(0, 10);
    const outflows: Json[] = [];
    for (const r of toCheck) {
      try {
        const tx = await rpc('getTransaction', [r.tx, { encoding: 'jsonParsed', maxSupportedTransactionVersion: 0, commitment: 'confirmed' }], { needResult: true });
        if (!tx) {
          outflows.push({ tx: r.tx, kind: /^paid/i.test(r.what) ? 'payee' : 'buyback', ok: null, detail: 'Not checked: no public RPC returned this transaction' });
        } else if (/^paid/i.test(r.what)) {
          const d = deltas(tx, USDC).filter((x) => x.owner !== address && x.delta > 0).sort((a, b) => b.delta - a.delta)[0];
          outflows.push({
            tx: r.tx,
            kind: 'payee',
            ok: d ? d.owner === CARD || (w.payees ?? []).some((p: Json) => p.address === d.owner) : null,
            detail: d ? `${d.delta.toLocaleString('en-US', { maximumFractionDigits: 2 })} USDC landed at ${short(d.owner)}` : 'No USDC transfer found in this transaction',
          });
        } else {
          const d = deltas(tx, LAMPORT);
          const mine = d.find((x) => x.owner === address);
          const any = d.some((x) => x.delta > 0);
          outflows.push({
            tx: r.tx,
            kind: 'buyback',
            ok: d.length ? any : false,
            detail: mine && mine.delta > 0
              ? `+${Math.round(mine.delta).toLocaleString('en-US')} LAMPORT into the agent wallet`
              : any
                ? 'LAMPORT bought in this transaction'
                : 'No LAMPORT moved in this transaction',
          });
        }
      } catch (e) {
        outflows.push({ tx: r.tx, kind: /^paid/i.test(r.what) ? 'payee' : 'buyback', ok: null, detail: `Not checked: ${(e as Error).message}` });
      }
      await sleep(250);
    }

    chain = {
      rpc: rpcUsed,
      checkedAt: new Date().toISOString(),
      balanceSol: Number(bal?.value ?? 0) / 1e9,
      usdc,
      signatures: { checked: sigs.length, found, finalized },
      sigStatus,
      outflows,
    };
  } catch (e) {
    errors.push(`Chain check unavailable: ${(e as Error).message}`);
  }

  res.setHeader('Cache-Control', 's-maxage=60, stale-while-revalidate=300');
  return res.status(200).json({
    source: 'live',
    fetchedAt: new Date().toISOString(),
    feedUrl: FEED,
    rate,
    stage: feed.stage ? { title: feed.stage.title, since: feed.stage.since } : null,
    wallet: {
      address: w.address ?? null,
      token: w.token ?? null,
      sol: w.sol ?? null,
      usdc: w.usdc ?? null,
      body_sol: w.body_sol ?? null,
      body_usd: w.body_usd ?? null,
      buyback_owed_sol: w.buyback_owed_sol ?? null,
      rewards_sol: w.rewards_sol ?? null,
      split: w.split ?? null,
      payees: w.payees ?? [],
      days: w.days ?? [],
    },
    ledger,
    ledgerTruncated: Array.isArray(w.ledger) && w.ledger.length >= 200,
    orders,
    plan,
    chain,
    errors,
  });
}
