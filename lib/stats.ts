import { prisma, isDbConfigured } from "@/lib/prisma";

export interface PublicStats { trees: number; members: number; people: number; live: boolean; }

/** Public aggregate stats only — never private tree data. Falls back to honest zeros. */
export async function getPublicStats(): Promise<PublicStats> {
  if (!isDbConfigured) return { trees: 0, members: 0, people: 0, live: false };
  try {
    const [trees, members, people] = await Promise.all([
      prisma.tree.count(), prisma.person.count(), prisma.user.count(),
    ]);
    return { trees, members, people, live: true };
  } catch {
    return { trees: 0, members: 0, people: 0, live: false };
  }
}
