import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { createTree } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const session = await auth().catch(() => null);
  if (!session?.user?.id) redirect("/login?callbackUrl=/dashboard");
  const access = await prisma.treeAccess.findMany({
    where: { userId: session.user.id },
    include: { tree: { include: { _count: { select: { persons: true, access: true } }, owner: { select: { name: true } } } } },
    orderBy: { createdAt: "asc" },
  }).catch(() => []);
  const mine = access.filter((a: any) => a.role === "OWNER");
  const shared = access.filter((a: any) => a.role !== "OWNER");
  const roleEmoji = { OWNER: "👑", ADMIN: "🛡️", EDITOR: "✏️", VIEWER: "👀" } as const;

  const TreeCard = ({ a }: { a: (typeof access)[number] }) => (
    <Link href={`/tree/${a.treeId}`} className="block h-full">
      <Card className="h-full transition hover:border-primary/60">
        <CardHeader>
          <CardTitle className="truncate">🌳 {a.tree.name}</CardTitle>
          <CardDescription className="line-clamp-2">{a.tree.description || "A world of Paths waiting to grow."}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2 text-xs text-muted-foreground">
          <Badge>{roleEmoji[a.role as keyof typeof roleEmoji]} {a.role}</Badge>
          <span>✨ {a.tree._count.persons} members</span>
          <span>🧑‍🤝‍🧑 {a.tree._count.access} with access</span>
          {a.role !== "OWNER" && a.tree.owner.name && <span>by {a.tree.owner.name}</span>}
        </CardContent>
      </Card>
    </Link>
  );

  return (
    <div className="mx-auto w-full max-w-6xl min-w-0 px-4 py-10">
      <h1 className="font-serif text-3xl font-bold sm:text-4xl">🌌 Your worlds of Paths</h1>
      <p className="mt-2 text-muted-foreground">Welcome{session.user.name ? `, ${session.user.name.split(" ")[0]}` : ""}. Plant a new tree or return to one shared with you.</p>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="min-w-0 space-y-10">
          <section>
            <h2 className="font-serif text-xl font-semibold">My trees</h2>
            {mine.length ? (
              <div className="mt-4 grid gap-4 sm:grid-cols-2">{mine.map((a: any) => <TreeCard key={a.id} a={a} />)}</div>
            ) : <p className="mt-3 text-sm text-muted-foreground">No trees yet — create your first world on the right. 🌱</p>}
          </section>
          <section>
            <h2 className="font-serif text-xl font-semibold">Shared with me</h2>
            {shared.length ? (
              <div className="mt-4 grid gap-4 sm:grid-cols-2">{shared.map((a: any) => <TreeCard key={a.id} a={a} />)}</div>
            ) : <p className="mt-3 text-sm text-muted-foreground">Nothing shared yet. When family invites you, their tree appears here.</p>}
          </section>
        </div>

        <Card className="h-fit">
          <CardHeader><CardTitle>🌱 Create a new world</CardTitle><CardDescription>Name your tree and plant the first ancestor at the trunk.</CardDescription></CardHeader>
          <CardContent>
            <form action={createTree} className="grid gap-4">
              <div className="grid gap-2"><Label htmlFor="name">Tree name *</Label><Input id="name" name="name" required placeholder="e.g. The Shaikh Family Paths" /></div>
              <div className="grid gap-2"><Label htmlFor="founder">First ancestor (optional)</Label><Input id="founder" name="founder" placeholder="e.g. Grandfather's name" /></div>
              <div className="grid gap-2"><Label htmlFor="description">Description</Label><Textarea id="description" name="description" placeholder="Our family's journey…" /></div>
              <Button type="submit" className="w-full">🌳 Plant this tree</Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
