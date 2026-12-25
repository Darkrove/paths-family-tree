/**
 * OPTIONAL demo seed — clearly labelled sample data, never auto-run.
 * Usage: set SEED_OWNER_EMAIL to an existing signed-in user's email, then `npm run db:seed`.
 */
import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();

async function main() {
  const email = process.env.SEED_OWNER_EMAIL;
  if (!email) throw new Error("Set SEED_OWNER_EMAIL to your signed-in email first.");
  const owner = await prisma.user.findUnique({ where: { email } });
  if (!owner) throw new Error(`No user with email ${email}. Sign in with Google once, then re-run.`);
  const tree = await prisma.tree.create({
    data: { name: "Demo Family (sample)", description: "Sample tree created by the seed script — delete anytime.", ownerId: owner.id,
      access: { create: { userId: owner.id, role: "OWNER" } } },
  });
  const mk = (name: string, birthYear: number) => prisma.person.create({ data: { treeId: tree.id, name, birthYear } });
  const gf = await mk("Demo Grandfather", 1940), gm = await mk("Demo Grandmother", 1945);
  const dad = await mk("Demo Father", 1968), mum = await mk("Demo Mother", 1972);
  const kid = await mk("Demo Child", 1998);
  const rel = (fromPersonId: string, toPersonId: string, type: "PARENT" | "SPOUSE") =>
    prisma.relationship.create({ data: { treeId: tree.id, fromPersonId, toPersonId, type } });
  await rel(gf.id, gm.id, "SPOUSE"); await rel(gf.id, dad.id, "PARENT"); await rel(gm.id, dad.id, "PARENT");
  await rel(dad.id, mum.id, "SPOUSE"); await rel(dad.id, kid.id, "PARENT"); await rel(mum.id, kid.id, "PARENT");
  console.log("Demo tree created:", tree.id);
}
main().finally(() => prisma.$disconnect());
