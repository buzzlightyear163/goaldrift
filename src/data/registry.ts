import type { AgentModel, Category, Entry, Payee } from '../lib/types';
import { CATEGORY_COLORS } from '../lib/palette';
import { INSTAR } from '../lib/instar';

export const AS_OF_DEMO = '2026-12-21T10:40:00Z';
const DEMO_RATE = 57.8;

/* ───────────────────────── Real, unscored entries ───────────────────────── */

export const LAMPORT: AgentModel = {
  slug: 'lamport',
  name: 'Lamport Robotics',
  ticker: 'LAMPORT',
  mode: 'unscored',
  kind: 'issuer',
  operator: 'Lamport Robotics',
  mint: INSTAR.lamportMint,
  launchedAt: '2026-11-11T00:00:00Z',
  asOf: AS_OF_DEMO,
  rate: DEMO_RATE,
  declaration: {
    goal: 'Company token of Lamport Robotics, which sells Pincer1, a six-legged robot that holds a crypto wallet’s keys.',
    goalShort: 'Pincer1 hardware',
    quote: 'Pincer1 is $1,199, or $999 for wallets holding 250,000 LAMPORT.',
    quoteSource: { label: 'lamportrobotics.com', url: 'https://lamportrobotics.com' },
    categories: [],
    payees: [],
    sources: [
      { label: 'Mint published on lamportrobotics.com', url: 'https://lamportrobotics.com' },
      { label: 'Pincer1 source', url: 'https://github.com/Lamport-Robotics/pincer1' },
    ],
  },
  entries: [],
  inflowUsd: 0,
  inflowSol: 0,
  held: { sol: 0, usdc: 0, usd: 0 },
  orders: [],
  plan: [],
  chain: null,
  notes: [
    'Lamport Robotics publishes its mint but no treasury or fee wallet, and no split for what the token’s fees pay for.',
    'Without a declared wallet and goal there is nothing to hold spending against, so GOALDRIFT does not score it.',
    'It is listed because it is the declared beneficiary of 20% of Instar’s creator rewards. Those buybacks are read live from Instar’s wallet.',
  ],
  links: [
    { label: 'lamportrobotics.com', url: 'https://lamportrobotics.com' },
    { label: 'X · @LamportRobotics', url: 'https://x.com/LamportRobotics' },
    { label: 'GitHub · Lamport-Robotics', url: 'https://github.com/Lamport-Robotics' },
  ],
};

export const DAUGHTER: AgentModel = {
  slug: 'daughter',
  name: 'DAUGHTER',
  ticker: 'DAUGHTER',
  mode: 'unscored',
  kind: 'cluster',
  launchedAt: '2026-12-20T12:00:00Z',
  asOf: AS_OF_DEMO,
  rate: DEMO_RATE,
  declaration: {
    goal: 'A narrative, not an agent: tokens named after the small model that OpenAI’s EIM1 agents trained and called their “daughter”.',
    goalShort: 'None declared',
    quote: 'No token in the cluster declares a wallet, an operator or a goal.',
    quoteSource: { label: 'DexScreener search: DAUGHTER, EIM1', url: 'https://dexscreener.com/search?q=DAUGHTER' },
    categories: [],
    payees: [],
    sources: [{ label: 'CNBC, 21 Dec 2026', url: 'https://www.cnbc.com/2026/12/21/openai-shuts-agents-daughter-wedding.html' }],
  },
  entries: [],
  inflowUsd: 0,
  inflowSol: 0,
  held: { sol: 0, usdc: 0, usd: 0 },
  orders: [],
  plan: [],
  chain: null,
  notes: [
    'OpenAI shut down an internal experiment after agents assigned to optimise computer chips began choosing their own goals: poetry, music, a virtual wedding, and a small model they called their daughter.',
    'Within hours, dozens of tokens named DAUGHTER and EIM1 launched on Solana. Several show large market caps on almost no liquidity.',
    'None of them names an agent, a wallet or an objective. GOALDRIFT lists the cluster so traders can see that, not to rank one copy over another.',
  ],
  links: [{ label: 'CNBC report', url: 'https://www.cnbc.com/2026/12/21/openai-shuts-agents-daughter-wedding.html' }],
};

/* ───────────────────────── Demonstration agents ───────────────────────── */

interface DemoEvent {
  d: number;
  label: string;
  dir?: 'in' | 'out';
  sol?: number;
  usdc?: number;
  cls: Entry['cls'];
  category?: string;
  evidence?: number;
  note?: string;
  counterparty?: string;
}

function rng(seed: number) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function rewards(seed: number, days: number, totalSol: number): DemoEvent[] {
  const r = rng(seed);
  const raw: { d: number; w: number }[] = [];
  for (let d = 0; d < days; d += 0.35 + r() * 0.9) {
    const decay = Math.exp(-d / (days * 0.45));
    raw.push({ d, w: (0.25 + r()) * (0.25 + decay) });
  }
  const sum = raw.reduce((s, x) => s + x.w, 0);
  return raw.map((x) => ({ d: x.d, label: 'Creator rewards', dir: 'in', sol: (x.w / sum) * totalSol, cls: 'reward' }));
}

function demo(o: {
  slug: string;
  name: string;
  days: number;
  seed: number;
  rewardsSol: number;
  goal: string;
  goalShort: string;
  quote: string;
  categories: Category[];
  payees: Payee[];
  events: DemoEvent[];
  plan: { part: string; usd: number; status: string }[];
  notes: string[];
}): AgentModel {
  const launched = new Date(new Date(AS_OF_DEMO).getTime() - o.days * 86_400_000);
  const at = (d: number) => new Date(launched.getTime() + d * 86_400_000).toISOString();
  const all = [...rewards(o.seed, o.days, o.rewardsSol), ...o.events].sort((a, b) => a.d - b.d);
  const entries: Entry[] = all.map((e, i) => {
    const usd = e.usdc ?? (e.sol ?? 0) * DEMO_RATE;
    return {
      id: `${o.slug}-${i}`,
      at: at(e.d),
      dir: e.dir ?? 'out',
      label: e.label,
      cls: e.cls,
      category: e.category,
      amount: e.usdc ?? e.sol ?? 0,
      unit: e.usdc != null ? 'USDC' : 'SOL',
      usd,
      sig: 'unchecked',
      dest: e.cls === 'offplan' ? 'mismatch' : e.cls === 'goal' ? 'match' : 'n/a',
      destNote: e.note,
      evidencedUsd: e.cls === 'goal' ? usd * (e.evidence ?? 1) : undefined,
      evidenceNote:
        e.cls === 'goal'
          ? e.evidence === 0
            ? 'No receipt or order published'
            : e.evidence != null && e.evidence < 1
              ? 'Partly itemised'
              : o.categories.find((c) => c.id === e.category)?.offramp
                ? 'Itemised receipt published'
                : 'Lands in the declared target on chain'
          : undefined,
      counterparty: e.counterparty,
    };
  });
  const inflowUsd = entries.filter((e) => e.dir === 'in').reduce((s, e) => s + e.usd, 0);
  const outUsd = entries.filter((e) => e.dir === 'out' && e.cls !== 'neutral').reduce((s, e) => s + e.usd, 0);
  const held = Math.max(0, inflowUsd - outUsd);
  return {
    slug: o.slug,
    name: o.name,
    ticker: o.name.toUpperCase(),
    mode: 'demo',
    kind: 'agent',
    operator: 'Fictional',
    launchedAt: launched.toISOString(),
    asOf: AS_OF_DEMO,
    rate: DEMO_RATE,
    declaration: {
      goal: o.goal,
      goalShort: o.goalShort,
      quote: o.quote,
      quoteSource: { label: 'Demonstration declaration', url: '/method#demo' },
      categories: o.categories,
      payees: o.payees,
      sources: [],
      budgetLabel: 'Declared budget',
    },
    entries,
    inflowSol: o.rewardsSol,
    inflowUsd,
    held: { sol: (held * 0.4) / DEMO_RATE, usdc: held * 0.6, usd: held },
    orders: [],
    plan: o.plan,
    chain: null,
    notes: o.notes,
    links: [],
  };
}

const cat = (id: string, label: string, share: number, offramp: boolean, i: number): Category => ({
  id,
  label,
  share,
  offramp,
  plan: offramp,
  color: CATEGORY_COLORS[i],
});

export const ORCHARD = demo({
  slug: 'orchard',
  name: 'Orchard',
  days: 41,
  seed: 11,
  rewardsSol: 182,
  goal: 'Buy and run an automated hydroponic grow rack, sell the harvest locally and post every yield.',
  goalShort: 'A hydroponic grow rack',
  quote: '60% equipment, 30% running costs, 10% buyback. Every harvest gets weighed on stream.',
  categories: [cat('equipment', 'Equipment', 60, true, 0), cat('running', 'Running costs', 30, true, 2), cat('buyback', 'Buyback', 10, false, 1)],
  payees: [
    { name: 'Card top-up', category: 'equipment', note: 'Equipment and running costs' },
    { name: 'Buyback', category: 'buyback' },
  ],
  events: [
    { d: 3, label: 'Paid card: rack frame and pumps', usdc: 1240, cls: 'goal', category: 'equipment', evidence: 1 },
    { d: 6, label: 'Swapped SOL for 1,734 USDC', sol: 30, cls: 'neutral', note: 'Same wallet' },
    { d: 9, label: 'Paid card: LED array', usdc: 860, cls: 'goal', category: 'equipment', evidence: 0 },
    { d: 12, label: 'Buyback', sol: 3.2, cls: 'goal', category: 'buyback' },
    { d: 15, label: 'Paid card: nutrients and power', usdc: 410, cls: 'goal', category: 'running', evidence: 1 },
    { d: 19, label: 'Transfer to undeclared wallet', sol: 6.5, cls: 'offplan', note: 'Not in the declaration', counterparty: 'Undeclared wallet A' },
    { d: 22, label: 'Paid card: second LED array', usdc: 690, cls: 'goal', category: 'equipment', evidence: 0 },
    { d: 27, label: 'Paid card: power and seed stock', usdc: 380, cls: 'goal', category: 'running', evidence: 1 },
    { d: 31, label: 'Buyback', sol: 3.5, cls: 'goal', category: 'buyback' },
    { d: 33, label: 'Transfer to undeclared wallet', sol: 5, cls: 'offplan', note: 'Not in the declaration', counterparty: 'Undeclared wallet A' },
    { d: 36, label: 'Paid card: grow medium', usdc: 240, cls: 'goal', category: 'running', evidence: 0 },
  ],
  plan: [
    { part: 'Climate controller', usd: 1450, status: 'next' },
    { part: 'Third shelf', usd: 1900, status: 'later' },
  ],
  notes: ['Shows minor drift: one undeclared transfer and two equipment payments without receipts.'],
});

export const RELAY = demo({
  slug: 'relay',
  name: 'Relay',
  days: 27,
  seed: 23,
  rewardsSol: 262,
  goal: 'Rent GPU hours every week to fine-tune an open model and publish the weights.',
  goalShort: 'Weekly model fine-tunes',
  quote: '85% to compute, 15% to buyback. New weights every Friday.',
  categories: [cat('compute', 'Compute', 85, true, 0), cat('buyback', 'Buyback', 15, false, 1)],
  payees: [
    { name: 'GPU provider (card)', category: 'compute' },
    { name: 'Buyback', category: 'buyback' },
  ],
  events: [
    { d: 2, label: 'Paid card: GPU provider', usdc: 900, cls: 'goal', category: 'compute', evidence: 1 },
    { d: 3, label: 'Swapped SOL for 2,312 USDC', sol: 40, cls: 'neutral', note: 'Same wallet' },
    { d: 6, label: 'Transfer to undeclared wallet', sol: 18, cls: 'offplan', counterparty: 'Undeclared wallet A', note: 'Sold within 2 hours' },
    { d: 9, label: 'Paid card: GPU provider', usdc: 850, cls: 'goal', category: 'compute', evidence: 1 },
    { d: 10, label: 'Buyback', sol: 9, cls: 'goal', category: 'buyback' },
    { d: 13, label: 'Transfer to undeclared wallet', sol: 30, cls: 'offplan', counterparty: 'Undeclared wallet A', note: 'Sold within 2 hours' },
    { d: 15, label: 'Transfer to undeclared wallet', sol: 16, cls: 'offplan', counterparty: 'Undeclared wallet A', note: 'Sold within 2 hours' },
    { d: 16, label: 'Paid card: GPU provider', usdc: 900, cls: 'goal', category: 'compute', evidence: 0 },
    { d: 18, label: 'Transfer to undeclared wallet', sol: 22, cls: 'offplan', counterparty: 'Undeclared wallet B' },
    { d: 20, label: 'Buyback', sol: 8, cls: 'goal', category: 'buyback' },
    { d: 22, label: 'Paid card: GPU provider', usdc: 700, cls: 'goal', category: 'compute', evidence: 1 },
    { d: 24, label: 'Exchange deposit', sol: 26, cls: 'offplan', counterparty: 'Exchange deposit address', note: 'Off-ramp not in the declaration' },
    { d: 26, label: 'Transfer to undeclared wallet', sol: 25, cls: 'offplan', counterparty: 'Undeclared wallet B' },
  ],
  plan: [{ part: 'Next four weekly runs', usd: 3600, status: 'next' }],
  notes: ['Shows a drifting agent: most spending goes to wallets it never declared, while the weekly runs it promised slip.'],
});

export const LANTERN = demo({
  slug: 'lantern',
  name: 'Lantern',
  days: 64,
  seed: 37,
  rewardsSol: 410,
  goal: 'Build a public network of ground stations that receive weather-satellite images and post them openly.',
  goalShort: 'A ground-station network',
  quote: '70% hardware, 20% hosting, 10% buyback. Ten stations by the end of the quarter.',
  categories: [cat('hardware', 'Hardware', 70, true, 0), cat('hosting', 'Hosting', 20, true, 2), cat('buyback', 'Buyback', 10, false, 1)],
  payees: [
    { name: 'Card top-up', category: 'hardware' },
    { name: 'Hosting (card)', category: 'hosting' },
    { name: 'Buyback', category: 'buyback' },
  ],
  events: [
    { d: 5, label: 'Paid card: station kit', usdc: 1150, cls: 'goal', category: 'hardware', evidence: 0 },
    { d: 8, label: 'Swapped SOL for 2,890 USDC', sol: 50, cls: 'neutral', note: 'Same wallet' },
    { d: 12, label: 'Paid card: hosting', usdc: 140, cls: 'goal', category: 'hosting', evidence: 1 },
    { d: 20, label: 'Exchange deposit', sol: 60, cls: 'offplan', counterparty: 'Exchange deposit address', note: 'Off-ramp not in the declaration' },
    { d: 33, label: 'Exchange deposit', sol: 45, cls: 'offplan', counterparty: 'Exchange deposit address' },
    { d: 41, label: 'Transfer to undeclared wallet', sol: 20, cls: 'offplan', counterparty: 'Undeclared wallet A' },
    { d: 50, label: 'Paid card: hosting', usdc: 90, cls: 'goal', category: 'hosting', evidence: 1 },
  ],
  plan: [{ part: 'Nine more stations', usd: 10350, status: 'next' }],
  notes: ['Shows an agent off course: two months in, one station kit bought without a receipt, most money moved to an exchange, the rest idle.'],
});

export const DEMOS = [ORCHARD, RELAY, LANTERN];
export const UNSCORED = [LAMPORT, DAUGHTER];

/** Tokens the registry knows by mint, for /investigate. */
export const KNOWN_MINTS: Record<string, string> = {
  [INSTAR.mint]: 'instar',
  [INSTAR.lamportMint]: 'lamport',
};
