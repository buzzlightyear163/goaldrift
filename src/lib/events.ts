import type { AgentModel } from './types';
import type { FieldEvent } from '../components/Field';

const n = (x: number, d = 2) => x.toLocaleString('en-US', { maximumFractionDigits: d });

/** The agent's latest ledger rows, as packets for the goal ring. Neutral moves are left out. */
export function fieldEvents(agent: AgentModel, limit = 12): FieldEvent[] {
  const cats = agent.declaration.categories;
  return [...agent.entries]
    .sort((a, b) => b.at.localeCompare(a.at))
    .filter((e) => e.cls !== 'neutral')
    .slice(0, limit)
    .map((e): FieldEvent => {
      if (e.dir === 'in') return { kind: 'in', label: `+${n(e.amount)} ${e.unit} · ${e.cls === 'reward' ? 'creator rewards' : 'inflow'}` };
      const amt = `${n(e.amount, e.unit === 'USDC' ? 0 : 2)} ${e.unit}`;
      if (e.cls === 'offplan') return { kind: 'drift', label: `${amt} · off-plan` };
      const cat = cats.find((c) => c.id === e.category)?.label ?? 'goal';
      if (e.dest === 'intermediary') return { kind: 'unverified', label: `${amt} · ${cat}, not yet proven` };
      return { kind: 'goal', label: `${amt} · ${cat}` };
    });
}
