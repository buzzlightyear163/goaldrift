import type { VercelRequest, VercelResponse } from '@vercel/node';

/** Temporary diagnostics: which public RPCs answer history calls from this region. */
const EPS = ['https://api.mainnet-beta.solana.com', 'https://solana-rpc.publicnode.com', 'https://solana.drpc.org', 'https://rpc.ankr.com/solana', 'https://solana.api.onfinality.io/public', 'https://endpoints.omniatech.io/v1/sol/mainnet/public'];
const SIG = '5EkH369Kjkgy3d6u9SpzZ7tn28RnUQPQMtbU3QwcsRJkv5zRb6cGsKZWxkhTPALL2TZPJ8M6LEZZxJrDkKjHeoLt';

export default async function handler(_req: VercelRequest, res: VercelResponse) {
  const out: Record<string, unknown> = {};
  await Promise.all(
    EPS.map(async (url) => {
      const ctl = new AbortController();
      const t = setTimeout(() => ctl.abort(), 8000);
      try {
        const r = await fetch(url, {
          method: 'POST',
          signal: ctl.signal,
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'getTransaction', params: [SIG, { encoding: 'jsonParsed', maxSupportedTransactionVersion: 0, commitment: 'confirmed' }] }),
        });
        const txt = await r.text();
        let j: any = null; // eslint-disable-line @typescript-eslint/no-explicit-any
        try { j = JSON.parse(txt); } catch { /* not json */ }
        out[url] = { status: r.status, hasResult: !!j?.result, error: j?.error?.message ?? (j ? null : txt.slice(0, 120)) };
      } catch (e) {
        out[url] = { failed: (e as Error).message };
      } finally {
        clearTimeout(t);
      }
    }),
  );
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json(out);
}
