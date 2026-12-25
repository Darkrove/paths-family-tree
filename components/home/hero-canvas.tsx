"use client";
import { useEffect, useRef } from "react";

type Branch = { x1: number; y1: number; x2: number; y2: number; depth: number; delay: number };
type Tip = { x: number; y: number; phase: number };

/** Original animated Paths realm: twinkling stars, aurora ribbons, parallax dunes,
 *  a colossal tree of light whose branches grow in, with light particles flowing along them. */
export function HeroCanvas({ className = "" }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0, w = 0, h = 0, mx = 0, my = 0, tmx = 0, tmy = 0;
    const start = performance.now();

    const stars = Array.from({ length: 220 }, (_, i) => ({
      x: ((i * 73.7) % 100) / 100, y: ((i * 37.3) % 68) / 100,
      r: 0.5 + ((i * 13) % 10) / 7, phase: (i % 17) / 17 * Math.PI * 2, depth: 0.3 + ((i * 7) % 10) / 14,
    }));
    const branches: Branch[] = [];
    const tips: Tip[] = [];
    const grow = (x: number, y: number, angle: number, len: number, depth: number, delay: number) => {
      const x2 = x + Math.cos(angle) * len, y2 = y + Math.sin(angle) * len;
      branches.push({ x1: x, y1: y, x2, y2, depth, delay });
      if (depth <= 0) { tips.push({ x: x2, y: y2, phase: delay * 7 }); return; }
      const spread = 0.3 + ((depth * 7) % 3) * 0.05;
      grow(x2, y2, angle - spread, len * 0.76, depth - 1, delay + 0.14);
      grow(x2, y2, angle + spread * 0.92, len * 0.76, depth - 1, delay + 0.18);
      if (depth > 3) grow(x2, y2, angle + 0.03, len * 0.82, depth - 1, delay + 0.1);
    };
    // Tree geometry in a 1000x700 design space, scaled to canvas.
    grow(500, 618, -Math.PI / 2, 128, 6, 0);
    const roots: Branch[] = [];
    for (let i = -4; i <= 4; i++) if (i !== 0)
      roots.push({ x1: 500, y1: 620, x2: 500 + i * 118, y2: 646 + Math.abs(i) * 12, depth: 1, delay: 0.3 + Math.abs(i) * 0.12 });
    const particles = Array.from({ length: 90 }, (_, i) => ({
      branch: branches[(i * 37) % branches.length], offset: (i % 23) / 23, speed: 0.05 + ((i * 11) % 10) / 160,
    }));

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = rect.width; h = rect.height;
      canvas.width = Math.max(1, w * dpr); canvas.height = Math.max(1, h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    const onMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      tmx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      tmy = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    };
    if (!reduced) window.addEventListener("pointermove", onMove, { passive: true });

    const draw = (now: number) => {
      const t = reduced ? 10 : (now - start) / 1000;
      mx += (tmx - mx) * 0.04; my += (tmy - my) * 0.04;
      ctx.clearRect(0, 0, w, h);
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, "#050b1a"); sky.addColorStop(0.5, "#0d1c3a"); sky.addColorStop(0.82, "#26264c"); sky.addColorStop(1, "#3a2c20");
      ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);

      // Aurora ribbons
      for (let band = 0; band < 3; band++) {
        ctx.beginPath();
        const baseY = h * (0.1 + band * 0.07), amp = h * 0.045;
        for (let x = 0; x <= w; x += 14) {
          const y = baseY + Math.sin(x / w * Math.PI * 2.2 + t * (0.22 + band * 0.07) + band * 1.7) * amp + mx * -8 * (band + 1);
          x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        }
        for (let x = w; x >= 0; x -= 14) {
          const y = baseY + h * 0.16 + Math.sin(x / w * Math.PI * 2.2 + t * (0.22 + band * 0.07) + band * 1.7 + 0.6) * amp;
          ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fillStyle = band === 1 ? "rgba(167,139,250,0.10)" : "rgba(45,212,191,0.10)";
        ctx.fill();
      }
      // Stars
      for (const s of stars) {
        const tw = 0.45 + 0.55 * Math.abs(Math.sin(t * 0.9 + s.phase));
        ctx.beginPath();
        ctx.arc(s.x * w + mx * -14 * s.depth, s.y * h + my * -8 * s.depth, s.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255,250,230,${0.75 * tw})`; ctx.fill();
      }
      // Tree glow
      const scale = Math.max(w / 1000, h / 700) * 1.02;
      const ox = w / 2 - 500 * scale + mx * -10, oy = h - 700 * scale + my * -5;
      const X = (x: number) => ox + x * scale, Y = (y: number) => oy + y * scale;
      const glow = ctx.createRadialGradient(X(500), Y(400), 0, X(500), Y(400), 360 * scale);
      glow.addColorStop(0, "rgba(255,240,200,0.5)"); glow.addColorStop(0.45, "rgba(243,217,139,0.18)"); glow.addColorStop(1, "rgba(243,217,139,0)");
      ctx.fillStyle = glow; ctx.fillRect(0, 0, w, h);

      // Dunes (parallax layers)
      const dune = (base: number, amp: number, color: string, par: number, phase: number) => {
        ctx.beginPath(); ctx.moveTo(0, h);
        for (let x = 0; x <= w; x += 16) {
          const y = h * base + Math.sin(x / w * Math.PI * 1.6 + phase) * amp + mx * par;
          ctx.lineTo(x, y);
        }
        ctx.lineTo(w, h); ctx.closePath(); ctx.fillStyle = color; ctx.fill();
      };
      dune(0.86, 16, "#6d532e", -6, 0.4);
      // Roots of light on the sand
      ctx.lineCap = "round";
      for (const r of roots) {
        const p = Math.min(1, Math.max(0, (t - r.delay) / 1.4));
        if (p <= 0) continue;
        ctx.beginPath(); ctx.moveTo(X(r.x1), Y(r.y1));
        ctx.quadraticCurveTo(X((r.x1 + r.x2) / 2), Y(r.y1 + 14), X(r.x1 + (r.x2 - r.x1) * p), Y(r.y1 + (r.y2 - r.y1) * p));
        ctx.strokeStyle = "rgba(255,238,194,0.5)"; ctx.lineWidth = 1.4; ctx.stroke();
      }
      // Branches growing in
      for (const b of branches) {
        const p = Math.min(1, Math.max(0, (t - b.delay) / 0.9));
        if (p <= 0) continue;
        const ex = b.x1 + (b.x2 - b.x1) * p, ey = b.y1 + (b.y2 - b.y1) * p;
        ctx.beginPath(); ctx.moveTo(X(b.x1), Y(b.y1)); ctx.lineTo(X(ex), Y(ey));
        ctx.strokeStyle = `rgba(255,242,205,${0.4 + b.depth * 0.09})`;
        ctx.lineWidth = Math.max(0.7, b.depth * 1.15 * scale); ctx.stroke();
      }
      // Light particles flowing outward along branches
      if (t > 1.6) for (const pt of particles) {
        const u = (pt.offset + t * pt.speed) % 1;
        const x = pt.branch.x1 + (pt.branch.x2 - pt.branch.x1) * u;
        const y = pt.branch.y1 + (pt.branch.y2 - pt.branch.y1) * u;
        ctx.beginPath(); ctx.arc(X(x), Y(y), 1.7, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(255,247,221,0.9)"; ctx.fill();
      }
      // Pulsing member nodes at branch tips
      for (const tip of tips) {
        const pulse = 2.4 + Math.sin(t * 2 + tip.phase) * 1.1;
        ctx.beginPath(); ctx.arc(X(tip.x), Y(tip.y), Math.max(1.4, pulse), 0, Math.PI * 2);
        ctx.fillStyle = "rgba(255,247,221,0.95)"; ctx.fill();
        ctx.beginPath(); ctx.arc(X(tip.x), Y(tip.y), Math.max(4, pulse * 2.6), 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(255,238,194,0.35)"; ctx.lineWidth = 1; ctx.stroke();
      }
      dune(0.94, 12, "rgba(42,32,18,0.92)", 8, 2.1);
      if (!reduced) raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); window.removeEventListener("pointermove", onMove); };
  }, []);

  return <canvas ref={ref} className={className} role="img" aria-label="Animated Paths realm: a glowing tree of light growing from sand dunes under an aurora sky" />;
}
