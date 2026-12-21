/** The drift angle: the declared course (magenta), the money's track (ink), and the angle between them. */
export function Mark({ size = 28, angle = 28 }: { size?: number; angle?: number }) {
  const ox = 9;
  const oy = 27;
  const rad = (angle * Math.PI) / 180;
  const tx = ox + 22 * Math.sin(rad);
  const ty = oy - 22 * Math.cos(rad);
  const ax = ox + 12.5 * Math.sin(rad);
  const ay = oy - 12.5 * Math.cos(rad);
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <path d={`M${ox} ${oy}V4`} stroke="var(--mark-1, #FF3FD2)" strokeWidth="3" />
      <path d={`M${ox} ${oy - 12.5}A12.5 12.5 0 0 1 ${ax.toFixed(2)} ${ay.toFixed(2)}`} stroke="var(--mark-3, #A5A8B0)" strokeWidth="1.6" />
      <path d={`M${ox} ${oy}L${tx.toFixed(2)} ${ty.toFixed(2)}`} stroke="var(--mark-2, #EDEBE6)" strokeWidth="3.4" />
      <rect x={ox - 2.6} y={oy - 2.6} width="5.2" height="5.2" fill="var(--mark-2, #EDEBE6)" />
    </svg>
  );
}

export function Logo({ size = 26 }: { size?: number }) {
  return (
    <span className="logo">
      <Mark size={size} />
      <span className="logo-word">GOALDRIFT</span>
    </span>
  );
}

/** Wordmark where DRIFT literally drifts off the line. */
export function DriftWord() {
  const letters = 'DRIFT'.split('');
  return (
    <span className="driftword" aria-label="GOALDRIFT">
      <span>GOAL</span>
      {letters.map((l, i) => (
        <span key={i} style={{ transform: `translate(${i * 0.012}em, ${i * i * 0.012}em) rotate(${i * 2.2}deg)` }}>
          {l}
        </span>
      ))}
    </span>
  );
}
