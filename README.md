# GOALDRIFT

**Is your AI coin doing what it said?**

Independent monitoring for AI agent tokens on Solana. GOALDRIFT reads what an agent declared it would do with its creator fees, reads what its wallet actually did, and publishes the gap as a Drift Score (method v1.0, see `/method`).

- `src/` – Vite + React + TypeScript site
- `src/lib/drift.ts` – the Drift Score (all constants published on /method)
- `api/` – Vercel functions: `instar` (agent feed + Solana mainnet checks), `token` (CA investigation), `market`, `cluster`
- `src/data/token.ts` – fill in the $GOALDRIFT CA and fee wallet at launch

Optional env var: `SOLANA_RPC` (falls back to public mainnet RPCs).
