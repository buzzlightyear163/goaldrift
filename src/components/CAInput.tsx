import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { isSolanaAddress } from '../lib/format';
import { INSTAR } from '../lib/instar';

export const EXAMPLES = [
  { label: 'INSTAR', ca: INSTAR.mint },
  { label: 'LAMPORT', ca: INSTAR.lamportMint },
  { label: 'An INSTAR copy', ca: '6UR2AKYwFEXEtYHokmvBJYqmHvPonAWtiXGGAGYqmDb8' },
];

export function CAInput({ initial = '', size = 'lg', examples = true }: { initial?: string; size?: 'lg' | 'md'; examples?: boolean }) {
  const [v, setV] = useState(initial);
  const [err, setErr] = useState<string | null>(null);
  const nav = useNavigate();
  const go = (ca: string) => {
    const s = ca.trim();
    if (!isSolanaAddress(s)) {
      setErr('That is not a Solana address. It should be 32–44 base58 characters, like the one in a pump.fun URL.');
      return;
    }
    setErr(null);
    nav(`/investigate/${s}`);
  };
  return (
    <div className={`ca ${size}`}>
      <form
        className="ca-form"
        onSubmit={(e) => {
          e.preventDefault();
          go(v);
        }}
      >
        <label htmlFor={`ca-${size}`} className="sr-only">
          Solana contract address
        </label>
        <span className="ca-pre label" aria-hidden="true">
          CA
        </span>
        <input
          id={`ca-${size}`}
          value={v}
          onChange={(e) => {
            setV(e.target.value);
            setErr(null);
          }}
          placeholder="Paste a Solana contract address"
          spellCheck={false}
          autoComplete="off"
          autoCapitalize="off"
          inputMode="text"
          aria-invalid={!!err}
          aria-describedby={err ? `ca-err-${size}` : undefined}
        />
        {navigator.clipboard && 'readText' in navigator.clipboard && !v && (
          <button
            type="button"
            className="ca-paste"
            onClick={async () => {
              try {
                const t = await navigator.clipboard.readText();
                setV(t.trim());
              } catch {
                /* permission denied: user can paste by hand */
              }
            }}
          >
            Paste
          </button>
        )}
        <button type="submit" className="btn btn-solid">
          Investigate <span className="arr">→</span>
        </button>
      </form>
      {err && (
        <p className="ca-err" id={`ca-err-${size}`} role="alert">
          {err}
        </p>
      )}
      {examples && (
        <div className="ca-ex">
          <span className="label">Try</span>
          {EXAMPLES.map((x) => (
            <button key={x.ca} type="button" className="ca-chip" onClick={() => go(x.ca)}>
              {x.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
