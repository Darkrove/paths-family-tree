"use client";
import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import { layoutTree, type PersonNode, type RelEdge } from "@/lib/tree-layout";

const Tree3D = dynamic(() => import("@/components/tree-3d"), {
  ssr: false,
  loading: () => (
    <div className="absolute inset-0 grid place-items-center bg-[#07182e]">
      <div className="animate-pulse text-center">
        <div className="text-4xl">🌌</div>
        <p className="mt-2 text-sm text-cyan-100/80">Entering the World of Paths…</p>
      </div>
    </div>
  ),
});

/**
 * Homepage demo: the ACTUAL 3D World of Paths tree (same component as the
 * logged-in tree page) rendering a fictional sample family — no login or
 * database needed. Drag to orbit, pinch/scroll to zoom, tap a glowing orb.
 */
const person = (id: string, name: string, birthYear: number): PersonNode => ({
  id, name, birthYear, deathYear: null, gender: null, notes: null, photoUrl: null,
});
const SAMPLE_PERSONS: PersonNode[] = [
  // Generation 1 — roots at the trunk
  person("arman", "Arman Vale", 1940), person("sara", "Sara Vale", 1943),
  // Generation 2 — four children and their spouses
  person("bilal", "Bilal Vale", 1965), person("nadia", "Nadia Vale", 1968),
  person("tariq", "Tariq Vale", 1967), person("zara", "Zara Vale", 1970),
  person("omar", "Omar Vale", 1971), person("yusra", "Yusra Vale", 1973),
  person("lina", "Lina Vale", 1974), person("karim", "Karim Vale", 1972),
  // Generation 3 — branches reaching into the sky
  person("maya", "Maya Vale", 1992), person("adam", "Adam Vale", 1995),
  person("sana", "Sana Vale", 1994), person("rayan", "Rayan Vale", 1997),
  person("leo", "Leo Vale", 1996), person("nia", "Nia Vale", 1999),
  person("sami", "Sami Vale", 2001),
];
const edge = (from: string, to: string, type: RelEdge["type"]): RelEdge =>
  ({ id: `${from}-${to}-${type}`, fromPersonId: from, toPersonId: to, type });
const SAMPLE_RELS: RelEdge[] = [
  edge("arman", "sara", "SPOUSE"),
  edge("bilal", "nadia", "SPOUSE"), edge("tariq", "zara", "SPOUSE"),
  edge("omar", "yusra", "SPOUSE"), edge("lina", "karim", "SPOUSE"),
  ...["bilal", "tariq", "omar", "lina"].flatMap(kid => [edge("arman", kid, "PARENT"), edge("sara", kid, "PARENT")]),
  edge("bilal", "maya", "PARENT"), edge("nadia", "maya", "PARENT"),
  edge("bilal", "adam", "PARENT"), edge("nadia", "adam", "PARENT"),
  edge("tariq", "sana", "PARENT"), edge("zara", "sana", "PARENT"),
  edge("tariq", "rayan", "PARENT"), edge("zara", "rayan", "PARENT"),
  edge("omar", "leo", "PARENT"), edge("yusra", "leo", "PARENT"),
  edge("omar", "nia", "PARENT"), edge("yusra", "nia", "PARENT"),
  edge("lina", "sami", "PARENT"), edge("karim", "sami", "PARENT"),
];

export function MiniTree() {
  const placed = useMemo(() => layoutTree(SAMPLE_PERSONS, SAMPLE_RELS), []);
  const dimmed = useMemo(() => new Set<string>(), []);
  const [selectedId, setSelectedId] = useState<string | null>("arman");
  const [failed, setFailed] = useState(false);
  const selected = placed.find(p => p.id === selectedId);
  return (
    <div>
      <div className="relative aspect-[4/5] w-full overflow-hidden rounded-2xl border border-cyan-200/20 bg-[#07182e] sm:aspect-[16/10]">
        {failed ? (
          <div className="absolute inset-0 grid place-items-center px-6 text-center">
            <p className="text-sm text-cyan-100/80">
              🌌 Your browser could not start the 3D world — sign in to explore your own tree of light.
            </p>
          </div>
        ) : (
          <Tree3D placed={placed} rels={SAMPLE_RELS} selectedId={selectedId}
            dimmed={dimmed} onSelect={setSelectedId} onFail={() => setFailed(true)} />
        )}
        <div className="pointer-events-none absolute left-3 top-3 rounded-full border border-cyan-200/30 bg-[#04101f]/70 px-3 py-1 text-xs text-cyan-50 backdrop-blur">
          ✨ Sample family · 17 members
        </div>
      </div>
      <div aria-live="polite" className="mx-auto mt-4 w-fit max-w-full rounded-full border border-sand-300/40 bg-background/80 px-4 py-2 text-center text-sm backdrop-blur">
        {selected ? (
          <>
            <span className="font-semibold text-sand-200">{selected.name}</span>
            <span className="text-muted-foreground"> · Generation {selected.generation + 1} · sample tree</span>
          </>
        ) : (
          <span className="text-muted-foreground">Tap a glowing member</span>
        )}
      </div>
      <p className="mt-2 text-center text-xs text-muted-foreground">
        Drag to orbit · pinch or scroll to zoom · move over the sand for dust waves · tap a member to fly to them
      </p>
    </div>
  );
}
