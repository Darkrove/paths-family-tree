export interface PersonNode { id: string; name: string; birthYear: number | null; deathYear: number | null; gender: string | null; notes: string | null; photoUrl: string | null; }
export interface RelEdge { id: string; fromPersonId: string; toPersonId: string; type: "PARENT" | "SPOUSE"; }
export interface Placed extends PersonNode { x: number; y: number; generation: number; angle: number; }

export function buildMaps(persons: PersonNode[], rels: RelEdge[]) {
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
  return { children, parents, spouses };
}

/**
 * Classic tree format: ancestors at the top (trunk), each generation one
 * level below, spouses side by side, children centred under their parents.
 * Spacing adapts to member count so a small tree still fills the card.
 */
export function layoutTree(persons: PersonNode[], rels: RelEdge[]): Placed[] {
  if (!persons.length) return [];
  const byId = new Map(persons.map(p => [p.id, p]));
  const { children, parents, spouses } = buildMaps(persons, rels);

  const gen = new Map<string, number>();
  const computeGen = (id: string, seen = new Set<string>()): number => {
    if (gen.has(id)) return gen.get(id)!;
    if (seen.has(id)) return 0; seen.add(id);
    const ps = parents.get(id) ?? [];
    let g: number;
    if (ps.length) g = Math.max(...ps.map(p => computeGen(p, seen))) + 1;
    else {
      const partner = (spouses.get(id) ?? []).find(s => (parents.get(s)?.length ?? 0) > 0);
      g = partner ? computeGen(partner, seen) : 0;
    }
    gen.set(id, g); return g;
  };
  persons.forEach(p => computeGen(p.id));

  const n = persons.length;
  const DX = n <= 6 ? 230 : n <= 12 ? 200 : n <= 25 ? 172 : 148;
  const DY = n <= 6 ? 215 : n <= 12 ? 195 : 175;
  const SPOUSE_GAP = DX * 0.62;

  const placed = new Map<string, Placed>();
  const unitChildren = (id: string, partnerIds: string[]) =>
    [...new Set([id, ...partnerIds].flatMap(m => children.get(m) ?? []))];

  const widthCache = new Map<string, number>();
  const unitWidth = (id: string, seen = new Set<string>()): number => {
    if (widthCache.has(id)) return widthCache.get(id)!;
    if (seen.has(id)) return DX; seen.add(id);
    const partners = (spouses.get(id) ?? []).filter(s => !placed.has(s));
    const own = DX + partners.length * SPOUSE_GAP;
    const kids = unitChildren(id, partners);
    const kidsWidth = kids.reduce((a, k) => a + unitWidth(k, seen), 0);
    const w = Math.max(own, kidsWidth);
    widthCache.set(id, w);
    return w;
  };

  const place = (id: string, centreX: number) => {
    if (placed.has(id)) return;
    const partners = (spouses.get(id) ?? []).filter(s => !placed.has(s) && s !== id);
    const g = gen.get(id) ?? 0;
    const unitW = DX + partners.length * SPOUSE_GAP;
    const startX = centreX - unitW / 2 + DX / 2;
    placed.set(id, { ...byId.get(id)!, x: startX, y: g * DY, generation: g, angle: 0 });
    partners.forEach((s, i) => {
      placed.set(s, { ...byId.get(s)!, x: startX + SPOUSE_GAP * (i + 1), y: g * DY, generation: gen.get(s) ?? g, angle: 0 });
    });
    const kids = unitChildren(id, partners).filter(k => !placed.has(k));
    if (!kids.length) return;
    const total = kids.reduce((a, k) => a + unitWidth(k), 0);
    let cursor = centreX - total / 2;
    for (const k of kids) { const w = unitWidth(k); place(k, cursor + w / 2); cursor += w; }
  };

  const roots = persons.filter(p => {
    if (parents.get(p.id)?.length) return false;
    return !(spouses.get(p.id) ?? []).some(s => (parents.get(s)?.length ?? 0) > 0);
  });
  const rootList = (roots.length ? roots : [persons[0]]).sort((a, b) => unitWidth(b.id) - unitWidth(a.id));
  const totalW = rootList.reduce((a, r) => a + unitWidth(r.id), 0);
  let cursor = -totalW / 2;
  for (const r of rootList) {
    if (placed.has(r.id)) continue;
    const w = unitWidth(r.id);
    place(r.id, cursor + w / 2);
    cursor += w;
  }
  const maxY = Math.max(0, ...[...placed.values()].map(p => p.y));
  let i = 0;
  for (const p of persons) if (!placed.has(p.id)) {
    placed.set(p.id, { ...p, x: (i++ - 1) * DX, y: maxY + DY, generation: gen.get(p.id) ?? 0, angle: 0 });
  }
  const xs = [...placed.values()].map(p => p.x);
  const mid = (Math.min(...xs) + Math.max(...xs)) / 2;
  return [...placed.values()].map(p => ({ ...p, x: p.x - mid }));
}

export function descendantsOf(id: string, rels: RelEdge[]): Set<string> {
  const children = new Map<string, string[]>();
  rels.filter(r => r.type === "PARENT").forEach(r => children.set(r.fromPersonId, [...(children.get(r.fromPersonId) ?? []), r.toPersonId]));
  const out = new Set<string>([id]); const queue = [id];
  while (queue.length) { const c = queue.shift()!; for (const k of children.get(c) ?? []) if (!out.has(k)) { out.add(k); queue.push(k); } }
  rels.filter(r => r.type === "SPOUSE").forEach(r => {
    if (out.has(r.fromPersonId)) out.add(r.toPersonId);
    if (out.has(r.toPersonId)) out.add(r.fromPersonId);
  });
  return out;
}
