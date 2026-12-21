import { useEffect, useRef } from 'react';

/**
 * The goal as a ring of particles, with money streaming into it.
 * A share of the stream equal to the live Drift Score peels away before it arrives.
 */
export function Field({ drift = 0 }: { drift?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const driftRef = useRef(drift);
  driftRef.current = drift;

  useEffect(() => {
    const cv = ref.current!;
    const ctx = cv.getContext('2d')!;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let W = 0;
    let H = 0;
    let dpr = 1;
    let raf = 0;
    let visible = true;
    let t = 0;

    // Deterministic noise so the ring looks the same on every load.
    let seed = 7;
    const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    const gauss = () => {
      let u = 0;
      for (let i = 0; i < 4; i++) u += rnd();
      return u / 2 - 1;
    };

    const N = window.innerWidth < 760 ? 14000 : 34000;
    const ring = Array.from({ length: N }, (_, i) => ({
      u: rnd() * Math.PI * 2,
      v: rnd() * Math.PI * 2,
      // most points sit on the tube's skin; a few spray outward like dust
      j: i % 14 === 0 ? 1.2 + rnd() * 0.9 : 0.86 + rnd() * 0.22,
      s: 0.25 + rnd() * 0.75,
    }));
    const M = 1400;
    const stream = Array.from({ length: M }, (_, i) => ({
      p: rnd(),
      speed: 0.0018 + rnd() * 0.0026,
      y0: gauss() * 0.42,
      lane: rnd(),
      drift: (i % 100) / 100,
      wob: rnd() * Math.PI * 2,
    }));

    const resize = () => {
      const r = cv.getBoundingClientRect();
      dpr = Math.min(2, window.devicePixelRatio || 1);
      W = r.width;
      H = r.height;
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const frame = () => {
      ctx.clearRect(0, 0, W, H);
      const cx = W * 0.58;
      const cy = H * 0.47;
      const R = Math.min(W * 0.27, H * 0.31);
      const r = R * 0.42;
      const tilt = 0.92;
      const roll = -0.36;
      const cosT = Math.cos(tilt);
      const sinT = Math.sin(tilt);
      const cosR = Math.cos(roll);
      const sinR = Math.sin(roll);
      const cam = R * 4.2;
      const spin = t * 0.0009;

      const project = (x: number, y: number, z: number) => {
        const y1 = y * cosT - z * sinT;
        const z1 = y * sinT + z * cosT;
        const x2 = x * cosR - y1 * sinR;
        const y2 = x * sinR + y1 * cosR;
        const k = cam / (cam + z1);
        return { x: cx + x2 * k, y: cy + y2 * k, z: z1, k };
      };

      // glow, fully transparent well inside the canvas edges
      const g = ctx.createRadialGradient(cx, cy, R * 0.1, cx, cy, R * 1.5);
      g.addColorStop(0, 'rgba(31,75,255,0.09)');
      g.addColorStop(1, 'rgba(31,75,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);

      // ring, lit from the upper left so it reads as a solid donut
      const L = { x: -0.45, y: -0.6, z: -0.66 };
      for (const q of ring) {
        const u = q.u + spin;
        const v = q.v + t * 0.0012 * q.s;
        const rr = r * q.j;
        const cu = Math.cos(u);
        const su = Math.sin(u);
        const cvv = Math.cos(v);
        const svv = Math.sin(v);
        const x = (R + rr * cvv) * cu;
        const y = (R + rr * cvv) * su;
        const z = rr * svv;
        const p = project(x, y, z);
        // surface normal, rotated the same way as the point
        const nx = cvv * cu;
        const ny0 = cvv * su;
        const nz0 = svv;
        const ny1 = ny0 * cosT - nz0 * sinT;
        const nz1 = ny0 * sinT + nz0 * cosT;
        const nx2 = nx * cosR - ny1 * sinR;
        const ny2 = nx * sinR + ny1 * cosR;
        const lit = Math.max(0, nx2 * L.x + ny2 * L.y + nz1 * L.z);
        const facing = nz1 < 0 ? 1 : 0.72;
        const dust = q.j > 1.15;
        const b = dust ? 0.35 : (0.42 + lit * 0.58) * facing;
        const a = dust ? 0.18 : 0.12 + b * b * 0.88;
        const size = (dust ? 0.9 : 0.6 + b * 1.0) * p.k;
        ctx.fillStyle = `rgba(${Math.round(14 + (1 - b) * 110)},${Math.round(48 + (1 - b) * 105)},${Math.round(235 + b * 20)},${a.toFixed(3)})`;
        ctx.fillRect(p.x, p.y, size, size);
      }

      // streams into the ring
      const share = Math.max(0, Math.min(1, driftRef.current / 100));
      const entry = project(-R * 1.05, 0, 0);
      for (const s of stream) {
        if (!reduce) s.p += s.speed;
        if (s.p > 1) {
          s.p = 0;
          s.y0 = gauss() * 0.42;
        }
        const off = s.drift < share;
        const sx = -W * 0.05;
        const sy = cy + s.y0 * H;
        const tx = entry.x + (s.lane - 0.5) * R * 0.3;
        const ty = entry.y + (s.lane - 0.5) * R * 0.5;
        let x = sx + (tx - sx) * s.p;
        let y = sy + (ty - sy) * (s.p * s.p * (3 - 2 * s.p)) + Math.sin(s.p * 6 + s.wob) * 6;
        let alpha = Math.min(1, s.p * 4) * (1 - Math.max(0, s.p - 0.92) / 0.08);
        if (off && s.p > 0.45) {
          const k = (s.p - 0.45) / 0.55;
          const dir = s.lane > 0.5 ? 1 : -1;
          y += dir * k * k * H * 0.5;
          x -= k * R * 0.25;
          alpha = Math.max(0, 1 - k * 1.1);
        }
        ctx.fillStyle = off && s.p > 0.45 ? `rgba(236,64,44,${(alpha * 0.95).toFixed(3)})` : `rgba(24,64,255,${(alpha * 0.85).toFixed(3)})`;
        ctx.fillRect(x, y, 2.1, 2.1);
      }
    };

    const loop = () => {
      t += 16;
      frame();
      if (visible && !reduce) raf = requestAnimationFrame(loop);
    };

    resize();
    frame();
    const ro = new ResizeObserver(() => {
      resize();
      frame();
    });
    ro.observe(cv);
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      cancelAnimationFrame(raf);
      if (visible && !reduce) raf = requestAnimationFrame(loop);
    });
    io.observe(cv);
    const onVis = () => {
      cancelAnimationFrame(raf);
      if (!document.hidden && visible && !reduce) raf = requestAnimationFrame(loop);
    };
    document.addEventListener('visibilitychange', onVis);
    if (!reduce) raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  return <canvas ref={ref} className="field" aria-hidden="true" />;
}
