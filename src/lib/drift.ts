import type { AgentModel, Band, DriftResult, Entry, Signal } from './types';

/**
 * GOALDRIFT Drift Score, methodology v1.0 (21 Dec 2026).
 * Every constant below is published on /method. Change one, bump the version.
 */
export const METHOD_VERSION = '1.0';
export const METHOD_DATE = '21 Dec 2026';

export const WEIGHTS = {
  diversion: 0.5,
  allocation: 0.2,
  evidence: 0.2,
  idle: 0.1,
} as const;

/** Allocation is only compared once this share of inflow has been deployed on the goal. */
export const ALLOCATION_MIN_DEPLOYED = 0.25;
/** Holding funds is never penalised in the first IDLE_GRACE_DAYS; the penalty reaches full strength at IDLE_FULL_DAYS. */
export const IDLE_GRACE_DAYS = 14;
export const IDLE_FULL_DAYS = 90;

export const BANDS: (Band & { max: number })[] = [
  { id: 'on', label: 'On course', color: 'var(--green)', max: 15 },
  { id: 'minor', label: 'Minor drift', color: 'var(--amber)', max: 35 },
  { id: 'drifting', label: 'Drifting', color: 'var(--orange)', max: 60 },
  { id: 'off', label: 'Off course', color: 'var(--red)', max: 100 },
];

export const EARLY: Band = { id: 'early', label: 'Too early', color: 'var(--ink-2)' };
export const UNSCORED: Band = { id: 'unscored', label: 'Unscored', color: 'var(--ink-3)' };

export function bandFor(score: number | null): Band {
  if (score == null) return EARLY;
  const b = BANDS.find((x) => score <= x.max) ?? BANDS[BANDS.length - 1];
  return { id: b.id, label: b.label, color: b.color };
}

const clamp = (x: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
const pct = (x: number) => `${(x * 100).toFixed(1)}%`;
const usd = (x: number) => `$${Math.round(x).toLocaleString('en-US')}`;

export function daysBetween(a: string, b: string) {
  return Math.max(0, (new Date(b).getTime() - new Date(a).getTime()) / 86_400_000);
}

interface ScoreInput {
  entries: Entry[];
  categories: AgentModel['declaration']['categories'];
  inflowUsd: number;
  heldUsd: number;
  ageDays: number;
}

export function computeDrift(input: ScoreInput): DriftResult {
  const { entries, categories, inflowUsd, heldUsd, ageDays } = input;
  const byCategory: Record<string, number> = {};
  let goalUsd = 0;
  let offplanUsd = 0;
  let neutralUsd = 0;
  let evidencedUsd = 0;

  for (const e of entries) {
    if (e.dir !== 'out') continue;
    if (e.cls === 'goal' && e.category) {
      goalUsd += e.usd;
      byCategory[e.category] = (byCategory[e.category] ?? 0) + e.usd;
      evidencedUsd += Math.min(e.usd, e.evidencedUsd ?? 0);
    } else if (e.cls === 'offplan') {
      offplanUsd += e.usd;
    } else if (e.cls === 'neutral') {
      neutralUsd += e.usd;
    }
  }

  const spendUsd = goalUsd + offplanUsd;
  const deployedShare = inflowUsd > 0 ? goalUsd / inflowUsd : 0;

  // 1. Diversion: spending that went somewhere the agent never declared.
  const diversion: Signal = {
    id: 'diversion',
    name: 'Diversion',
    weight: WEIGHTS.diversion,
    value: spendUsd > 0 ? (offplanUsd / spendUsd) * 100 : null,
    reason:
      spendUsd > 0
        ? `${pct(offplanUsd / spendUsd)} of all spending went to destinations outside the declaration.`
        : 'No spending yet. Nothing has left the wallet except neutral moves.',
    inputs: [
      { label: 'Off-plan outflows', value: usd(offplanUsd) },
      { label: 'All spending (goal + off-plan)', value: usd(spendUsd) },
    ],
  };

  // 2. Allocation: how goal spending is split, against the split the agent declared.
  const split = categories.filter((c) => c.share != null);
  let allocValue: number | null = null;
  let allocReason = '';
  if (split.length < 2) {
    allocReason = 'Single-purpose declaration. Where the money went is already measured by Diversion.';
  } else if (deployedShare < ALLOCATION_MIN_DEPLOYED) {
    allocReason = `${pct(deployedShare)} of inflow deployed on the goal. Allocation is compared from ${ALLOCATION_MIN_DEPLOYED * 100}% on, because early purchases are too lumpy to judge a split.`;
  } else {
    const tvd =
      0.5 *
      split.reduce((s, c) => s + Math.abs((byCategory[c.id] ?? 0) / goalUsd - (c.share ?? 0) / 100), 0);
    allocValue = tvd * 100;
    allocReason = `Goal spending differs from the declared split by ${pct(tvd)} (total variation distance).`;
  }
  const allocation: Signal = {
    id: 'allocation',
    name: 'Allocation',
    weight: WEIGHTS.allocation,
    value: allocValue,
    reason: allocReason,
    inputs: split.map((c) => ({
      label: `${c.label}: declared ${c.share}%`,
      value: goalUsd > 0 ? `actual ${pct((byCategory[c.id] ?? 0) / goalUsd)}` : 'actual —',
    })),
  };

  // 3. Evidence: goal spending backed by a public record of what it bought.
  const evidence: Signal = {
    id: 'evidence',
    name: 'Evidence',
    weight: WEIGHTS.evidence,
    value: goalUsd > 0 ? (1 - evidencedUsd / goalUsd) * 100 : null,
    reason:
      goalUsd > 0
        ? `${pct(evidencedUsd / goalUsd)} of goal spending is backed by an on-chain landing or an itemised order.`
        : 'No goal spending yet to evidence.',
    inputs: [
      { label: 'Evidenced goal spending', value: usd(evidencedUsd) },
      { label: 'All goal spending', value: usd(goalUsd) },
    ],
  };

  // 4. Idle capital: earned money that just sits, once the grace period is over.
  const ramp = clamp((ageDays - IDLE_GRACE_DAYS) / (IDLE_FULL_DAYS - IDLE_GRACE_DAYS));
  const heldShare = inflowUsd > 0 ? clamp(heldUsd / inflowUsd) : 0;
  const idle: Signal = {
    id: 'idle',
    name: 'Idle capital',
    weight: WEIGHTS.idle,
    value: inflowUsd <= 0 || ramp === 0 ? null : heldShare * ramp * 100,
    reason:
      ramp === 0
        ? `Grace period: day ${Math.max(1, Math.ceil(ageDays))} of ${IDLE_GRACE_DAYS}. Saving up is not drift.`
        : `${pct(heldShare)} of everything earned is still in the wallet on day ${Math.round(ageDays)} (penalty at ${pct(ramp)} strength).`,
    inputs: [
      { label: 'Held now', value: usd(heldUsd) },
      { label: 'Earned to date', value: usd(inflowUsd) },
      { label: 'Age', value: `${ageDays.toFixed(1)} days` },
    ],
  };

  const signals = [diversion, allocation, evidence, idle];
  const scored = signals.filter((s) => s.value != null);
  const wsum = scored.reduce((s, x) => s + x.weight, 0);
  const score = wsum > 0 ? scored.reduce((s, x) => s + x.weight * (x.value as number), 0) / wsum : null;

  return {
    score: score == null ? null : Math.round(score * 10) / 10,
    band: bandFor(score),
    signals,
    totals: { inflowUsd, goalUsd, offplanUsd, neutralUsd, heldUsd, evidencedUsd, byCategory, deployedShare },
  };
}

export function scoreAgent(a: AgentModel): DriftResult {
  if (a.mode === 'unscored') {
    const r = computeDrift({ entries: [], categories: [], inflowUsd: 0, heldUsd: 0, ageDays: 0 });
    return { ...r, score: null, band: UNSCORED };
  }
  return computeDrift({
    entries: a.entries,
    categories: a.declaration.categories,
    inflowUsd: a.inflowUsd,
    heldUsd: a.held.usd,
    ageDays: daysBetween(a.launchedAt, a.asOf),
  });
}

/**
 * Score replayed event by event, oldest first. Used to draw the track.
 * Inflow and holdings are rebuilt from the ledger so each point only sees what had happened by then.
 */
export function driftTrack(a: AgentModel): { at: string; score: number; progress: number; entry: Entry }[] {
  if (a.mode === 'unscored') return [];
  const sorted = [...a.entries].sort((x, y) => x.at.localeCompare(y.at));
  const total = scoreAgent(a);
  const finalInflow = a.inflowUsd;
  const ledgerInflow = sorted.filter((e) => e.dir === 'in').reduce((s, e) => s + e.usd, 0);
  // When the ledger is a window (snapshot), inflow from before the window is spread in at the start.
  const preWindow = Math.max(0, finalInflow - ledgerInflow);
  const out: { at: string; score: number; progress: number; entry: Entry }[] = [];
  let inflow = preWindow;
  let spent = 0;
  const seen: Entry[] = [];
  const budget = planBudget(a);
  for (const e of sorted) {
    seen.push(e);
    if (e.dir === 'in') inflow += e.usd;
    if (e.dir === 'out' && e.cls !== 'neutral') spent += e.usd;
    const held = Math.max(0, inflow - spent);
    const r = computeDrift({
      entries: seen,
      categories: a.declaration.categories,
      inflowUsd: inflow,
      heldUsd: held,
      ageDays: daysBetween(a.launchedAt, e.at),
    });
    const goal = planSpent(seen, a);
    out.push({
      at: e.at,
      score: r.score ?? 0,
      progress: budget > 0 ? clamp(goal / budget) : clamp(daysBetween(a.launchedAt, e.at) / Math.max(1, daysBetween(a.launchedAt, a.asOf))),
      entry: e,
    });
  }
  if (out.length) out[out.length - 1].score = total.score ?? out[out.length - 1].score;
  return out;
}

/** The declared goal's price tag, where the agent published one: spent on the plan + what is still planned. */
export function planBudget(a: AgentModel): number {
  const remaining = a.plan.filter((p) => !['ordered', 'owned'].includes(p.status)).reduce((s, p) => s + (p.usd ?? 0), 0);
  return remaining > 0 ? planSpent(a.entries, a) + remaining : 0;
}

export function planSpent(entries: Entry[], a: AgentModel): number {
  const planCats = new Set(a.declaration.categories.filter((c) => c.plan).map((c) => c.id));
  return entries.filter((e) => e.cls === 'goal' && e.category && planCats.has(e.category)).reduce((s, e) => s + e.usd, 0);
}

export function confidence(a: AgentModel): { level: 'High' | 'Medium' | 'Low' | 'Demo' | 'n/a'; reason: string } {
  if (a.mode === 'demo') return { level: 'Demo', reason: 'Fictional agent. Numbers exist to show how the score behaves.' };
  if (a.mode === 'unscored') return { level: 'n/a', reason: 'Nothing declared to measure against.' };
  if (a.mode === 'snapshot' || !a.chain)
    return {
      level: 'Medium',
      reason: 'Read from the agent’s own published feed. Live chain checks were not available for this view.',
    };
  const s = a.chain.signatures;
  const ratio = s.checked ? s.found / s.checked : 0;
  const balOk =
    a.chain.balanceSol != null && Math.abs(a.chain.balanceSol - a.held.sol) <= Math.max(0.05, a.held.sol * 0.01);
  const destBad = a.chain.outflows.filter((o) => o.ok === false).length;
  const hops = a.chain.outflows.filter((o) => o.mode === 'transfer').length;
  const missing = s.missing ?? s.checked - s.found;
  const unchecked = s.unchecked ?? 0;
  if (missing === 0 && unchecked > s.checked * 0.05 && balOk && destBad === 0)
    return {
      level: 'Medium',
      reason: `${s.found}/${s.checked} signatures confirmed so far. Public RPCs refused the rest of the lookups this minute, so nothing contradicts the feed, but the check is incomplete. It retries on the next refresh.`,
    };
  if (ratio >= 0.95 && balOk && destBad === 0)
    return {
      level: 'High',
      reason: `${s.found}/${s.checked} signatures found on mainnet and the balance reconciles, so the ledger can be trusted.${hops ? ` ${hops} buyback payment${hops > 1 ? 's go' : ' goes'} to an unlisted wallet; see the finding.` : ' Every checked payment landed where declared.'}`,
    };
  return {
    level: 'Low',
    reason: `${s.found}/${s.checked} signatures found${missing ? `, ${missing} not known to mainnet` : ''}${balOk ? '' : ', balance does not reconcile'}${destBad ? `, ${destBad} payment(s) landed outside the declaration` : ''}.`,
  };
}
