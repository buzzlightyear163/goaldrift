export type DataMode = 'live' | 'snapshot' | 'demo' | 'unscored';

export type EntryClass = 'reward' | 'inflow' | 'goal' | 'neutral' | 'offplan';

export interface Category {
  id: string;
  label: string;
  /** Declared share of goal spending, in percent. null when the agent declared no split. */
  share: number | null;
  /** Money in this category leaves the chain (card top-up, exchange, invoice) and needs off-chain evidence. */
  offramp: boolean;
  /** Spending here buys the declared goal itself (counts toward the priced plan). */
  plan?: boolean;
  color: string;
}

export interface Payee {
  name: string;
  address?: string;
  category: string;
  note?: string;
}

export interface SourceLink {
  label: string;
  url: string;
}

export interface Entry {
  id: string;
  at: string;
  dir: 'in' | 'out';
  label: string;
  cls: EntryClass;
  category?: string;
  amount: number;
  unit: 'SOL' | 'USDC';
  usd: number;
  tx?: string;
  /** Signature status on Solana mainnet. */
  sig: 'found' | 'missing' | 'unchecked';
  /** Destination check against the declared payees / target. */
  dest: 'match' | 'mismatch' | 'intermediary' | 'unchecked' | 'n/a';
  destNote?: string;
  /** Evidenced USD for goal spends. */
  evidencedUsd?: number;
  evidenceNote?: string;
  counterparty?: string;
  /** Address the money actually landed at, when read from the chain. */
  to?: string;
}

export interface Order {
  part: string;
  at: string;
  usd: number;
  tx?: string;
  host?: string;
  state: string;
}

export interface PlanItem {
  part: string;
  usd: number | null;
  status: string;
}

export interface ChainCheck {
  rpc: string;
  checkedAt: string;
  balanceSol: number | null;
  usdc: number | null;
  /** missing: mainnet answered and does not know it. unchecked: every lookup was refused. */
  signatures: { checked: number; found: number; finalized: number; missing?: number; unchecked?: number };
  outflows: { tx: string; kind: string; ok: boolean | null; detail: string; mode?: 'swap' | 'transfer'; to?: string | null; sol?: number }[];
}

export interface Declaration {
  goal: string;
  goalShort: string;
  quote: string;
  quoteSource: SourceLink;
  categories: Category[];
  payees: Payee[];
  sources: SourceLink[];
  budgetLabel?: string;
}

export interface AgentModel {
  slug: string;
  name: string;
  ticker: string;
  mode: DataMode;
  kind: 'agent' | 'issuer' | 'cluster';
  operator?: string;
  mint?: string;
  wallet?: string;
  launchedAt: string;
  asOf: string;
  rate: number;
  declaration: Declaration;
  entries: Entry[];
  inflowUsd: number;
  inflowSol: number;
  held: { sol: number; usdc: number; usd: number };
  earmarks?: { label: string; usd: number }[];
  orders: Order[];
  plan: PlanItem[];
  chain: ChainCheck | null;
  ledgerTruncated?: boolean;
  feedUrl?: string;
  daily?: { day: string; sol: number }[];
  stage?: string;
  notes?: string[];
  errors?: string[];
  links: SourceLink[];
}

export interface Signal {
  id: 'diversion' | 'allocation' | 'evidence' | 'idle';
  name: string;
  weight: number;
  value: number | null;
  reason: string;
  inputs: { label: string; value: string }[];
}

export interface DriftResult {
  score: number | null;
  band: Band;
  signals: Signal[];
  totals: {
    inflowUsd: number;
    goalUsd: number;
    offplanUsd: number;
    neutralUsd: number;
    heldUsd: number;
    evidencedUsd: number;
    byCategory: Record<string, number>;
    deployedShare: number;
  };
}

export interface Band {
  id: 'on' | 'minor' | 'drifting' | 'off' | 'early' | 'unscored';
  label: string;
  color: string;
}
