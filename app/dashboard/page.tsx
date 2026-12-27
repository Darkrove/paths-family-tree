import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { CreateTreeForm } from "@/components/create-tree-form";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";

export const dynamic = "force-dynamic";

/** Mini branch-of-light motif; branch count hints at family size. */
function BranchMotif({ members }: { members: number }) {
  const branches = Math.min(7, Math.max(1, members));
  const tips = Array.from({ length: branches }, (_, i) => {
    const t = branches === 1 ? 0.5 : i / (branches - 1);
    return { x: 18 + t * 164, y: 14 + Math.abs(t - 0.5) * 34 };
  });
  return (
    <svg viewBox="0 0 200 72" className="h-full w-full" aria-hidden preserveAspectRatio="xMidYMax meet">
      {tips.map((tip, i) => (
        <g key={i}>
          <path d={`M100 72 Q ${100 + (tip.x - 100) * 0.35} 40 ${tip.x} ${tip.y}`}
            fill="none" stroke="rgba(190,242,255,.75)" strokeWidth="1.4" strokeLinecap="round" />
          <circle cx={tip.x} cy={tip.y} r="3" fill="#fef3c7" />
          <circle cx={tip.x} cy={tip.y} r="7" fill="rgba(254,243,199,.18)" />
        </g>
      ))}
      <path d="M100 72 L100 44" stroke="rgba(255,255,255,.9)" strokeWidth="3" strokeLinecap="round" />
      <ellipse cx="100" cy="70" rx="26" ry="4" fill="rgba(125,211,252,.35)" />
    </svg>
  );
}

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
  const fmt = (d: Date) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

  const TreeCard = ({ a }: { a: (typeof access)[number] }) => (
    <Link href={`/tree/${a.treeId}`} className="group block h-full focus:outline-none">
      <Card className="flex h-full flex-col overflow-hidden transition-all duration-300 group-hover:-translate-y-1 group-hover:border-sand-300/70 group-hover:shadow-[0_18px_50px_-18px_rgba(45,212,191,.55)] group-focus-visible:border-sand-300">
        <div className="relative h-28 shrink-0 overflow-hidden bg-gradient-to-b from-teal-950 via-[#0b2b3a] to-[#12283f]">
          <div aria-hidden className="absolute inset-0 opacity-70 [background:radial-gradient(220px_90px_at_50%_0%,rgba(45,212,191,.35),transparent_70%),radial-gradient(160px_70px_at_85%_20%,rgba(167,139,250,.28),transparent_70%)]" />
          <div className="absolute inset-x-6 bottom-0 top-2 transition-transform duration-500 group-hover:scale-[1.04]">
            <BranchMotif members={a.tree._count.persons} />
          </div>
          <Badge className="absolute right-3 top-3 bg-background/70 backdrop-blur">
            {roleEmoji[a.role as keyof typeof roleEmoji]} {a.role}
          </Badge>
        </div>
        <CardHeader className="pb-2">
          <CardTitle className="truncate">🌳 {a.tree.name}</CardTitle>
          <CardDescription className="line-clamp-2 min-h-10">
            {a.tree.description || "A World of Paths waiting to grow."}
          </CardDescription>
        </CardHeader>
        <CardContent className="mt-auto">
          <div className="flex items-end gap-6">
            <div>
              <div className="font-serif text-3xl font-bold leading-none text-sand-300">{a.tree._count.persons}</div>
              <div className="mt-1 text-xs text-muted-foreground">✨ members</div>
            </div>
            <div>
              <div className="font-serif text-3xl font-bold leading-none text-teal-200">{a.tree._count.access}</div>
              <div className="mt-1 text-xs text-muted-foreground">🧑‍🤝‍🧑 with access</div>
            </div>
            <span className="ml-auto text-sm font-medium text-sand-300 opacity-0 transition-opacity duration-300 group-hover:opacity-100">Open →</span>
          </div>
          <p className="mt-4 border-t border-border/50 pt-3 text-xs text-muted-foreground">
            {a.role !== "OWNER" && a.tree.owner.name ? <>Shared by {a.tree.owner.name} · </> : null}
            Updated {fmt(a.tree.updatedAt)}
          </p>
        </CardContent>
      </Card>
    </Link>
  );

  const EmptyState = ({ emoji, title, text }: { emoji: string; title: string; text: string }) => (
    <div className="rounded-2xl border border-dashed border-border/80 bg-card/40 px-6 py-10 text-center">
      <div className="text-4xl" aria-hidden>{emoji}</div>
      <p className="mt-3 font-serif text-lg font-semibold">{title}</p>
      <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">{text}</p>
    </div>
  );

  return (
    <div className="mx-auto w-full max-w-6xl min-w-0 px-4 py-10">
      <h1 className="font-serif text-3xl font-bold sm:text-4xl">🌌 Your worlds</h1>
      <p className="mt-2 text-muted-foreground">
        Welcome{session.user.name ? `, ${session.user.name.split(" ")[0]}` : ""} to World of Paths.
        Plant a new tree or return to one shared with you.
      </p>

      <div className="mt-8 grid items-start gap-6 lg:grid-cols-[1fr_360px]">
        <div className="min-w-0 space-y-10">
          <section>
            <h2 className="font-serif text-xl font-semibold">My trees</h2>
            {mine.length ? (
              <div className="mt-4 grid gap-4 sm:grid-cols-2">{mine.map((a: any) => <TreeCard key={a.id} a={a} />)}</div>
            ) : (
              <div className="mt-4"><EmptyState emoji="🌱" title="No trees yet" text="Create your first world with the form and plant the first ancestor at the trunk of light." /></div>
            )}
          </section>
          <section>
            <h2 className="font-serif text-xl font-semibold">Shared with me</h2>
            {shared.length ? (
              <div className="mt-4 grid gap-4 sm:grid-cols-2">{shared.map((a: any) => <TreeCard key={a.id} a={a} />)}</div>
            ) : (
              <div className="mt-4"><EmptyState emoji="🔗" title="Nothing shared yet" text="When family invites you to their World of Paths, their tree will appear here." /></div>
            )}
          </section>
        </div>

        <Card className="h-fit overflow-hidden lg:sticky lg:top-24">
          <div aria-hidden className="h-2 bg-gradient-to-r from-teal-300/70 via-sand-300/80 to-violet-300/70" />
          <CardHeader>
            <CardTitle>🌱 Create a new world</CardTitle>
            <CardDescription>Name your tree and plant the first ancestor at the trunk.</CardDescription>
          </CardHeader>
          <CardContent>
            <CreateTreeForm />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
