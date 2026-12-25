"use server";
import { randomBytes } from "crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { requireTreeRole, roleRank } from "@/lib/permissions";
import type { TreeRole } from "@prisma/client";

async function requireUser() {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Please sign in first.");
  return session.user;
}
const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const year = (fd: FormData, k: string) => { const v = parseInt(str(fd, k), 10); return Number.isFinite(v) ? v : null; };

export async function createTree(fd: FormData) {
  const user = await requireUser();
  const name = str(fd, "name"); if (!name) throw new Error("Give your world a name.");
  const founder = str(fd, "founder");
  const tree = await prisma.tree.create({
    data: {
      name, description: str(fd, "description") || null, ownerId: user.id,
      access: { create: { userId: user.id, role: "OWNER" } },
      persons: founder ? { create: { name: founder } } : undefined,
    },
  });
  revalidatePath("/dashboard");
  redirect(`/tree/${tree.id}`);
}

export async function addPerson(treeId: string, fd: FormData) {
  const user = await requireUser();
  await requireTreeRole(treeId, user.id, "EDITOR");
  const name = str(fd, "name"); if (!name) throw new Error("Name is required.");
  const relation = str(fd, "relation"); // child | spouse | parent | sibling | root
  const anchorId = str(fd, "anchorId") || null;
  const person = await prisma.person.create({
    data: { treeId, name, birthYear: year(fd, "birthYear"), deathYear: year(fd, "deathYear"), gender: str(fd, "gender") || null, notes: str(fd, "notes") || null },
  });
  if (anchorId && relation !== "root") {
    const anchor = await prisma.person.findFirst({ where: { id: anchorId, treeId } });
    if (!anchor) throw new Error("Selected member not found in this tree.");
    if (relation === "child") {
      await prisma.relationship.create({ data: { treeId, fromPersonId: anchorId, toPersonId: person.id, type: "PARENT" } });
      const spouse = await prisma.relationship.findFirst({ where: { treeId, type: "SPOUSE", OR: [{ fromPersonId: anchorId }, { toPersonId: anchorId }] } });
      const other = spouse ? (spouse.fromPersonId === anchorId ? spouse.toPersonId : spouse.fromPersonId) : null;
      if (other) await prisma.relationship.create({ data: { treeId, fromPersonId: other, toPersonId: person.id, type: "PARENT" } }).catch(() => {});
    } else if (relation === "parent") {
      await prisma.relationship.create({ data: { treeId, fromPersonId: person.id, toPersonId: anchorId, type: "PARENT" } });
    } else if (relation === "spouse") {
      await prisma.relationship.create({ data: { treeId, fromPersonId: anchorId, toPersonId: person.id, type: "SPOUSE" } });
    } else if (relation === "sibling") {
      const parents = await prisma.relationship.findMany({ where: { treeId, type: "PARENT", toPersonId: anchorId } });
      if (!parents.length) throw new Error("Add a parent to the selected member first, then add siblings through them.");
      for (const p of parents) await prisma.relationship.create({ data: { treeId, fromPersonId: p.fromPersonId, toPersonId: person.id, type: "PARENT" } }).catch(() => {});
    }
  }
  revalidatePath(`/tree/${treeId}`);
}

export async function updatePerson(treeId: string, personId: string, fd: FormData) {
  const user = await requireUser();
  await requireTreeRole(treeId, user.id, "EDITOR");
  const name = str(fd, "name"); if (!name) throw new Error("Name is required.");
  await prisma.person.updateMany({
    where: { id: personId, treeId },
    data: { name, birthYear: year(fd, "birthYear"), deathYear: year(fd, "deathYear"), gender: str(fd, "gender") || null, notes: str(fd, "notes") || null },
  });
  revalidatePath(`/tree/${treeId}`);
}

export async function deletePerson(treeId: string, personId: string) {
  const user = await requireUser();
  await requireTreeRole(treeId, user.id, "EDITOR");
  await prisma.person.deleteMany({ where: { id: personId, treeId } });
  revalidatePath(`/tree/${treeId}`);
}

export async function createInvite(treeId: string, fd: FormData) {
  const user = await requireUser();
  const myRole = await requireTreeRole(treeId, user.id, "ADMIN");
  const role = (str(fd, "role") || "VIEWER") as TreeRole;
  if (role === "OWNER" || roleRank[role] > roleRank[myRole]) throw new Error("You cannot invite with a higher role than your own.");
  const token = randomBytes(24).toString("base64url");
  await prisma.invite.create({
    data: { treeId, token, role, email: str(fd, "email") || null, createdById: user.id, expiresAt: new Date(Date.now() + 7 * 24 * 3600 * 1000) },
  });
  revalidatePath(`/tree/${treeId}`);
  return token;
}

export async function acceptInvite(token: string) {
  const user = await requireUser();
  const invite = await prisma.invite.findUnique({ where: { token } });
  if (!invite || invite.expiresAt < new Date()) throw new Error("This invite link has expired. Ask the tree admin for a new one.");
  if (invite.email && user.email && invite.email.toLowerCase() !== user.email.toLowerCase())
    throw new Error("This invite was sent to a different email address.");
  const existing = await prisma.treeAccess.findUnique({ where: { treeId_userId: { treeId: invite.treeId, userId: user.id } } });
  if (!existing) {
    await prisma.treeAccess.create({ data: { treeId: invite.treeId, userId: user.id, role: invite.role } });
  } else if (roleRank[invite.role as TreeRole] > roleRank[existing.role as TreeRole] && existing.role !== "OWNER") {
    await prisma.treeAccess.update({ where: { id: existing.id }, data: { role: invite.role } });
  }
  redirect(`/tree/${invite.treeId}`);
}

export async function updateAccessRole(treeId: string, accessId: string, fd: FormData) {
  const user = await requireUser();
  const myRole = await requireTreeRole(treeId, user.id, "ADMIN");
  const target = await prisma.treeAccess.findFirst({ where: { id: accessId, treeId } });
  if (!target) throw new Error("Member not found.");
  if (target.role === "OWNER") throw new Error("The owner's role cannot be changed.");
  if (target.userId === user.id && myRole !== "OWNER") throw new Error("You cannot change your own role.");
  const role = str(fd, "role") as TreeRole;
  if (!["ADMIN", "EDITOR", "VIEWER"].includes(role) || roleRank[role] > roleRank[myRole]) throw new Error("Invalid role.");
  await prisma.treeAccess.update({ where: { id: accessId }, data: { role } });
  revalidatePath(`/tree/${treeId}`);
}

export async function removeAccess(treeId: string, accessId: string) {
  const user = await requireUser();
  await requireTreeRole(treeId, user.id, "ADMIN");
  const target = await prisma.treeAccess.findFirst({ where: { id: accessId, treeId } });
  if (!target || target.role === "OWNER") throw new Error("Cannot remove the owner.");
  await prisma.treeAccess.delete({ where: { id: accessId } });
  revalidatePath(`/tree/${treeId}`);
}

export async function deleteTree(treeId: string) {
  const user = await requireUser();
  await requireTreeRole(treeId, user.id, "OWNER");
  await prisma.tree.delete({ where: { id: treeId } });
  revalidatePath("/dashboard");
  redirect("/dashboard");
}
