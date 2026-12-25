import Link from "next/link";
import { PathsScene } from "@/components/paths-scene";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { getPublicStats } from "@/lib/stats";
import { auth } from "@/lib/auth";

export const dynamic = "force-dynamic";

const steps = [
  { emoji: "🌱", title: "1. Create your world", text: "Sign in with Google and plant your tree — name your world and add the first ancestor at the trunk." },
  { emoji: "🌿", title: "2. Grow the branches", text: "Add children, spouses, parents and siblings. Every member grows a new branch of light, generation after generation." },
  { emoji: "🔗", title: "3. Share with family", text: "Send an invite link. Family joins view-only by default — grant editor access only to people you trust." },
];
const roles = [
  { emoji: "👑", title: "Owner / Admin", text: "Full control: manage members, change roles, send invites, delete the tree." },
  { emoji: "✏️", title: "Editor", text: "Can add, edit and remove family members and grow new branches." },
  { emoji: "👀", title: "Viewer", text: "Can explore the whole tree and read every member's story — but change nothing." },
];
const faqs = [
  { q: "Is my family tree private?", a: "Yes. Trees are private by default. Only people you invite can see yours, and public stats only ever show totals — never names or trees." },
  { q: "How do I share my tree?", a: "Open your tree, use the Share panel to create an invite link (viewer or editor), and send it on WhatsApp or anywhere. Links expire in 7 days." },
  { q: "Can family members edit?", a: "Only if you allow it. Invite as Viewer for look-only access, or Editor to let them add members. Admins can change roles anytime." },
  { q: "What do I need to start?", a: "Just a Google account. Sign in, create your world, and start with your grandparents at the trunk." },
];

export default async function HomePage() {
  const [stats, session] = await Promise.all([getPublicStats(), auth().catch(() => null)]);
  return (
    <div className="min-w-0">
      {/* Hero */}
      <section className="relative overflow-hidden">
        <PathsScene className="absolute inset-0 h-full w-full opacity-90" />
        <div className="relative mx-auto flex w-full max-w-6xl flex-col items-center px-4 pb-20 pt-16 text-center sm:pt-24">
          <Badge className="animate-float-up">🌌 Your family, as a world of Paths</Badge>
          <h1 className="mt-5 max-w-3xl font-serif text-4xl font-bold leading-tight sm:text-6xl">
            Every family is a tree of light. <span className="text-sand-300">Grow yours.</span>
          </h1>
          <p className="mt-5 max-w-2xl text-base text-muted-foreground sm:text-lg">
            Create your own world of Paths — ancestors at the trunk, generations branching into the stars.
            Add members, watch branches grow, and share the journey with your family.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href={session?.user ? "/dashboard" : "/login"}>
              <Button size="lg">{session?.user ? "🌳 Open my worlds" : "🌳 Create my family tree"}</Button>
            </Link>
            <Link href="#how"><Button size="lg" variant="outline">How it works</Button></Link>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">Free to start · Sign in with Google · Private by default</p>
        </div>
      </section>

      {/* Stats */}
      <section id="stats" className="mx-auto w-full max-w-6xl px-4 py-14">
        <div className="grid gap-4 sm:grid-cols-3">
          {[
            { value: stats.trees, label: "🌳 Family trees created" },
            { value: stats.members, label: "✨ Members across all trees" },
            { value: stats.people, label: "🧑‍🤝‍🧑 People growing their Paths" },
          ].map(s => (
            <Card key={s.label} className="text-center">
              <CardContent className="pt-6">
                <div className="font-serif text-4xl font-bold text-sand-300">{s.value.toLocaleString("en-IN")}</div>
                <div className="mt-1 text-sm text-muted-foreground">{s.label}</div>
              </CardContent>
            </Card>
          ))}
        </div>
        {!stats.live && <p className="mt-3 text-center text-xs text-muted-foreground">The realm is just opening — be the first to plant a tree. 🌱</p>}
      </section>

      {/* How it works */}
      <section id="how" className="mx-auto w-full max-w-6xl px-4 py-10">
        <h2 className="text-center font-serif text-3xl font-bold sm:text-4xl">How your world grows</h2>
        <p className="mx-auto mt-3 max-w-2xl text-center text-muted-foreground">Three steps from an empty desert to a glowing family tree.</p>
        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {steps.map(s => (
            <Card key={s.title} className="h-full">
              <CardHeader><CardTitle>{s.emoji} {s.title}</CardTitle></CardHeader>
              <CardContent><p className="text-sm text-muted-foreground">{s.text}</p></CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Sharing / roles */}
      <section className="mx-auto w-full max-w-6xl px-4 py-10">
        <h2 className="text-center font-serif text-3xl font-bold sm:text-4xl">Share it — you control who can edit</h2>
        <p className="mx-auto mt-3 max-w-2xl text-center text-muted-foreground">
          Invite family with a link. They start as viewers; promote trusted relatives to editors or admins whenever you like.
        </p>
        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {roles.map(r => (
            <Card key={r.title} className="h-full">
              <CardHeader><CardTitle>{r.emoji} {r.title}</CardTitle></CardHeader>
              <CardContent><p className="text-sm text-muted-foreground">{r.text}</p></CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* FAQ */}
      <section className="mx-auto w-full max-w-4xl px-4 py-10">
        <h2 className="text-center font-serif text-3xl font-bold">Questions, answered</h2>
        <div className="mt-8 grid gap-4">
          {faqs.map(f => (
            <Card key={f.q}><CardHeader><CardTitle className="text-lg">{f.q}</CardTitle><CardDescription>{f.a}</CardDescription></CardHeader></Card>
          ))}
        </div>
        <div className="mt-12 text-center">
          <Link href={session?.user ? "/dashboard" : "/login"}><Button size="lg">🌌 Start your world of Paths</Button></Link>
        </div>
      </section>
    </div>
  );
}
