export interface PersonNode { id: string; name: string; birthYear: number | null; deathYear: number | null; gender: string | null; notes: string | null; photoUrl: string | null; }
export interface RelEdge { id: string; fromPersonId: string; toPersonId: string; type: "PARENT" | "SPOUSE"; }
export interface Placed extends PersonNode { x: number; y: number; generation: number; angle: number; }

/**
 * Radial Paths layout: ancestors near the trunk (centre), each generation
 * one ring further out. Children split their parent's angular sector;
 * spouses sit beside their partner.
 */
export function layoutTree(persons: PersonNode[], rels: RelEdge[]): Placed[] {
  if (!persons.length) return [];
  const byId = new Map(persons.map(p => [p.id, p]));
  const children = new Map<string, string[]>(), parents = new Map<string, string[]>(), spouses = new Map<string, string[]>();
  for (const r of rels) {
    if (r.type === "PARENT") {
      children.set(r.fromPersonId, [...(children.get(r.fromPersonId) ?? []), r.toPersonId]);
      parents.set(r.toPersonId, [...(parents.get(r.toPersonId) ?? []), r.fromPersonId]);
    } else {
      spouses.set(r.fromPersonId, [...(spouses.get(r.fromPersonId) ?? []), r.toPersonId]);
      spouses.set(r.toPersonId, [...(spouses.get(r.toPersonId) ?? []), r.fromPersonId]);
    }
  }
  // Generation = longest parent chain from a root.
  const gen = new Map<string, number>();
  const computeGen = (id: string, seen = new Set<string>()): number => {
    if (gen.has(id)) return gen.get(id)!;
    if (seen.has(id)) return 0; seen.add(id);
    const ps = parents.get(id) ?? [];
    const g = ps.length ? Math.max(...ps.map(p => computeGen(p, seen))) + 1 : 0;
    gen.set(id, g); return g;
  };
  persons.forEach(p => computeGen(p.id));

  const roots = persons.filter(p => !(parents.get(p.id)?.length) && !(spouses.get(p.id) ?? []).some(s => (parents.get(s)?.length ?? 0) > 0 && gen.get(s)! < gen.get(p.id)!));
  const placed = new Map<string, Placed>();
  const RING = 150;
  const leafWeight = (id: string, seen = new Set<string>()): number => {
    if (seen.has(id)) return 1; seen.add(id);
    const kids = [...new Set((children.get(id) ?? []).concat((spouses.get(id) ?? []).flatMap(s => children.get(s) ?? [])))];
    return kids.length ? kids.reduce((a, k) => a + leafWeight(k, seen), 0) : 1;
  };
  const place = (id: string, a0: number, a1: number) => {
    if (placed.has(id)) return;
    const angle = (a0 + a1) / 2, g = gen.get(id) ?? 0, r = g === 0 ? 0 : 90 + g * RING;
    placed.set(id, { ...byId.get(id)!, x: Math.cos(angle) * r, y: Math.sin(angle) * r - (g === 0 ? 0 : 40), generation: g, angle });
    // Spouse beside partner
    for (const s of spouses.get(id) ?? []) {
      if (!placed.has(s)) {
        const sa = angle + 0.16, sr = Math.max(r, 90);
        placed.set(s, { ...byId.get(s)!, x: Math.cos(sa) * sr, y: Math.sin(sa) * sr - 40, generation: (parents.get(s)?.length ? gen.get(s) : g) ?? g, angle: sa });
      }
    }
    const kids = [...new Set((children.get(id) ?? []).concat((spouses.get(id) ?? []).flatMap(s => children.get(s) ?? [])))].filter(k => !placed.has(k));
    if (!kids.length) return;
    const total = kids.reduce((a, k) => a + leafWeight(k), 0);
    let cur = a0;
    for (const k of kids) { const span = (a1 - a0) * (leafWeight(k) / total); place(k, cur, cur + span); cur += span; }
  };
  const rootList = roots.length ? roots : [persons[0]];
  const totalW = rootList.reduce((a, r) => a + leafWeight(r.id), 0);
  let cur = -Math.PI / 2 - Math.PI * 0.85;
  const spanAll = Math.PI * 1.7;
  for (const r of rootList) { const span = spanAll * (leafWeight(r.id) / totalW); place(r.id, cur, cur + span); cur += span; }
  // Any unplaced (disconnected) — outer ring
  let i = 0;
  for (const p of persons) if (!placed.has(p.id)) {
    const a = -Math.PI / 2 + (i++) * 0.5, g = gen.get(p.id) ?? 1, r = 90 + g * RING;
    placed.set(p.id, { ...p, x: Math.cos(a) * r, y: Math.sin(a) * r - 40, generation: g, angle: a });
  }
  return [...placed.values()];
}

export function descendantsOf(id: string, rels: RelEdge[]): Set<string> {
  const children = new Map<string, string[]>();
  rels.filter(r => r.type === "PARENT").forEach(r => children.set(r.fromPersonId, [...(children.get(r.fromPersonId) ?? []), r.toPersonId]));
  const out = new Set<string>([id]); const queue = [id];
  while (queue.length) { const c = queue.shift()!; for (const k of children.get(c) ?? []) if (!out.has(k)) { out.add(k); queue.push(k); } }
  return out;
}
