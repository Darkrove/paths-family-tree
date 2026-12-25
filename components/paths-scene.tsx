"use client";
import { useMemo } from "react";

/** Original Paths-realm artwork: starry sky, aurora, sand dunes, glowing tree of light. */
export function PathsScene({ className = "" }: { className?: string }) {
  const stars = useMemo(() => Array.from({ length: 140 }, (_, i) => ({
    x: (i * 73.7) % 100, y: (i * 37.3) % 62, r: 0.6 + ((i * 13) % 10) / 8, o: 0.35 + ((i * 7) % 10) / 16,
  })), []);
  const branches = useMemo(() => {
    const paths: { d: string; w: number; o: number }[] = [];
    const grow = (x: number, y: number, angle: number, len: number, depth: number) => {
      const x2 = x + Math.cos(angle) * len, y2 = y + Math.sin(angle) * len;
      paths.push({ d: `M ${x} ${y} Q ${(x + x2) / 2 + 6} ${(y + y2) / 2} ${x2} ${y2}`, w: Math.max(0.7, depth * 0.9), o: 0.35 + depth * 0.1 });
      if (depth <= 0) return;
      grow(x2, y2, angle - 0.32 - (depth % 3) * 0.06, len * 0.74, depth - 1);
      grow(x2, y2, angle + 0.3 + (depth % 2) * 0.08, len * 0.74, depth - 1);
      if (depth > 3) grow(x2, y2, angle + 0.02, len * 0.8, depth - 1);
    };
    grow(400, 470, -Math.PI / 2, 92, 6);
    // Roots of light across the sand
    for (let i = -3; i <= 3; i++) if (i !== 0)
      paths.push({ d: `M 400 472 Q ${400 + i * 70} ${486 + Math.abs(i) * 4} ${400 + i * 128} ${500 + Math.abs(i) * 9}`, w: 1.1, o: 0.4 });
    return paths;
  }, []);
  return (
    <svg viewBox="0 0 800 540" className={className} role="img" aria-label="A glowing tree of light rising from sand dunes under a starry sky" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#060d1d" /><stop offset="55%" stopColor="#10203f" /><stop offset="100%" stopColor="#2a2a4a" />
        </linearGradient>
        <linearGradient id="sand" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#8a6b3d" /><stop offset="100%" stopColor="#4a3820" />
        </linearGradient>
        <radialGradient id="glow"><stop offset="0%" stopColor="#fff7dd" stopOpacity="0.95" /><stop offset="45%" stopColor="#f3d98b" stopOpacity="0.45" /><stop offset="100%" stopColor="#f3d98b" stopOpacity="0" /></radialGradient>
      </defs>
      <rect width="800" height="540" fill="url(#sky)" />
      <path d="M0 120 Q 220 40 430 110 T 800 80 L800 0 L0 0 Z" fill="#2dd4bf" opacity="0.10" />
      <path d="M0 170 Q 260 90 500 150 T 800 130 L800 40 Q 520 90 260 60 T 0 90 Z" fill="#a78bfa" opacity="0.10" />
      {stars.map((s, i) => <circle key={i} cx={s.x * 8} cy={s.y * 5.4} r={s.r} fill="#fff" opacity={s.o} />)}
      <circle cx="400" cy="300" r="230" fill="url(#glow)" />
      <path d="M0 452 Q 200 420 400 448 T 800 438 L800 540 L0 540 Z" fill="url(#sand)" />
      <path d="M0 492 Q 260 462 520 488 T 800 482 L800 540 L0 540 Z" fill="#3a2c18" opacity="0.75" />
      <g fill="none" stroke="#ffeec2" strokeLinecap="round">
        {branches.map((b, i) => <path key={i} d={b.d} strokeWidth={b.w} opacity={b.o} />)}
      </g>
      <circle cx="400" cy="468" r="7" fill="#fff7dd" />
      <circle cx="400" cy="468" r="16" fill="none" stroke="#ffeec2" strokeWidth="1.4" opacity="0.7" />
    </svg>
  );
}
