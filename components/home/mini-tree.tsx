"use client";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

/** Interactive sample-tree teaser: hover/tap nodes, branches auto-grow in a loop. Fictional sample family. */
const NODES = [
  { id: "root", name: "Grandparents", gen: 1, x: 50, y: 86 },
  { id: "a", name: "Aunt's line", gen: 2, x: 26, y: 62 },
  { id: "b", name: "Your parents", gen: 2, x: 52, y: 58 },
  { id: "c", name: "Uncle's line", gen: 2, x: 78, y: 62 },
  { id: "a1", name: "Cousins", gen: 3, x: 14, y: 36 },
  { id: "b1", name: "You ✦", gen: 3, x: 44, y: 32 },
  { id: "b2", name: "Siblings", gen: 3, x: 62, y: 34 },
  { id: "c1", name: "Cousins", gen: 3, x: 88, y: 38 },
  { id: "b11", name: "Next generation", gen: 4, x: 40, y: 12 },
  { id: "b21", name: "New branches…", gen: 4, x: 66, y: 12 },
];
const EDGES: [string, string][] = [
  ["root", "a"], ["root", "b"], ["root", "c"], ["a", "a1"], ["b", "b1"], ["b", "b2"],
  ["c", "c1"], ["b1", "b11"], ["b2", "b21"],
];
const byId = Object.fromEntries(NODES.map(n => [n.id, n]));

export function MiniTree() {
  const [active, setActive] = useState("b1");
  const [grown, setGrown] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setGrown(4); return; }
    const id = setInterval(() => setGrown(g => (g >= 4 ? 1 : g + 1)), 1500);
    return () => clearInterval(id);
  }, []);
  const node = byId[active];
  return (
    <div className="relative">
      <svg viewBox="0 0 100 100" className="aspect-[4/3] w-full sm:aspect-[16/10]" role="img" aria-label="Sample family tree with glowing branches">
        <defs>
          <radialGradient id="miniGlow"><stop offset="0%" stopColor="#fff7dd" stopOpacity="0.35" /><stop offset="100%" stopColor="#fff7dd" stopOpacity="0" /></radialGradient>
        </defs>
        <circle cx="50" cy="52" r="46" fill="url(#miniGlow)" />
        {EDGES.map(([f, t]) => {
          const a = byId[f], b = byId[t], visible = b.gen <= grown;
          return (
            <path key={f + t} d={`M ${a.x} ${a.y} Q ${(a.x + b.x) / 2} ${(a.y + b.y) / 2 - 4} ${b.x} ${b.y}`}
              fill="none" stroke="#ffeec2" strokeWidth={active === t || active === f ? 0.9 : 0.5}
              strokeDasharray="60" strokeDashoffset={visible ? 0 : 60}
              opacity={visible ? (active === t || active === f ? 1 : 0.55) : 0}
              style={{ transition: "stroke-dashoffset 1s ease, opacity .6s ease" }} strokeLinecap="round" />
          );
        })}
        {NODES.map(n => (
          <g key={n.id} opacity={n.gen <= grown ? 1 : 0} style={{ transition: "opacity .6s ease" }}>
            <circle cx={n.x} cy={n.y} r={active === n.id ? 4.6 : 3.2} fill="none" stroke="#ffeec2" strokeWidth="0.4" opacity="0.6">
              <animate attributeName="r" values={`${active === n.id ? 4.6 : 3.2};${active === n.id ? 6 : 4.4};${active === n.id ? 4.6 : 3.2}`} dur="2.6s" repeatCount="indefinite" />
            </circle>
            <circle cx={n.x} cy={n.y} r={active === n.id ? 2.2 : 1.6} fill={n.id === "b1" ? "#f9a8d4" : "#fff7dd"} />
          </g>
        ))}
      </svg>
      {/* Accessible node buttons overlaid */}
      {NODES.map(n => (
        <button key={n.id} aria-label={`${n.name}, generation ${n.gen}`}
          onMouseEnter={() => setActive(n.id)} onFocus={() => setActive(n.id)} onClick={() => setActive(n.id)}
          className="absolute h-11 w-11 -translate-x-1/2 -translate-y-1/2 rounded-full focus:outline-none focus:ring-2 focus:ring-ring"
          style={{ left: `${n.x}%`, top: `${n.y * 0.94}%` }} />
      ))}
      <div aria-live="polite" className={cn("mx-auto -mt-2 w-fit max-w-full rounded-full border border-sand-300/40 bg-background/80 px-4 py-2 text-center text-sm backdrop-blur")}>
        <span className="font-semibold text-sand-200">{node.name}</span>
        <span className="text-muted-foreground"> · Generation {node.gen} · sample tree</span>
      </div>
    </div>
  );
}
