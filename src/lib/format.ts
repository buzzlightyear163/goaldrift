export const fmtUsd = (x: number | null | undefined, opts: { compact?: boolean; cents?: boolean } = {}) => {
  if (x == null || !isFinite(x)) return '—';
  if (opts.compact && Math.abs(x) >= 1000) {
    const v = Math.abs(x);
    const s = v >= 1e9 ? `${(v / 1e9).toFixed(2)}B` : v >= 1e6 ? `${(v / 1e6).toFixed(2)}M` : `${(v / 1e3).toFixed(1)}K`;
    return `${x < 0 ? '−' : ''}$${s}`;
  }
  return `${x < 0 ? '−' : ''}$${Math.abs(x).toLocaleString('en-US', {
    minimumFractionDigits: opts.cents ? 2 : 0,
    maximumFractionDigits: opts.cents ? 2 : 0,
  })}`;
};

export const fmtNum = (x: number | null | undefined, d = 2) =>
  x == null || !isFinite(x) ? '—' : x.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });

export const fmtSol = (x: number | null | undefined, d = 2) => (x == null ? '—' : `${fmtNum(x, d)} SOL`);

export const fmtPct = (x: number | null | undefined, d = 1) => (x == null || !isFinite(x) ? '—' : `${(x * 100).toFixed(d)}%`);

export const short = (a?: string, n = 4) => (a ? `${a.slice(0, n)}…${a.slice(-n)}` : '—');

export const fmtScore = (s: number | null) => (s == null ? '—' : String(Math.round(s)).padStart(2, '0'));

export function fmtTime(iso: string) {
  const d = new Date(iso);
  return d.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'UTC',
    hour12: false,
  }) + ' UTC';
}

export function fmtDay(iso: string) {
  return new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

export function ago(iso: string, now = Date.now()) {
  const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (s < 60) return `${s}s ago`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 48) return `${h}h ago`;
  return `${Math.round(h / 24)}d ago`;
}

const B58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
export const isSolanaAddress = (s: string) => B58.test(s.trim());

export const solscanTx = (sig: string) => `https://solscan.io/tx/${sig}`;
export const solscanAccount = (a: string) => `https://solscan.io/account/${a}`;
export const solscanToken = (a: string) => `https://solscan.io/token/${a}`;
export const dexscreener = (a: string) => `https://dexscreener.com/solana/${a}`;
