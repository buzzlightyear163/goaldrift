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
/** INSTAR's USDC associated token account (derived from WALLET + USDC), for when owner lookups are refused. */
const USDC_ATA = '2zvMwmfhsRbFxGJrren5yWPKnekvxiu7hzx98r68d3uF';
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
  const ratePromise = get('https://api.coinbase.com/v2/prices/SOL-USD/spot', 4000).catch(() => null);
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

  const cb = await ratePromise;
  let rate: number | null = Number(cb?.data?.amount) || null;
  if (!rate && w.body_usd != null && w.body_sol && w.usdc != null) rate = (w.body_usd - w.usdc) / w.body_sol;

  // Independent checks against mainnet.
  let chain: Json = null;
  try {
    const address = w.address ?? WALLET;
    const sigs: string[] = ledger.map((r: Json) => r.tx).filter(Boolean);
    const [bal, tokens, ...histories] = await Promise.all([
      rpc('getBalance', [address, { commitment: 'confirmed' }]),
      // Some public RPCs refuse owner lookups (403). Fall back to the known token account, and never let USDC sink the whole check.
      rpc('getTokenAccountsByOwner', [address, { mint: USDC }, { encoding: 'jsonParsed', commitment: 'confirmed' }]).catch(async () => {
        if (address !== WALLET) return null;
        const b = await rpc('getTokenAccountBalance', [USDC_ATA, { commitment: 'confirmed' }]).catch(() => null);
        return b ? { value: [{ account: { data: { parsed: { info: { tokenAmount: { uiAmount: b?.value?.uiAmount ?? 0 } } } } } }] } : null;
      }),
      ...RPCS.map((ep) => rpc('getSignaturesForAddress', [address, { limit: 1000 }], { endpoints: [ep] }).catch(() => [])),
    ]);
    const usdc =
      tokens == null
        ? null
        : (tokens?.value ?? []).reduce((s: number, a: Json) => s + Number(a?.account?.data?.parsed?.info?.tokenAmount?.uiAmount ?? 0), 0);

    // Signatures: first the wallet's own history (proves each one touched this wallet), then a status lookup for the rest.
    const sigStatus: Record<string, 'found' | 'missing'> = {};
    const fin = new Set<string>();
    const seen = new Set<string>();
    for (const h of histories as Json[][]) {
      for (const x of Array.isArray(h) ? h : []) {
        if (x?.err) continue;
        seen.add(x.signature);
        if (x.confirmationStatus === 'finalized') fin.add(x.signature);
      }
    }
    const addHistory = (h: Json) => {
      for (const x of Array.isArray(h) ? h : []) {
        if (x?.err) continue;
        seen.add(x.signature);
        if (x.confirmationStatus === 'finalized') fin.add(x.signature);
      }
    };
    if (sigs.length && sigs.filter((x) => seen.has(x)).length < sigs.length * 0.95) {
      // Public RPCs refuse bursts. One calmer retry on each endpoint before falling back to status lookups.
      for (const ep of RPCS) {
        await sleep(900);
        addHistory(await rpc('getSignaturesForAddress', [address, { limit: 1000 }], { endpoints: [ep] }).catch(() => []));
        if (sigs.filter((x) => seen.has(x)).length >= sigs.length * 0.95) break;
      }
    }
    let pending = sigs.filter((x) => !seen.has(x));
    // A lookup that answered "no such signature" is different from one that was refused.
    const answeredMissing = new Set<string>();
    for (const ep of RPCS) {
      if (!pending.length) break;
      const still: string[] = [];
      for (let i = 0; i < pending.length; i += 50) {
        const chunk = pending.slice(i, i + 50);
        try {
          const st = await rpc('getSignatureStatuses', [chunk, { searchTransactionHistory: true }], { endpoints: [ep] });
          chunk.forEach((x, j) => {
            const v = st?.value?.[j];
            if (v && !v.err) {
              seen.add(x);
              if (v.confirmationStatus === 'finalized') fin.add(x);
            } else {
              if (ep.includes('mainnet-beta')) answeredMissing.add(x);
              still.push(x);
            }
          });
        } catch {
          still.push(...chunk);
        }
      }
      pending = still;
    }
    let found = 0;
    let finalized = 0;
    let missing = 0;
    for (const x of sigs) {
      if (seen.has(x)) {
        sigStatus[x] = 'found';
        found++;
        if (fin.has(x)) finalized++;
      } else if (answeredMissing.has(x)) {
        sigStatus[x] = 'missing';
        missing++;
      } else sigStatus[x] = 'unchecked' as 'missing';
    }

    // Open the most recent payments and buybacks to see where the money landed.
    const toCheck = ledger.filter((r: Json) => r.dir === 'out' && r.tx && /buyback|^paid/i.test(r.what)).slice(0, 12);
    const checkOne = async (r: Json): Promise<Json> => {
      const kind = /^paid/i.test(r.what) ? 'payee' : 'buyback';
      try {
        const tx = await rpc('getTransaction', [r.tx, { encoding: 'jsonParsed', maxSupportedTransactionVersion: 0, commitment: 'confirmed' }], { needResult: true });
        if (!tx) return { tx: r.tx, kind, ok: null, detail: 'Not checked: no public RPC returned this transaction' };
        if (kind === 'payee') {
          const d = deltas(tx, USDC).filter((x) => x.owner !== address && x.delta > 0).sort((a, b) => b.delta - a.delta)[0];
          return {
            tx: r.tx,
            kind,
            ok: d ? d.owner === CARD || (w.payees ?? []).some((p: Json) => p.address === d.owner) : null,
            to: d?.owner ?? null,
            detail: d ? `${d.delta.toLocaleString('en-US', { maximumFractionDigits: 2 })} USDC landed at ${short(d.owner)}` : 'No USDC transfer found in this transaction',
          };
        }
        const mine = deltas(tx, LAMPORT).find((x) => x.owner === address);
        if (mine && mine.delta > 0) {
          return { tx: r.tx, kind, mode: 'swap', ok: true, detail: `+${Math.round(mine.delta).toLocaleString('en-US')} LAMPORT into the agent wallet` };
        }
        const keys: string[] = (tx.transaction?.message?.accountKeys ?? []).map((k: Json) => (typeof k === 'string' ? k : k.pubkey));
        const pre: number[] = tx.meta?.preBalances ?? [];
        const post: number[] = tx.meta?.postBalances ?? [];
        const got = keys
          .map((k, i) => ({ k, d: ((post[i] ?? 0) - (pre[i] ?? 0)) / 1e9 }))
          .filter((x) => x.k !== address && x.d > 0.0001)
          .sort((a, b) => b.d - a.d)[0];
        if (got) {
          return {
            tx: r.tx,
            kind,
            mode: 'transfer',
            ok: null,
            to: got.k,
            sol: got.d,
            detail: `${got.d.toLocaleString('en-US', { maximumFractionDigits: 3 })} SOL sent to ${short(got.k)}. No LAMPORT was bought in this transaction.`,
          };
        }
        return { tx: r.tx, kind, ok: false, detail: 'Neither LAMPORT nor SOL to another wallet moved in this transaction' };
      } catch (e) {
        return { tx: r.tx, kind, ok: null, detail: `Not checked: ${(e as Error).message}` };
      }
    };
    const outflows: Json[] = [];
    for (let i = 0; i < toCheck.length; i += 3) {
      outflows.push(...(await Promise.all(toCheck.slice(i, i + 3).map(checkOne))));
      if (i + 3 < toCheck.length) await sleep(200);
    }

    chain = {
      rpc: rpcUsed,
      checkedAt: new Date().toISOString(),
      balanceSol: Number(bal?.value ?? 0) / 1e9,
      usdc,
      signatures: { checked: sigs.length, found, finalized, missing, unchecked: sigs.length - found - missing },
      sigStatus,
      outflows,
    };
  } catch (e) {
    errors.push(`Chain check unavailable: ${(e as Error).message}`);
  }

  const sg = chain?.signatures;
  const degraded = !chain || (sg && sg.checked && sg.found / sg.checked < 0.95);
  res.setHeader('Cache-Control', degraded ? 's-maxage=10, stale-while-revalidate=20' : 's-maxage=60, stale-while-revalidate=300');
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
