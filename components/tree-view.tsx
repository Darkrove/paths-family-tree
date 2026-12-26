"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { layoutTree, descendantsOf, type PersonNode, type RelEdge } from "@/lib/tree-layout";
import { initials } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ConfirmDialog, type ConfirmState } from "@/components/confirm-dialog";
import { addPerson, updatePerson, deletePerson } from "@/app/actions";
import dynamic from "next/dynamic";
import type { Tree3DHandle } from "@/components/tree-3d";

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

const GEN_COLORS = ["#ffeec2", "#f3d98b", "#7dd3c8", "#a78bfa", "#f9a8d4", "#93c5fd", "#86efac"];

/** Full-card animated starfield: twinkling stars + drifting aurora glow. */
function Starfield() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0, h = 0, raf = 0, t = 0;
    type Star = { x: number; y: number; r: number; phase: number; speed: number; hue: number };
    let stars: Star[] = [];
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      w = rect.width; h = rect.height;
      canvas.width = Math.max(1, w * dpr); canvas.height = Math.max(1, h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.round(Math.min(340, Math.max(140, (w * h) / 2600)));
      stars = Array.from({ length: count }, (_, i) => ({
        x: ((i * 137.508) % 1000) / 1000 * w + ((i * 53) % 37),
        y: ((i * 89.31) % 1000) / 1000 * h + ((i * 29) % 31),
        r: 0.5 + ((i * 7) % 10) / 6,
        phase: (i * 0.618) % (Math.PI * 2),
        speed: 0.4 + ((i * 13) % 10) / 9,
        hue: i % 9,
      }));
    };
    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      // Nebula / aurora washes
      const blobs: [number, number, number, string][] = [
        [w * 0.22, h * 0.18, w * 0.55, "rgba(125,211,200,0.10)"],
        [w * 0.82, h * 0.12, w * 0.5, "rgba(167,139,250,0.12)"],
        [w * 0.5, h * 0.45, w * 0.62, "rgba(243,217,139,0.10)"],
        [w * 0.65, h * 0.9, w * 0.55, "rgba(249,168,212,0.07)"],
      ];
      for (const [x, y, r, color] of blobs) {
        const drift = reduced ? 0 : Math.sin(t * 0.00012 + x) * 24;
        const g = ctx.createRadialGradient(x + drift, y, 0, x + drift, y, r);
        g.addColorStop(0, color); g.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      }
      for (const s of stars) {
        const tw = reduced ? 0.75 : 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * 0.001 * s.speed + s.phase));
        ctx.globalAlpha = tw;
        ctx.fillStyle = s.hue === 0 ? "#ffeec2" : s.hue === 1 ? "#a5f3fc" : "#ffffff";
        ctx.beginPath(); ctx.arc(s.x % w, s.y % h, s.r, 0, Math.PI * 2); ctx.fill();
        if (s.r > 1.5) { // sparkle cross on bright stars
          ctx.globalAlpha = tw * 0.5;
          ctx.strokeStyle = "#fff7dd"; ctx.lineWidth = 0.6;
          const L = s.r * 4;
          ctx.beginPath();
          ctx.moveTo(s.x % w - L, s.y % h); ctx.lineTo(s.x % w + L, s.y % h);
          ctx.moveTo(s.x % w, s.y % h - L); ctx.lineTo(s.x % w, s.y % h + L);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
    };
    const loop = (now: number) => { t = now; draw(); raf = requestAnimationFrame(loop); };
    resize(); draw();
    const ro = new ResizeObserver(() => { resize(); draw(); });
    ro.observe(canvas);
    if (!reduced) raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, []);
  return <canvas ref={ref} aria-hidden className="absolute inset-0 h-full w-full" />;
}

export function TreeView({ treeId, persons, rels, canEditTree }: {
  treeId: string; persons: PersonNode[]; rels: RelEdge[]; canEditTree: boolean;
}) {
  const placed = useMemo(() => layoutTree(persons, rels), [persons, rels]);
  const byId = useMemo(() => new Map(placed.map(p => [p.id, p])), [placed]);
  const [selectedId, setSelectedId] = useState<string | null>(placed[0]?.id ?? null);
  const [branchRoot, setBranchRoot] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [view, setView] = useState({ x: 0, y: 0, k: 1 });
  const [showAdd, setShowAdd] = useState(false);
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState<ConfirmState | null>(null);
  const [mode, setMode] = useState<"3d" | "2d">("3d");
  const tree3dRef = useRef<Tree3DHandle>(null);
  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const selected = selectedId ? byId.get(selectedId) : undefined;
  const highlighted = branchRoot ? descendantsOf(branchRoot, rels) : null;
  const maxGen = placed.reduce((m, p) => Math.max(m, p.generation), 0);
  const matches = query.trim() ? placed.filter(p => p.name.toLowerCase().includes(query.toLowerCase())) : [];
  const dim = (id: string) => (highlighted && !highlighted.has(id)) || (query.trim() && !matches.some(m => m.id === id));
  const dimmedSet = useMemo(() => new Set(placed.filter(p => dim(p.id)).map(p => p.id)), [placed, highlighted, query, matches]);

  // Auto-fit: viewBox hugs the content so small trees fill the card.
  const bounds = useMemo(() => {
    if (!placed.length) return { x: -400, y: -80, w: 800, h: 520 };
    const xs = placed.map(p => p.x), ys = placed.map(p => p.y);
    const padX = 150, top = 120, bottom = 150;
    const minX = Math.min(...xs) - padX, maxX = Math.max(...xs) + padX;
    const minY = Math.min(...ys) - top, maxY = Math.max(...ys) + bottom;
    // Keep a minimum stage so 1-5 members don't look lost / oversized.
    const w = Math.max(maxX - minX, 760), h = Math.max(maxY - minY, 560);
    return { x: (minX + maxX) / 2 - w / 2, y: minY - Math.max(0, (h - (maxY - minY)) / 3), w, h };
  }, [placed]);

  useEffect(() => { setView({ x: 0, y: 0, k: 1 }); }, [persons.length]);
  useEffect(() => {
    if (selectedId && !byId.has(selectedId)) setSelectedId(placed[0]?.id ?? null);
  }, [byId, placed, selectedId]);

  const nodeR = placed.length <= 6 ? 40 : placed.length <= 12 ? 35 : placed.length <= 25 ? 30 : 26;

  /** Intercept a form submit, show AlertDialog summary, run on confirm. */
  const confirmForm = (
    build: (fd: FormData) => ConfirmState,
  ) => (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setConfirm(build(fd));
  };

  return (
    <div className="grid min-w-0 gap-4 lg:grid-cols-[1fr_340px]">
      <div className="relative min-w-0 overflow-hidden rounded-xl border bg-night-950 shadow-[inset_0_0_120px_rgba(0,0,0,0.55)]">
        <Starfield />
        <div className="absolute left-3 right-3 top-3 z-10 flex flex-wrap items-center gap-2">
          <Input value={query} onChange={e => setQuery(e.target.value)} placeholder="🔍 Search member…" className="h-10 w-44 bg-background/80 backdrop-blur sm:w-56" aria-label="Search member" />
          <Button size="sm" variant="secondary" onClick={() => { setBranchRoot(null); setQuery(""); }}>🌳 View all branches</Button>
          <div className="ml-auto flex gap-1">
            <Button size="sm" variant={mode === "3d" ? "default" : "secondary"} aria-pressed={mode === "3d"} onClick={() => setMode("3d")}>🌌 3D</Button>
            <Button size="sm" variant={mode === "2d" ? "default" : "secondary"} aria-pressed={mode === "2d"} onClick={() => setMode("2d")}>2D</Button>
            <Button size="sm" variant="secondary" aria-label="Zoom in" onClick={() => mode === "3d" ? tree3dRef.current?.zoomIn() : setView(v => ({ ...v, k: Math.min(2.6, v.k * 1.2) }))}>＋</Button>
            <Button size="sm" variant="secondary" aria-label="Zoom out" onClick={() => mode === "3d" ? tree3dRef.current?.zoomOut() : setView(v => ({ ...v, k: Math.max(0.35, v.k / 1.2) }))}>－</Button>
            <Button size="sm" variant="secondary" onClick={() => mode === "3d" ? tree3dRef.current?.fit() : setView({ x: 0, y: 0, k: 1 })}>Fit</Button>
          </div>
        </div>
        {matches.length > 0 && (
          <div className="absolute left-3 top-16 z-10 flex max-w-[calc(100%-1.5rem)] flex-wrap gap-1">
            {matches.slice(0, 6).map(m => (
              <button key={m.id} onClick={() => setSelectedId(m.id)} className="rounded-full border bg-background/90 px-3 py-1 text-xs backdrop-blur hover:border-primary">{m.name}</button>
            ))}
          </div>
        )}
        {mode === "3d" && (
          <div className="relative h-[72vh] min-h-[480px] w-full">
            <Tree3D
              ref={tree3dRef}
              placed={placed}
              rels={rels}
              selectedId={selectedId}
              dimmed={dimmedSet}
              onSelect={id => { setSelectedId(id); setEditing(false); }}
              onFail={() => setMode("2d")}
            />
          </div>
        )}
        <svg
          style={{ display: mode === "3d" ? "none" : undefined }}
          viewBox={`${bounds.x} ${bounds.y} ${bounds.w} ${bounds.h}`}
          preserveAspectRatio="xMidYMid meet"
          className="relative h-[72vh] min-h-[480px] w-full cursor-grab touch-none active:cursor-grabbing"
          onPointerDown={e => { drag.current = { x: e.clientX - view.x, y: e.clientY - view.y, moved: false }; }}
          onPointerMove={e => {
            const d = drag.current;
            if (!d) return;
            d.moved = true;
            const x = e.clientX - d.x;
            const y = e.clientY - d.y;
            setView(v => ({ ...v, x, y }));
          }}
          onPointerUp={() => { drag.current = null; }} onPointerLeave={() => { drag.current = null; }}
          onWheel={e => setView(v => ({ ...v, k: Math.min(2.6, Math.max(0.35, v.k * (e.deltaY < 0 ? 1.08 : 0.93))) }))}
          role="img" aria-label="Family tree of light"
        >
          <defs>
            <radialGradient id="nodeGlow">
              <stop offset="0%" stopColor="#fff7dd" stopOpacity="0.55" />
              <stop offset="55%" stopColor="#f3d98b" stopOpacity="0.18" />
              <stop offset="100%" stopColor="#f3d98b" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="branchGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fff3cf" />
              <stop offset="100%" stopColor="#dbb96e" />
            </linearGradient>
          </defs>
          <g
            transform={`translate(${view.x} ${view.y}) scale(${view.k})`}
            style={{ transformOrigin: "0 0", transition: drag.current ? undefined : "transform .35s ease" }}
          >
            {/* Generation level guides */}
            {Array.from({ length: maxGen + 1 }, (_, g) => {
              const y = placed.find(p => p.generation === g)?.y;
              if (y === undefined) return null;
              return (
                <g key={g} opacity="0.5">
                  <line x1={bounds.x + 30} x2={bounds.x + bounds.w - 30} y1={y} y2={y} stroke="#dbb96e" strokeWidth="0.7" strokeDasharray="2 9" />
                  <text x={bounds.x + 36} y={y - 10} fill="#c9c2ae" fontSize="12" letterSpacing="2">GEN {g + 1}</text>
                </g>
              );
            })}
            {/* Trunk glow rising to the ancestor */}
            {placed.filter(p => p.generation === 0).slice(0, 1).map(root => (
              <g key={`trunk-${root.id}`}>
                <circle cx={root.x} cy={root.y} r={nodeR * 3.4} fill="url(#nodeGlow)" className="animate-pulse-glow" />
                <path d={`M ${root.x} ${bounds.y + bounds.h - 6} Q ${root.x - 10} ${(root.y + bounds.y + bounds.h) / 2} ${root.x} ${root.y + nodeR}`}
                  stroke="url(#branchGrad)" strokeWidth="5" fill="none" strokeLinecap="round" opacity="0.35" />
              </g>
            ))}
            {/* Branches */}
            {rels.map((r, idx) => {
              const a = byId.get(r.fromPersonId), b = byId.get(r.toPersonId);
              if (!a || !b) return null;
              const faded = dim(a.id) || dim(b.id);
              const spouse = r.type === "SPOUSE";
              const d = spouse
                ? `M ${a.x} ${a.y} Q ${(a.x + b.x) / 2} ${Math.min(a.y, b.y) - 34} ${b.x} ${b.y}`
                : `M ${a.x} ${a.y + nodeR * 0.7} C ${a.x} ${(a.y + b.y) / 2}, ${b.x} ${(a.y + b.y) / 2}, ${b.x} ${b.y - nodeR * 0.7}`;
              return (
                <g key={r.id} opacity={faded ? 0.1 : 1} style={{ transition: "opacity .4s ease" }}>
                  <path d={d} stroke={spouse ? "#f9a8d4" : "url(#branchGrad)"}
                    strokeWidth={spouse ? 2 : 3} fill="none" strokeLinecap="round" opacity="0.85"
                    pathLength={1} className="tree-branch" style={{ animationDelay: `${0.15 + idx * 0.08}s` }} />
                  {!spouse && (
                    <path d={d} stroke="#fff7dd" strokeWidth="1.4" fill="none" strokeLinecap="round"
                      strokeDasharray="0.02 0.1" pathLength={1} className="tree-flow" opacity="0.9" />
                  )}
                  {spouse && (
                    <text x={(a.x + b.x) / 2} y={Math.min(a.y, b.y) - 26} textAnchor="middle" fontSize="15" fill="#f9a8d4">♥</text>
                  )}
                </g>
              );
            })}
            {/* Nodes */}
            {placed.map((p, i) => {
              const color = GEN_COLORS[p.generation % GEN_COLORS.length];
              const isSel = selectedId === p.id;
              return (
                <g key={p.id} transform={`translate(${p.x} ${p.y})`}
                  opacity={dim(p.id) ? 0.22 : 1}
                  className="tree-node cursor-pointer"
                  style={{ animationDelay: `${p.generation * 0.22 + (i % 6) * 0.07}s`, transition: "opacity .4s ease" }}
                  onClick={() => { if (!drag.current?.moved) { setSelectedId(p.id); setEditing(false); } }}
                  role="button" aria-label={p.name} tabIndex={0}
                  onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSelectedId(p.id); } }}
                >
                  <circle r={nodeR * 1.9} fill="url(#nodeGlow)" className={isSel ? "animate-pulse-glow" : undefined} />
                  {isSel && <circle r={nodeR + 9} fill="none" stroke={color} strokeWidth="2" className="tree-pulse-ring" />}
                  <circle r={nodeR + 4} fill="none" stroke={color} strokeWidth={isSel ? 3 : 1.6} opacity="0.95" />
                  <circle r={nodeR} fill="#101d38" stroke="#ffeec2" strokeWidth="1.2" />
                  <text textAnchor="middle" dy={nodeR * 0.18} fill="#faf3e3" fontSize={nodeR * 0.52} fontWeight="700" fontFamily="Georgia, serif">{initials(p.name)}</text>
                  <text textAnchor="middle" y={nodeR + 24} fill="#faf3e3" fontSize="16" fontWeight="600"
                    style={{ paintOrder: "stroke", stroke: "rgba(6,13,29,0.9)", strokeWidth: 4 }}>{p.name}</text>
                  {(p.birthYear || p.deathYear) && (
                    <text textAnchor="middle" y={nodeR + 43} fill="#d8cfb4" fontSize="12.5"
                      style={{ paintOrder: "stroke", stroke: "rgba(6,13,29,0.9)", strokeWidth: 4 }}>
                      {p.birthYear ?? "?"} – {p.deathYear ?? "present"}
                    </text>
                  )}
                </g>
              );
            })}
            {!placed.length && (
              <text textAnchor="middle" x="0" y="120" fill="#faf3e3" fontSize="20" fontFamily="Georgia, serif">
                🌱 Add the first ancestor to plant this tree
              </text>
            )}
          </g>
        </svg>
        <div className="absolute bottom-3 left-3 flex flex-wrap gap-2 text-[11px] text-muted-foreground">
          {Array.from({ length: maxGen + 1 }, (_, g) => (
            <span key={g} className="inline-flex items-center gap-1 rounded-full bg-background/70 px-2 py-1 backdrop-blur">
              <span className="inline-block size-2.5 rounded-full" style={{ background: GEN_COLORS[g % GEN_COLORS.length] }} /> Gen {g + 1}
            </span>
          ))}
          <span className="rounded-full bg-background/70 px-2 py-1 backdrop-blur">{mode === "3d" ? "Drag to orbit · pinch/scroll to zoom · move on sand for dust waves · tap a member" : "Drag to pan · scroll to zoom · tap a member"}</span>
        </div>
      </div>

      {/* Detail / add panel */}
      <div className="min-w-0 rounded-xl border bg-card/80 p-5 backdrop-blur">
        {selected ? (
          <div className="grid gap-3">
            <div className="flex items-start gap-3">
              <div className="grid size-14 shrink-0 place-items-center rounded-full border-2 font-serif text-lg font-bold shadow-[0_0_24px_rgba(219,185,110,0.35)]" style={{ borderColor: GEN_COLORS[selected.generation % GEN_COLORS.length] }}>{initials(selected.name)}</div>
              <div className="min-w-0">
                <h3 className="break-words font-serif text-xl font-bold">{selected.name}</h3>
                <Badge>Generation {selected.generation + 1}</Badge>
              </div>
            </div>
            <p className="text-sm text-muted-foreground">
              {selected.birthYear ? `Born ${selected.birthYear}` : "Birth year unknown"}
              {selected.deathYear ? ` · Died ${selected.deathYear}` : ""}
              {selected.gender ? ` · ${selected.gender}` : ""}
            </p>
            {selected.notes && <p className="whitespace-pre-wrap text-sm">{selected.notes}</p>}
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" onClick={() => setBranchRoot(selected.id)}>🌿 View this branch</Button>
              {canEditTree && <Button size="sm" onClick={() => { setShowAdd(s => !s); setEditing(false); }}>＋ Add relative</Button>}
              {canEditTree && <Button size="sm" variant="outline" onClick={() => { setEditing(s => !s); setShowAdd(false); }}>✏️ Edit</Button>}
            </div>
            {!canEditTree && <p className="rounded-md bg-secondary/60 px-3 py-2 text-xs text-muted-foreground">👀 View-only access — ask an admin for editor rights to grow this tree.</p>}

            {canEditTree && showAdd && (
              <form
                onSubmit={confirmForm(fd => ({
                  title: "🌱 Grow this branch?",
                  description: <>Add <strong>{String(fd.get("name") || "this member")}</strong> as the {String(fd.get("relation"))} of <strong>{selected.name}</strong>?</>,
                  actionLabel: "🌿 Add to tree",
                  onConfirm: async () => { await addPerson(treeId, fd); setShowAdd(false); },
                }))}
                className="grid gap-3 border-t pt-4"
              >
                <h4 className="font-semibold">🌱 Grow a new branch</h4>
                <input type="hidden" name="anchorId" value={selected.id} />
                <div className="grid gap-1.5"><Label>Relation to {selected.name}</Label>
                  <Select name="relation" defaultValue="child">
                    <option value="child">Child</option><option value="spouse">Spouse</option>
                    <option value="parent">Parent</option><option value="sibling">Sibling</option>
                  </Select></div>
                <div className="grid gap-1.5"><Label>Name *</Label><Input name="name" required placeholder="Full name" /></div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="grid gap-1.5"><Label>Birth year</Label><Input name="birthYear" inputMode="numeric" placeholder="e.g. 1990" /></div>
                  <div className="grid gap-1.5"><Label>Death year</Label><Input name="deathYear" inputMode="numeric" placeholder="if applicable" /></div>
                </div>
                <div className="grid gap-1.5"><Label>Notes</Label><Textarea name="notes" placeholder="A memory, place, story…" /></div>
                <Button type="submit">🌿 Add to tree</Button>
              </form>
            )}
            {canEditTree && editing && (
              <div className="grid gap-3 border-t pt-4">
                <form
                  onSubmit={confirmForm(fd => ({
                    title: "✏️ Save these changes?",
                    description: <>Update <strong>{selected.name}</strong>{String(fd.get("name")) !== selected.name ? <> to <strong>{String(fd.get("name"))}</strong></> : null}? The tree will show the new details for everyone.</>,
                    actionLabel: "Save changes",
                    onConfirm: async () => { await updatePerson(treeId, selected.id, fd); setEditing(false); },
                  }))}
                  className="grid gap-3"
                >
                  <h4 className="font-semibold">✏️ Edit member</h4>
                  <div className="grid gap-1.5"><Label>Name *</Label><Input name="name" required defaultValue={selected.name} /></div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="grid gap-1.5"><Label>Birth year</Label><Input name="birthYear" inputMode="numeric" defaultValue={selected.birthYear ?? ""} /></div>
                    <div className="grid gap-1.5"><Label>Death year</Label><Input name="deathYear" inputMode="numeric" defaultValue={selected.deathYear ?? ""} /></div>
                  </div>
                  <div className="grid gap-1.5"><Label>Gender</Label><Input name="gender" defaultValue={selected.gender ?? ""} placeholder="optional" /></div>
                  <div className="grid gap-1.5"><Label>Notes</Label><Textarea name="notes" defaultValue={selected.notes ?? ""} /></div>
                  <Button type="submit">Save changes</Button>
                </form>
                <Button
                  type="button" variant="destructive"
                  onClick={() => setConfirm({
                    title: `🗑️ Remove ${selected.name}?`,
                    description: <>{selected.name} and their branch links will be removed from this tree for everyone. This cannot be undone.</>,
                    actionLabel: "Yes, remove member",
                    destructive: true,
                    onConfirm: async () => { await deletePerson(treeId, selected.id); setSelectedId(null); setEditing(false); },
                  })}
                >
                  🗑️ Remove member
                </Button>
              </div>
            )}
          </div>
        ) : (
          <div className="grid gap-3">
            <h3 className="font-serif text-xl font-bold">🌱 An empty desert… for now</h3>
            <p className="text-sm text-muted-foreground">Add the first ancestor and your tree of light will begin to grow.</p>
            {canEditTree && (
              <form
                onSubmit={confirmForm(fd => ({
                  title: "🌳 Plant this tree?",
                  description: <>Make <strong>{String(fd.get("name") || "this ancestor")}</strong> the trunk of this world of Paths?</>,
                  actionLabel: "🌳 Plant the trunk",
                  onConfirm: async () => { await addPerson(treeId, fd); },
                }))}
                className="grid gap-3"
              >
                <input type="hidden" name="relation" value="root" />
                <div className="grid gap-1.5"><Label>Ancestor name *</Label><Input name="name" required /></div>
                <div className="grid gap-1.5"><Label>Birth year</Label><Input name="birthYear" inputMode="numeric" /></div>
                <Button type="submit">🌳 Plant the trunk</Button>
              </form>
            )}
          </div>
        )}
      </div>

      <ConfirmDialog state={confirm} onClose={() => setConfirm(null)} />
    </div>
  );
}
