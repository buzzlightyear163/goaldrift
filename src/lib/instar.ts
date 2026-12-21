import type { AgentModel, ChainCheck, Entry } from './types';
import { CATEGORY_COLORS } from './palette';

/** Shape returned by /api/instar and stored as the snapshot. */
export interface InstarFeed {
  source: 'live' | 'snapshot';
  fetchedAt: string;
  feedUrl: string;
  rate: number | null;
  stage?: { title?: string; since?: string } | null;
  wallet: {
    address: string | null;
    token: string | null;
    sol: number | null;
    usdc: number | null;
    body_sol?: number | null;
    body_usd?: number | null;
    buyback_owed_sol?: number | null;
    rewards_sol?: number | null;
    split?: Record<string, number> | null;
    payees?: { name: string; address: string }[];
    days?: { day: string; rewards_sol: number }[];
  };
  ledger: { at: string; dir: 'in' | 'out'; sol: number; what: string; tx?: string }[];
  ledgerTruncated?: boolean;
  orders: { part: string; what?: string; at: string; state: string; price_usd: number | null; tx?: string | null; host?: string | null }[];
  plan: { part: string; price_usd: number | null; status: string }[];
  chain: (ChainCheck & { sigStatus?: Record<string, 'found' | 'missing'> }) | null;
  errors?: string[];
}

export const INSTAR = {
  slug: 'instar',
  mint: '9pxxZhzPLxn8ANm5oYd5zeMMBnW6K6uLWqHTTwGCpump',
  wallet: 'HtZJ8d8YsAL4k1twhYHnvspSjt6KELTPN9zaC94pXBTE',
  cardPayee: '54L7eVEuAz7rpdAh27N4DVbKsLBU36nWjjso3tgnB1oK',
  lamportMint: 'D4CzGsZgusVj2K8R1its5H8WWdo9mazbDwBc6qvsmfun',
  launchedAt: '2026-12-19T18:11:22Z',
};

const num = (s: string) => Number(s.replace(/,/g, ''));

export function instarModel(feed: InstarFeed): AgentModel {
  const rate = feed.rate && feed.rate > 0 ? feed.rate : deriveRate(feed) ?? 0;
  const payees = feed.wallet.payees?.length ? feed.wallet.payees : [{ name: 'Card top-up', address: INSTAR.cardPayee }];
  const payeeNames = new Set(payees.map((p) => p.name.toLowerCase()));
  const sigStatus = feed.chain?.sigStatus ?? {};
  const destByTx = new Map((feed.chain?.outflows ?? []).map((o) => [o.tx, o]));

  const ordersByTx = new Map<string, number>();
  const countByTx = new Map<string, number>();
  for (const o of feed.orders) {
    if (!o.tx || o.price_usd == null || !['ordered', 'arrived', 'funded'].includes(o.state)) continue;
    ordersByTx.set(o.tx, (ordersByTx.get(o.tx) ?? 0) + o.price_usd);
    countByTx.set(o.tx, (countByTx.get(o.tx) ?? 0) + 1);
  }

  const entries: Entry[] = feed.ledger.map((r, i) => {
    const base: Entry = {
      id: `${r.tx ?? 'row'}-${i}`,
      at: r.at,
      dir: r.dir,
      label: r.what,
      cls: 'neutral',
      amount: r.sol,
      unit: 'SOL',
      usd: r.sol * rate,
      tx: r.tx,
      sig: r.tx && sigStatus[r.tx] ? sigStatus[r.tx] : 'unchecked',
      dest: 'n/a',
    };
    if (r.dir === 'in') {
      return { ...base, cls: /creator reward/i.test(r.what) ? 'reward' : 'inflow' };
    }
    const chainOut = r.tx ? destByTx.get(r.tx) : undefined;
    const dest: Entry['dest'] = chainOut ? (chainOut.ok === true ? 'match' : chainOut.ok === false ? 'mismatch' : 'unchecked') : 'unchecked';

    if (/buyback/i.test(r.what)) {
      const declaredTo = chainOut?.to ? payees.some((p) => p.address === chainOut.to) : false;
      if (chainOut?.mode === 'swap' && chainOut.ok) {
        return { ...base, cls: 'goal', category: 'buyback', dest: 'match', destNote: chainOut.detail, evidencedUsd: base.usd, evidenceNote: 'Bought $LAMPORT in this transaction, confirmed on chain' };
      }
      if (chainOut?.mode === 'transfer' && chainOut.to) {
        return {
          ...base,
          cls: 'goal',
          category: 'buyback',
          dest: declaredTo ? 'match' : 'intermediary',
          to: chainOut.to,
          destNote: chainOut.detail,
          evidencedUsd: 0,
          evidenceNote: `SOL sent to ${chainOut.to.slice(0, 4)}…${chainOut.to.slice(-4)}${declaredTo ? '' : ', a wallet not on the payee list'}. The LAMPORT buy happens from there and is not matched yet.`,
        };
      }
      if (dest === 'mismatch') {
        return { ...base, cls: 'offplan', category: undefined, dest, destNote: chainOut?.detail ?? 'Did not land where declared', evidencedUsd: 0 };
      }
      return {
        ...base,
        cls: 'goal',
        category: 'buyback',
        dest: 'unchecked',
        destNote: 'Target: $LAMPORT',
        evidencedUsd: 0,
        evidenceNote: 'Not checked on chain in this view, so not counted as evidenced',
      };
    }
    const paid = r.what.match(/^Paid:\s*(.+?),\s*([\d.,]+)\s*(USDC|SOL)/i);
    if (paid) {
      const [, who, amt, unit] = paid;
      const amount = num(amt);
      const value = unit.toUpperCase() === 'USDC' ? amount : amount * rate;
      const declared = payeeNames.has(who.trim().toLowerCase());
      const itemised = r.tx ? ordersByTx.get(r.tx) ?? 0 : 0;
      const n = r.tx ? countByTx.get(r.tx) ?? 0 : 0;
      const ok = declared && dest !== 'mismatch';
      return {
        ...base,
        label: who.trim(),
        amount,
        unit: unit.toUpperCase() as 'USDC' | 'SOL',
        usd: value,
        cls: ok ? 'goal' : 'offplan',
        category: ok ? 'body' : undefined,
        counterparty: who.trim(),
        dest: declared ? dest : 'mismatch',
        destNote: declared ? chainOut?.detail ?? 'Declared payee: the card it pays shops with' : 'Payee is not in the declaration',
        evidencedUsd: ok ? Math.min(value, itemised) : 0,
        evidenceNote: n
          ? `${n} itemised order${n > 1 ? 's' : ''} totalling $${itemised.toLocaleString('en-US', { maximumFractionDigits: 2 })}`
          : 'No itemised order published for this payment',
      };
    }
    if (/^swapped/i.test(r.what)) {
      const got = r.what.match(/([\d.,]+)\s*USDC/i);
      return {
        ...base,
        cls: 'neutral',
        label: r.what,
        destNote: got ? `Same wallet: SOL → ${got[1]} USDC` : 'Conversion inside the same wallet',
      };
    }
    if (/opened its token|locked its own tokens/i.test(r.what) || r.sol <= 0.0001) {
      return { ...base, cls: 'neutral' };
    }
    return { ...base, cls: 'offplan', destNote: 'Not matched to anything in the declaration' };
  });

  const rewardRows = entries.filter((e) => e.cls === 'reward').reduce((s, e) => s + e.amount, 0);
  const otherIn = entries.filter((e) => e.cls === 'inflow').reduce((s, e) => s + e.usd, 0);
  const rewardsSol = Math.max(feed.wallet.rewards_sol ?? 0, rewardRows);
  const sol = feed.wallet.sol ?? 0;
  const usdc = feed.wallet.usdc ?? 0;
  const owed = feed.wallet.buyback_owed_sol ?? 0;

  const split = feed.wallet.split ?? { body: 80, buyback: 20 };

  return {
    slug: INSTAR.slug,
    name: 'Instar',
    ticker: 'INSTAR',
    mode: feed.source,
    kind: 'agent',
    operator: 'Lamport Robotics',
    mint: feed.wallet.token ?? INSTAR.mint,
    wallet: feed.wallet.address ?? INSTAR.wallet,
    launchedAt: feed.stage?.since ?? INSTAR.launchedAt,
    asOf: feed.source === 'live' ? feed.fetchedAt : feed.fetchedAt,
    rate,
    declaration: {
      goal: 'Design a humanoid body for itself and pay for it, one part at a time, with its creator rewards.',
      goalShort: 'A humanoid body',
      quote: 'I am designing a humanoid body for myself and buying it one part at a time.',
      quoteSource: { label: 'Token description, pump.fun', url: `https://pump.fun/coin/${INSTAR.mint}` },
      categories: [
        { id: 'body', label: 'Body parts', share: split.body ?? 80, offramp: true, plan: true, color: CATEGORY_COLORS[0] },
        { id: 'buyback', label: '$LAMPORT buyback', share: split.buyback ?? 20, offramp: false, color: CATEGORY_COLORS[1] },
      ],
      payees: [
        ...payees.map((p) => ({ name: p.name, address: p.address, category: 'body', note: 'Tops up the card it pays shops with. Chain visibility ends here.' })),
        { name: '$LAMPORT buyback', address: INSTAR.lamportMint, category: 'buyback', note: 'Swaps SOL into Lamport Robotics’ token.' },
      ],
      sources: [
        { label: 'Split 80/20 · instar/config.py', url: 'https://github.com/Lamport-Robotics/instar/blob/main/instar/config.py' },
        { label: 'Payee rule · instar/pay.py', url: 'https://github.com/Lamport-Robotics/instar/blob/main/instar/pay.py' },
        { label: 'Live feed · /api/state', url: feed.feedUrl },
      ],
      budgetLabel: 'Parts plan, at Instar’s own prices',
    },
    entries,
    inflowSol: rewardsSol,
    inflowUsd: rewardsSol * rate + otherIn,
    held: { sol, usdc, usd: usdc + sol * rate },
    earmarks: [
      { label: 'Set aside for the body', usd: feed.wallet.body_usd ?? usdc + Math.max(0, sol - owed) * rate },
      { label: 'Owed to the $LAMPORT buyback', usd: owed * rate },
    ],
    orders: feed.orders
      .filter((o) => o.price_usd != null)
      .map((o) => ({ part: o.part, at: o.at, usd: o.price_usd as number, tx: o.tx ?? undefined, host: o.host ?? undefined, state: o.state })),
    plan: feed.plan.map((p) => ({ part: p.part, usd: p.price_usd, status: p.status })),
    chain: feed.chain,
    ledgerTruncated: feed.ledgerTruncated,
    feedUrl: feed.feedUrl,
    daily: feed.wallet.days?.map((d) => ({ day: d.day, sol: d.rewards_sol })),
    stage: feed.stage?.title,
    errors: feed.errors,
    links: [
      { label: 'instar.lamportrobotics.com', url: 'https://instar.lamportrobotics.com' },
      { label: 'X · @instarbuilds', url: 'https://x.com/instarbuilds' },
      { label: 'GitHub · Lamport-Robotics/instar', url: 'https://github.com/Lamport-Robotics/instar' },
    ],
  };
}

function deriveRate(feed: InstarFeed): number | null {
  const w = feed.wallet;
  if (w.body_usd != null && w.body_sol && w.usdc != null) {
    const r = (w.body_usd - w.usdc) / w.body_sol;
    return r > 0 ? r : null;
  }
  return null;
}
