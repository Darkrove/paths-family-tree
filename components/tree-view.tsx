"use client";
import { useMemo, useRef, useState } from "react";
import { layoutTree, descendantsOf, type PersonNode, type RelEdge } from "@/lib/tree-layout";
import { initials } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { addPerson, updatePerson, deletePerson } from "@/app/actions";

const GEN_COLORS = ["#ffeec2", "#f3d98b", "#7dd3c8", "#a78bfa", "#f9a8d4", "#93c5fd", "#86efac"];

export function TreeView({ treeId, persons, rels, canEditTree }: {
  treeId: string; persons: PersonNode[]; rels: RelEdge[]; canEditTree: boolean;
}) {
  const placed = useMemo(() => layoutTree(persons, rels), [persons, rels]);
  const byId = useMemo(() => new Map(placed.map(p => [p.id, p])), [placed]);
  const [selectedId, setSelectedId] = useState<string | null>(placed[0]?.id ?? null);
  const [branchRoot, setBranchRoot] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [view, setView] = useState({ x: 0, y: 0, k: 0.85 });
  const [showAdd, setShowAdd] = useState(false);
  const [editing, setEditing] = useState(false);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const selected = selectedId ? byId.get(selectedId) : undefined;
  const highlighted = branchRoot ? descendantsOf(branchRoot, rels) : null;
  const maxGen = placed.reduce((m, p) => Math.max(m, p.generation), 0);
  const matches = query.trim() ? placed.filter(p => p.name.toLowerCase().includes(query.toLowerCase())) : [];

  const dim = (id: string) => (highlighted && !highlighted.has(id)) || (query.trim() && !matches.some(m => m.id === id));

  return (
    <div className="grid min-w-0 gap-4 lg:grid-cols-[1fr_340px]">
      <div className="relative min-w-0 overflow-hidden rounded-xl border bg-night-900">
        {/* Toolbar */}
        <div className="absolute left-3 right-3 top-3 z-10 flex flex-wrap items-center gap-2">
          <Input value={query} onChange={e => setQuery(e.target.value)} placeholder="🔍 Search member…" className="h-10 w-44 bg-background/80 sm:w-56" aria-label="Search member" />
          <Button size="sm" variant="secondary" onClick={() => { setBranchRoot(null); setQuery(""); }}>🌳 View all branches</Button>
          <div className="ml-auto flex gap-1">
            <Button size="sm" variant="secondary" aria-label="Zoom in" onClick={() => setView(v => ({ ...v, k: Math.min(2.2, v.k * 1.2) }))}>＋</Button>
            <Button size="sm" variant="secondary" aria-label="Zoom out" onClick={() => setView(v => ({ ...v, k: Math.max(0.3, v.k / 1.2) }))}>－</Button>
            <Button size="sm" variant="secondary" onClick={() => setView({ x: 0, y: 0, k: 0.85 })}>Reset</Button>
          </div>
        </div>
        {matches.length > 0 && (
          <div className="absolute left-3 top-16 z-10 flex max-w-[calc(100%-1.5rem)] flex-wrap gap-1">
            {matches.slice(0, 6).map(m => (
              <button key={m.id} onClick={() => setSelectedId(m.id)} className="rounded-full border bg-background/90 px-3 py-1 text-xs hover:border-primary">{m.name}</button>
            ))}
          </div>
        )}
        <svg
          viewBox="-520 -560 1040 760" className="h-[68vh] min-h-[440px] w-full cursor-grab touch-none active:cursor-grabbing"
          onPointerDown={e => { drag.current = { x: e.clientX - view.x, y: e.clientY - view.y }; }}
          onPointerMove={e => { if (drag.current) setView(v => ({ ...v, x: e.clientX - drag.current!.x, y: e.clientY - drag.current!.y })); }}
          onPointerUp={() => { drag.current = null; }} onPointerLeave={() => { drag.current = null; }}
          role="img" aria-label="Family tree of light"
        >
          <defs>
            <radialGradient id="treeGlow"><stop offset="0%" stopColor="#fff7dd" stopOpacity="0.5" /><stop offset="100%" stopColor="#f3d98b" stopOpacity="0" /></radialGradient>
          </defs>
          {Array.from({ length: 90 }, (_, i) => (
            <circle key={i} cx={-520 + ((i * 97.3) % 1040)} cy={-560 + ((i * 61.7) % 560)} r={0.8 + (i % 3) * 0.5} fill="#fff" opacity={0.25 + (i % 5) * 0.1} />
          ))}
          <ellipse cx="0" cy="215" rx="560" ry="70" fill="#4a3820" opacity="0.85" />
          <g transform={`translate(${view.x} ${view.y}) scale(${view.k})`}>
            <circle cx="0" cy="-40" r="330" fill="url(#treeGlow)" />
            {/* Trunk */}
            <path d="M0 190 Q -6 60 0 -60" stroke="#ffeec2" strokeWidth="7" fill="none" strokeLinecap="round" opacity="0.9"
              className="cursor-pointer" onClick={() => setBranchRoot(null)} />
            {/* Branches */}
            {rels.map(r => {
              const a = byId.get(r.fromPersonId), b = byId.get(r.toPersonId);
              if (!a || !b) return null;
              const faded = dim(a.id) || dim(b.id);
              return (
                <path key={r.id}
                  d={`M ${a.x} ${a.y} Q ${(a.x + b.x) / 2} ${(a.y + b.y) / 2 - 26} ${b.x} ${b.y}`}
                  stroke={r.type === "SPOUSE" ? "#f9a8d4" : "#ffeec2"} strokeWidth={r.type === "SPOUSE" ? 1.6 : 2.2}
                  strokeDasharray={r.type === "SPOUSE" ? "5 5" : undefined} fill="none" opacity={faded ? 0.12 : 0.75} strokeLinecap="round" />
              );
            })}
            {/* Nodes */}
            {placed.map(p => (
              <g key={p.id} transform={`translate(${p.x} ${p.y})`} opacity={dim(p.id) ? 0.25 : 1}
                className="cursor-pointer" onClick={() => { setSelectedId(p.id); setEditing(false); }}>
                <circle r={selectedId === p.id ? 30 : 24} fill="none" stroke={GEN_COLORS[p.generation % GEN_COLORS.length]} strokeWidth={selectedId === p.id ? 2.6 : 1.2} opacity="0.9" />
                <circle r="21" fill="#121f3a" stroke="#ffeec2" strokeWidth="1" />
                <text textAnchor="middle" dy="5" fill="#faf3e3" fontSize="13" fontWeight="700">{initials(p.name)}</text>
                <text textAnchor="middle" y="42" fill="#faf3e3" fontSize="13.5" fontWeight="600">{p.name}</text>
                {(p.birthYear || p.deathYear) && (
                  <text textAnchor="middle" y="58" fill="#c9c2ae" fontSize="11">{p.birthYear ?? "?"} – {p.deathYear ?? "present"}</text>
                )}
              </g>
            ))}
            {!placed.length && <text textAnchor="middle" y="-40" fill="#faf3e3" fontSize="18">🌱 Add the first ancestor to plant this tree</text>}
          </g>
        </svg>
        <div className="absolute bottom-3 left-3 flex flex-wrap gap-2 text-[11px] text-muted-foreground">
          {Array.from({ length: maxGen + 1 }, (_, g) => (
            <span key={g} className="inline-flex items-center gap-1 rounded-full bg-background/70 px-2 py-1">
              <span className="inline-block size-2.5 rounded-full" style={{ background: GEN_COLORS[g % GEN_COLORS.length] }} /> Gen {g + 1}
            </span>
          ))}
          <span className="rounded-full bg-background/70 px-2 py-1">Drag to pan · tap a member</span>
        </div>
      </div>

      {/* Detail / add panel */}
      <div className="min-w-0 rounded-xl border bg-card/80 p-5 backdrop-blur">
        {selected ? (
          <div className="grid gap-3">
            <div className="flex items-start gap-3">
              <div className="grid size-14 shrink-0 place-items-center rounded-full border-2 font-serif text-lg font-bold" style={{ borderColor: GEN_COLORS[selected.generation % GEN_COLORS.length] }}>{initials(selected.name)}</div>
              <div className="min-w-0">
                <h3 className="truncate font-serif text-xl font-bold">{selected.name}</h3>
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
              <form action={async fd => { await addPerson(treeId, fd); setShowAdd(false); }} className="grid gap-3 border-t pt-4">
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
              <form action={async fd => { await updatePerson(treeId, selected.id, fd); setEditing(false); }} className="grid gap-3 border-t pt-4">
                <h4 className="font-semibold">✏️ Edit member</h4>
                <div className="grid gap-1.5"><Label>Name *</Label><Input name="name" required defaultValue={selected.name} /></div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="grid gap-1.5"><Label>Birth year</Label><Input name="birthYear" inputMode="numeric" defaultValue={selected.birthYear ?? ""} /></div>
                  <div className="grid gap-1.5"><Label>Death year</Label><Input name="deathYear" inputMode="numeric" defaultValue={selected.deathYear ?? ""} /></div>
                </div>
                <div className="grid gap-1.5"><Label>Gender</Label><Input name="gender" defaultValue={selected.gender ?? ""} placeholder="optional" /></div>
                <div className="grid gap-1.5"><Label>Notes</Label><Textarea name="notes" defaultValue={selected.notes ?? ""} /></div>
                <Button type="submit">Save changes</Button>
                <Button type="button" variant="destructive" onClick={async () => { if (confirm(`Remove ${selected.name} from this tree?`)) { await deletePerson(treeId, selected.id); setSelectedId(null); } }}>🗑️ Remove member</Button>
              </form>
            )}
          </div>
        ) : (
          <div className="grid gap-3">
            <h3 className="font-serif text-xl font-bold">🌱 An empty desert… for now</h3>
            <p className="text-sm text-muted-foreground">Add the first ancestor and your tree of light will begin to grow.</p>
            {canEditTree && (
              <form action={async fd => { await addPerson(treeId, fd); }} className="grid gap-3">
                <input type="hidden" name="relation" value="root" />
                <div className="grid gap-1.5"><Label>Ancestor name *</Label><Input name="name" required /></div>
                <div className="grid gap-1.5"><Label>Birth year</Label><Input name="birthYear" inputMode="numeric" /></div>
                <Button type="submit">🌳 Plant the trunk</Button>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
