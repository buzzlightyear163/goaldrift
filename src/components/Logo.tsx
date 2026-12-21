/** The goal ring, with one point slipping out of it: goal drift. */
export function Mark({ size = 28 }: { size?: number; angle?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <path d="M23.2 10.3A10 10 0 1 0 24.1 20.2" stroke="var(--accent, #1f4bff)" strokeWidth="4.2" strokeLinecap="round" />
      <circle cx="27.6" cy="25.4" r="2.7" fill="var(--red, #e5483a)" />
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
