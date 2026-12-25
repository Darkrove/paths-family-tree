import { prisma } from "@/lib/prisma";
import type { TreeRole } from "@prisma/client";

export const roleRank: Record<TreeRole, number> = { VIEWER: 1, EDITOR: 2, ADMIN: 3, OWNER: 4 };
export const canEdit = (r: TreeRole | null) => !!r && roleRank[r] >= roleRank.EDITOR;
export const canAdmin = (r: TreeRole | null) => !!r && roleRank[r] >= roleRank.ADMIN;

export async function getTreeRole(treeId: string, userId: string): Promise<TreeRole | null> {
  const access = await prisma.treeAccess.findUnique({ where: { treeId_userId: { treeId, userId } } });
  return access?.role ?? null;
}
export async function requireTreeRole(treeId: string, userId: string, min: TreeRole) {
  const role = await getTreeRole(treeId, userId);
  if (!role || roleRank[role] < roleRank[min]) throw new Error("You do not have permission for this tree.");
  return role;
}
