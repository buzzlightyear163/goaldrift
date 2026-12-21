import { useEffect, useRef } from 'react';

export interface FieldEvent {
  /** 'in' flows into the ring, 'goal' leaves toward the goal, 'unverified' leaves unproven, 'drift' peels away. */
  kind: 'in' | 'goal' | 'unverified' | 'drift';
  label: string;
}

/**
 * The goal as a living ring of particles.
 * - money streams into it; the share that peels away red equals the live Drift Score
 * - the agent's real ledger events travel through it as labelled packets
 * - it breathes, leans toward the pointer, and its particles part around the cursor
 */
export function Field({
  drift = 0,
  events = [],
  layout = 'hero',
  tone = 'blue',
  className = '',
}: {
  drift?: number;
  events?: FieldEvent[];
  /** hero: ring sits right of centre on a wide canvas; card: ring centred in a panel */
  layout?: 'hero' | 'card';
  /** grey: no declared goal, so nothing to drift from */
  tone?: 'blue' | 'grey';
  className?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const driftRef = useRef(drift);
  const eventsRef = useRef(events);
  driftRef.current = drift;
  eventsRef.current = events;

  useEffect(() => {
    const cv = ref.current!;
    const ctx = cv.getContext('2d')!;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const small = window.innerWidth < 760;
    let W = 0;
    let H = 0;
    let raf = 0;
    let visible = true;
    let t = 0;
    let last = performance.now();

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

    const card = layout === 'card';
    const grey = tone === 'grey';
    const N = card ? (small ? 9000 : 18000) : small ? 14000 : 34000;
    const ring = Array.from({ length: N }, (_, i) => ({
      u: rnd() * Math.PI * 2,
      v: rnd() * Math.PI * 2,
      // most points sit on the tube's skin; a few spray outward like dust
      j: i % 14 === 0 ? 1.2 + rnd() * 0.9 : 0.86 + rnd() * 0.22,
      s: 0.25 + rnd() * 0.75,
    }));
    const M = grey ? 0 : card ? (small ? 400 : 800) : small ? 700 : 1400;
    const stream = Array.from({ length: M }, (_, i) => ({
      p: rnd(),
      speed: 0.0018 + rnd() * 0.0026,
      y0: gauss() * 0.42,
      lane: rnd(),
      drift: (i % 100) / 100,
      wob: rnd() * Math.PI * 2,
    }));

    // pointer, eased
    const mouse = { x: -9999, y: -9999, tx: 0, ty: 0, ex: 0, ey: 0, on: false };
    const onMove = (e: PointerEvent) => {
      const r = cv.getBoundingClientRect();
      mouse.x = e.clientX - r.left;
      mouse.y = e.clientY - r.top;
      mouse.on = mouse.x > -60 && mouse.y > -60 && mouse.x < r.width + 60 && mouse.y < r.height + 60;
      mouse.tx = Math.max(-1, Math.min(1, (e.clientX / window.innerWidth) * 2 - 1));
      mouse.ty = Math.max(-1, Math.min(1, (e.clientY / window.innerHeight) * 2 - 1));
    };
    const onLeave = () => {
      mouse.on = false;
      mouse.x = mouse.y = -9999;
    };

    // labelled packets for real events
    const packets: { ev: FieldEvent; p: number; lane: number; x?: number; y?: number; trail: [number, number][] }[] = [];
    let nextPacket = 900;
    // a ripple runs round the ring each time money arrives
    const waves: { age: number }[] = [];
    let evIndex = 0;

    const resize = () => {
      const r = cv.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      W = r.width;
      H = r.height;
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const pill = (x: number, y: number, text: string, color: string, alpha: number) => {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = '500 12.5px "Geist Variable", Inter, system-ui, sans-serif';
      const w = ctx.measureText(text).width + 30;
      const h = 26;
      const bx = Math.min(W - w - 8, Math.max(8, x - w / 2));
      const by = Math.max(6, y - h - 14);
      ctx.shadowColor = 'rgba(16,24,40,0.14)';
      ctx.shadowBlur = 16;
      ctx.shadowOffsetY = 4;
      ctx.fillStyle = 'rgba(255,255,255,0.97)';
      ctx.beginPath();
      ctx.roundRect(bx, by, w, h, 13);
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(bx + 13, by + h / 2, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0b0d12';
      ctx.fillText(text, bx + 22, by + 17);
      ctx.restore();
    };

    const frame = (dt: number) => {
      ctx.clearRect(0, 0, W, H);
      mouse.ex += (mouse.tx - mouse.ex) * 0.04;
      mouse.ey += (mouse.ty - mouse.ey) * 0.04;
      const cx = W * (card ? 0.54 : 0.58) + mouse.ex * 10;
      const cy = H * (card ? 0.57 : 0.47) + mouse.ey * 8;
      const R = card ? Math.min(W * 0.26, H * 0.24) : Math.min(W * 0.27, H * 0.31);
      const breathe = 1 + Math.sin(t * 0.0011) * 0.035;
      const r = R * 0.42 * breathe;
      const tilt = 0.92 + mouse.ey * 0.16;
      const roll = -0.36 + mouse.ex * 0.18;
      const cosT = Math.cos(tilt);
      const sinT = Math.sin(tilt);
      const cosR = Math.cos(roll);
      const sinR = Math.sin(roll);
      const cam = R * 4.2;
      const spin = t * 0.00016;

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
      g.addColorStop(0, grey ? 'rgba(100,110,130,0.06)' : 'rgba(31,75,255,0.09)');
      g.addColorStop(1, grey ? 'rgba(100,110,130,0)' : 'rgba(31,75,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);

      // ring, lit from the upper left so it reads as a solid donut
      const L = { x: -0.45, y: -0.6, z: -0.66 };
      const REP = 80;
      const PUL = 54;
      for (let i = waves.length - 1; i >= 0; i--) {
        waves[i].age += 0.05 * dt;
        if (waves[i].age > Math.PI + 0.4) waves.splice(i, 1);
      }
      const TAU = Math.PI * 2;
      const pulses = packets.filter((k) => k.x !== undefined && k.p > 0.45).map((k) => [k.x!, k.y!] as const);
      for (const q of ring) {
        const u = q.u + spin;
        const v = q.v + t * 0.00055 * q.s;
        const rr = r * q.j;
        const cu = Math.cos(u);
        const su = Math.sin(u);
        const cvv = Math.cos(v);
        const svv = Math.sin(v);
        const p = project((R + rr * cvv) * cu, (R + rr * cvv) * su, rr * svv);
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
        let x = p.x;
        let y = p.y;
        if (mouse.on) {
          const dx = x - mouse.x;
          const dy = y - mouse.y;
          if (dx < REP && dx > -REP && dy < REP && dy > -REP) {
            const d = Math.sqrt(dx * dx + dy * dy) || 1;
            if (d < REP) {
              const push = (1 - d / REP) ** 2 * 20;
              x += (dx / d) * push;
              y += (dy / d) * push;
            }
          }
        }
        let glow = 0;
        if (waves.length) {
          let ang = (u - Math.PI) % TAU;
          if (ang < 0) ang += TAU;
          const d = ang > Math.PI ? TAU - ang : ang;
          for (const w of waves) {
            const off = Math.abs(d - w.age);
            if (off < 0.32) glow = Math.max(glow, (1 - off / 0.32) * Math.max(0, 1 - w.age / (Math.PI + 0.4)) * 0.9);
          }
        }
        for (const [px, py] of pulses) {
          const dx = x - px;
          const dy = y - py;
          if (dx < PUL && dx > -PUL && dy < PUL && dy > -PUL) {
            const d = Math.sqrt(dx * dx + dy * dy);
            if (d < PUL) glow = Math.max(glow, 1 - d / PUL);
          }
        }
        const a = Math.min(1, (dust ? 0.18 : 0.12 + b * b * 0.88) + glow * 0.5);
        const size = (dust ? 0.9 : 0.6 + b * 1.0) * p.k * (1 + glow * 0.8);
        ctx.fillStyle = grey
          ? `rgba(${Math.round(70 + (1 - b) * 120)},${Math.round(76 + (1 - b) * 118)},${Math.round(92 + (1 - b) * 112)},${(a * 0.8).toFixed(3)})`
          : `rgba(${Math.round(14 + (1 - b) * 110)},${Math.round(48 + (1 - b) * 105)},${Math.round(235 + b * 20)},${a.toFixed(3)})`;
        ctx.fillRect(x, y, size, size);
      }

      // money streaming in; the drift share peels away
      const share = Math.max(0, Math.min(1, driftRef.current / 100));
      const entry = project(-R * 1.05, 0, 0);
      const pathIn = (p: number, lane: number, y0: number) => {
        const sx = -W * 0.05;
        const sy = cy + y0 * H;
        const tx = entry.x + (lane - 0.5) * R * 0.3;
        const ty = entry.y + (lane - 0.5) * R * 0.5;
        return { x: sx + (tx - sx) * p, y: sy + (ty - sy) * (p * p * (3 - 2 * p)) };
      };
      for (const s of stream) {
        s.p += s.speed * dt;
        if (s.p > 1) {
          s.p = 0;
          s.y0 = gauss() * 0.42;
        }
        const off = s.drift < share;
        const pt = pathIn(s.p, s.lane, s.y0);
        let x = pt.x;
        let y = pt.y + Math.sin(s.p * 6 + s.wob) * 6;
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

      // the agent's real events, one packet at a time:
      // inflows ride the stream into the ring; outflows run along the ring, then leave it
      const evs = eventsRef.current;
      nextPacket -= dt * 16.67;
      if (evs.length && nextPacket <= 0 && packets.length < 2) {
        packets.push({ ev: evs[evIndex % evs.length], p: 0, lane: 0.4 + rnd() * 0.2, trail: [] });
        evIndex++;
        nextPacket = 3000;
      }
      const onRing = (u: number) => project(R * Math.cos(u), R * Math.sin(u), 0);
      for (let i = packets.length - 1; i >= 0; i--) {
        const k = packets[i];
        const before = k.p;
        k.p += 0.0036 * dt;
        if (k.ev.kind === 'in' && before < 0.45 && k.p >= 0.45) waves.push({ age: 0 });
        if (k.p >= 1) {
          packets.splice(i, 1);
          continue;
        }
        const kind = k.ev.kind;
        let x: number;
        let y: number;
        let color: string;
        let labelOn = true;
        if (kind === 'in') {
          color = '#1f4bff';
          if (k.p < 0.45) {
            const pt = pathIn(k.p / 0.45, k.lane, -0.04);
            x = pt.x;
            y = pt.y;
            labelOn = x > W * (card ? 0.12 : 0.36);
          } else {
            // joins the ring and runs round its lower left
            const q = onRing(Math.PI - ((k.p - 0.45) / 0.55) * 1.25);
            x = q.x;
            y = q.y;
          }
        } else {
          color = kind === 'drift' ? '#ec402c' : kind === 'unverified' ? '#d98a00' : '#0f9f6e';
          // runs round the ring's upper right, then leaves it
          const u0 = Math.PI * 1.72;
          const u1 = Math.PI * 2.02;
          if (k.p < 0.5) {
            const q = onRing(u0 + (k.p / 0.5) * (u1 - u0));
            x = q.x;
            y = q.y;
          } else {
            const a = onRing(u1);
            const e = (k.p - 0.5) / 0.5;
            const ease = 1 - (1 - e) * (1 - e);
            if (kind === 'goal') {
              x = a.x + ease * R * 0.75;
              y = a.y - ease * R * 0.22;
            } else if (kind === 'unverified') {
              x = a.x + ease * R * 0.7;
              y = a.y + ease * R * 0.2;
            } else {
              x = a.x + ease * R * 0.35;
              y = a.y + e * e * R * 0.9;
            }
          }
        }
        k.x = x;
        k.y = y;
        x = Math.max(10, Math.min(W - 10, x));
        y = Math.max(10, Math.min(H - 10, y));
        const fade = Math.min(1, k.p * 8) * Math.min(1, (1 - k.p) * 6);
        // short comet tail from the previous positions
        k.trail.unshift([x, y]);
        if (k.trail.length > 18) k.trail.pop();
        for (let j = k.trail.length - 1; j >= 0; j--) {
          const [tx, ty] = k.trail[j];
          ctx.globalAlpha = fade * (1 - j / k.trail.length) * 0.85;
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(tx, ty, Math.max(0.7, 3.2 - j * 0.15), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = fade * 0.25;
        ctx.beginPath();
        ctx.arc(x, y, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        if (labelOn) pill(x, y, k.ev.label, color, fade);
      }
    };

    const loop = (now: number) => {
      const dt = Math.min(3, (now - last) / 16.67);
      last = now;
      t += 16.67 * dt;
      frame(dt);
      if (visible && !document.hidden) raf = requestAnimationFrame(loop);
    };

    resize();
    frame(0);
    const ro = new ResizeObserver(() => {
      resize();
      frame(0);
    });
    ro.observe(cv);
    const start = () => {
      cancelAnimationFrame(raf);
      if (!reduce && visible && !document.hidden) {
        last = performance.now();
        raf = requestAnimationFrame(loop);
      }
    };
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      start();
    });
    io.observe(cv);
    document.addEventListener('visibilitychange', start);
    window.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerleave', onLeave);
    start();
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', start);
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerleave', onLeave);
    };
  }, [layout, tone]);

  return <canvas ref={ref} className={`field ${className}`} aria-hidden="true" />;
}
