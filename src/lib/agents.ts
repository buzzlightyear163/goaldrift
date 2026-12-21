import { useMemo } from 'react';
import { useInstarFeed } from './api';
import { instarModel } from './instar';
import { DEMOS, UNSCORED } from '../data/registry';
import type { AgentModel } from './types';
import { scoreAgent } from './drift';

export function useAgents() {
  const { feed, loading, error, refresh } = useInstarFeed();
  const instar = useMemo(() => instarModel(feed), [feed]);
  const agents: AgentModel[] = useMemo(() => [instar, ...UNSCORED, ...DEMOS], [instar]);
  const scores = useMemo(() => Object.fromEntries(agents.map((a) => [a.slug, scoreAgent(a)])), [agents]);
  return { agents, instar, scores, loading, error, feed, refresh };
}

export const modeLabel: Record<AgentModel['mode'], string> = {
  live: 'Live',
  snapshot: 'Snapshot',
  demo: 'Demo',
  unscored: 'Unscored',
};
