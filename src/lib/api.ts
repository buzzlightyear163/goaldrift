import { useEffect, useState } from 'react';
import snapshot from '../data/instar-snapshot.json';
import type { InstarFeed } from './instar';

async function getJson<T>(url: string, ms = 20000): Promise<T> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctl.signal, headers: { accept: 'application/json' } });
    const type = r.headers.get('content-type') ?? '';
    if (!type.includes('application/json')) throw new Error('Data service not reachable from this preview');
    const j = await r.json();
    if (!r.ok) throw new Error(j?.error ?? `Request failed (${r.status})`);
    return j as T;
  } finally {
    clearTimeout(t);
  }
}

/* INSTAR feed: live from /api/instar, otherwise the labelled snapshot. One request shared by every component. */
type FeedState = { feed: InstarFeed; loading: boolean; error: string | null };
let feedPromise: Promise<InstarFeed> | null = null;
let feedCache: FeedState | null = null;
let quickRetries = 0;
const listeners = new Set<(s: FeedState) => void>();

function loadFeed(force = false) {
  if (feedPromise && !force) return feedPromise;
  feedPromise = getJson<InstarFeed>('/api/instar', 32000)
    .then((feed) => {
      feedCache = { feed, loading: false, error: null };
      listeners.forEach((l) => l(feedCache!));
      // A chain check that public RPCs half-refused is retried sooner than the usual 90 seconds.
      const sg = (feed as InstarFeed & { chain?: { signatures?: { checked: number; found: number } } | null }).chain?.signatures;
      const degraded = feed.source === 'live' && (!sg || (sg.checked > 0 && sg.found / sg.checked < 0.95));
      if (degraded && quickRetries < 6) {
        quickRetries++;
        window.setTimeout(() => loadFeed(true), 15_000);
      }
      return feed;
    })
    .catch((e: Error) => {
      feedCache = { feed: snapshot as InstarFeed, loading: false, error: e.message };
      listeners.forEach((l) => l(feedCache!));
      return snapshot as InstarFeed;
    });
  return feedPromise;
}

export function useInstarFeed(): FeedState & { refresh: () => void } {
  const [state, setState] = useState<FeedState>(
    feedCache ?? { feed: snapshot as InstarFeed, loading: true, error: null },
  );
  useEffect(() => {
    listeners.add(setState);
    loadFeed();
    const id = window.setInterval(() => loadFeed(true), 90_000);
    return () => {
      listeners.delete(setState);
      window.clearInterval(id);
    };
  }, []);
  return { ...state, refresh: () => loadFeed(true) };
}

/* Market data */
export interface Market {
  name?: string;
  symbol?: string;
  priceUsd: number | null;
  marketCap: number | null;
  liquidityUsd: number;
  volume24: number;
  change24: number | null;
  url: string;
  pairs: number;
  pairCreatedAt: number;
  dexId: string;
  imageUrl?: string | null;
}

export function useMarkets(mints: string[]) {
  const key = mints.join(',');
  const [data, setData] = useState<{ tokens: Record<string, Market | null>; fetchedAt?: string; error?: string } | null>(null);
  useEffect(() => {
    if (!key) return;
    let live = true;
    const run = () =>
      getJson<{ tokens: Record<string, Market | null>; fetchedAt: string }>(`/api/market?mints=${key}`)
        .then((d) => live && setData(d))
        .catch((e: Error) => live && setData({ tokens: {}, error: e.message }));
    run();
    const id = window.setInterval(run, 60_000);
    return () => {
      live = false;
      window.clearInterval(id);
    };
  }, [key]);
  return data;
}

/* Investigate */
export interface TokenReport {
  ca: string;
  fetchedAt: string;
  kind: 'mint' | 'wallet' | 'program' | 'other' | 'missing' | 'unknown';
  name: string | null;
  symbol: string | null;
  mint: {
    program: string;
    decimals: number;
    supply: number;
    mintAuthority: string | null;
    freezeAuthority: string | null;
    extensions: string[];
    transferFee: number | null;
  } | null;
  holders: { top: { account: string; amount: number; share: number | null }[]; top10Share: number | null } | null;
  market: (Market & { websites: string[]; socials: { type: string; url: string }[] }) | null;
  namesakes: {
    symbol: string;
    count: number;
    rankByLiquidity: number;
    rankByAge: number;
    top: { mint: string; name: string; liquidityUsd: number; marketCap: number | null; createdAt: number | null; hasSite: boolean }[];
    note: string;
  } | null;
  errors: string[];
}

export const fetchToken = (ca: string) => getJson<TokenReport>(`/api/token?ca=${encodeURIComponent(ca)}`, 25000);

export interface ClusterReport {
  fetchedAt: string;
  count: number;
  thin: number;
  withInfo: number;
  tokens: { mint: string; name: string; symbol: string; liquidityUsd: number; volume24: number; marketCap: number | null; createdAt: number | null; hasInfo: boolean; url: string }[];
  note: string;
}

export function useCluster(q: string) {
  const [data, setData] = useState<ClusterReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    getJson<ClusterReport>(`/api/cluster?q=${encodeURIComponent(q)}`)
      .then((d) => live && setData(d))
      .catch((e: Error) => live && setError(e.message));
    return () => {
      live = false;
    };
  }, [q]);
  return { data, error };
}
