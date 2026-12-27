import Link from "next/link";
import { HeroCanvas } from "@/components/home/hero-canvas";
import { Reveal, CountUp, Magnetic, ScrambleWords, TiltCard, CopyInviteMock, Faq } from "@/components/home/motion";
import { MiniTree } from "@/components/home/mini-tree";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { getPublicStats } from "@/lib/stats";
import { auth } from "@/lib/auth";

export const dynamic = "force-dynamic";

const steps = [
  { emoji: "🌱", title: "Create your world", text: "Sign in with Google and plant your tree — name your world and place the first ancestor at the trunk of light." },
  { emoji: "🌿", title: "Grow the branches", text: "Add children, spouses, parents and siblings. Every member grows a new branch, generation after generation, into the stars." },
  { emoji: "🔗", title: "Share with family", text: "Send an invite link. Family joins view-only by default — grant editor access only to people you trust." },
];
const roles = [
  { emoji: "👑", title: "Owner / Admin", text: "Full control: manage members, change roles, send invites, delete the tree.", glow: "hover:shadow-[0_0_50px_-10px_rgba(219,185,110,.55)]" },
  { emoji: "✏️", title: "Editor", text: "Can add, edit and remove family members and grow new branches of the tree.", glow: "hover:shadow-[0_0_50px_-10px_rgba(45,212,191,.5)]" },
  { emoji: "👀", title: "Viewer", text: "Can explore the whole tree and read every member's story — but change nothing.", glow: "hover:shadow-[0_0_50px_-10px_rgba(167,139,250,.55)]" },
];
const features = [
  { emoji: "🌌", title: "A living realm", text: "Your tree floats in World of Paths — sand, stars and aurora, branches of pure light.", span: "sm:col-span-2" },
  { emoji: "🔍", title: "Find anyone", text: "Search a name and fly straight to their branch.", span: "" },
  { emoji: "🧬", title: "Generations", text: "Rings of light for every generation, from trunk to newest leaf.", span: "" },
  { emoji: "🔐", title: "Private by default", text: "Only invited family can enter your world. Public stats show totals only — never names.", span: "sm:col-span-2" },
  { emoji: "💬", title: "Share on WhatsApp", text: "Invite links made to forward — grandparents included.", span: "" },
  { emoji: "📱", title: "Any device", text: "Zoom, pan and explore on phone, tablet or desktop.", span: "" },
];
const faqs = [
  { q: "Is my family tree private?", a: "Yes. Trees are private by default. Only people you invite can see yours, and public stats only ever show totals — never names or trees." },
  { q: "How do I share my tree?", a: "Open your tree, use the Share panel to create an invite link (viewer or editor), and send it on WhatsApp or anywhere. Links expire in 7 days." },
  { q: "Can family members edit?", a: "Only if you allow it. Invite as Viewer for look-only access, or Editor to let them add members. Admins can change roles anytime." },
  { q: "What do I need to start?", a: "Just a Google account. Sign in, create your world, and start with your grandparents at the trunk." },
];
const marquee = ["Generation I ✦", "Generation II ✦", "Generation III ✦", "Generation IV ✦", "Ancestors ✦", "Branches of light ✦", "Your World of Paths ✦", "Every family is a tree ✦"];

export default async function HomePage() {
  const [stats, session] = await Promise.all([getPublicStats(), auth().catch(() => null)]);
  const ctaHref = session?.user ? "/dashboard" : "/login";
  const ctaLabel = session?.user ? "🌳 Open my worlds" : "🌳 Create my family tree";
  return (
    <div className="min-w-0 overflow-x-clip">
      {/* ── Hero: full-viewport Paths realm ─────────────────────────── */}
      <section className="relative flex min-h-[calc(100svh-4rem)] flex-col overflow-hidden">
        <HeroCanvas className="absolute inset-0 h-full w-full" />
        <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-background to-transparent" />
        <div className="relative mx-auto flex w-full max-w-6xl flex-1 flex-col items-center justify-center px-4 pb-24 pt-16 text-center">
          <Reveal>
            <Badge className="glass text-sand-100">🌌 Your family, as a World of Paths</Badge>
          </Reveal>
          <Reveal delay={120}>
            <h1 className="text-glow mt-6 max-w-4xl font-serif text-5xl font-bold leading-[1.05] sm:text-7xl">
              Every family is a{" "}
              <ScrambleWords words={["tree of light.", "World of Paths.", "branching story."]}
                className="animate-shimmer bg-gradient-to-r from-sand-200 via-amber-100 to-sand-400 bg-clip-text text-transparent" />
              <br />Grow yours.
            </h1>
          </Reveal>
          <Reveal delay={240}>
            <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-slate-200/90 sm:text-lg">
              Ancestors at the trunk, generations branching into the stars. Add members,
              watch branches of light grow, and share the journey with your family.
            </p>
          </Reveal>
          <Reveal delay={360}>
            <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
              <Magnetic>
                <Link href={ctaHref}>
                  <Button size="lg" className="shadow-[0_0_36px_-6px_rgba(219,185,110,.8)]">{ctaLabel}</Button>
                </Link>
              </Magnetic>
              <Magnetic>
                <Link href="#demo"><Button size="lg" variant="outline" className="glass">✨ See a tree grow</Button></Link>
              </Magnetic>
            </div>
            <p className="mt-4 text-xs tracking-wide text-slate-300/80">Free to start · Sign in with Google · Private by default</p>
          </Reveal>
        </div>
        <a href="#stats" aria-label="Scroll down" className="animate-bob absolute bottom-6 left-1/2 z-10 -translate-x-1/2 text-2xl text-sand-200">⌄</a>
      </section>

      {/* ── Marquee ──────────────────────────────────────────────────── */}
      <div aria-hidden className="relative overflow-hidden border-y border-border/50 bg-card/40 py-3">
        <div className="animate-marquee flex w-max gap-8 whitespace-nowrap font-serif text-sm tracking-[0.25em] text-sand-300/80">
          {[...marquee, ...marquee].map((m, i) => <span key={i}>{m}</span>)}
        </div>
      </div>

      {/* ── Live stats ───────────────────────────────────────────────── */}
      <section id="stats" className="mx-auto w-full max-w-6xl scroll-mt-20 px-4 py-16">
        <Reveal><h2 className="text-center font-serif text-3xl font-bold sm:text-4xl">The realm is <span className="text-sand-300">growing</span></h2></Reveal>
        <div className="mt-10 grid gap-4 sm:grid-cols-3">
          {[
            { value: stats.trees, label: "🌳 Family trees created" },
            { value: stats.members, label: "✨ Members across all trees" },
            { value: stats.people, label: "🧑‍🤝‍🧑 People growing their worlds" },
          ].map((s, i) => (
            <Reveal key={s.label} delay={i * 130}>
              <TiltCard className="text-center hover:shadow-[0_0_50px_-12px_rgba(219,185,110,.6)]">
                <div className="px-6 py-8">
                  <CountUp value={s.value} className="font-serif text-5xl font-bold text-sand-300" />
                  <div className="mt-2 text-sm text-muted-foreground">{s.label}</div>
                </div>
              </TiltCard>
            </Reveal>
          ))}
        </div>
        {!stats.live && <p className="mt-4 text-center text-sm text-muted-foreground">The realm is just opening — be the first to plant a tree. 🌱</p>}
      </section>

      {/* ── Interactive demo teaser ──────────────────────────────────── */}
      <section id="demo" className="mx-auto w-full max-w-6xl scroll-mt-20 px-4 py-10">
        <Reveal>
          <h2 className="text-center font-serif text-3xl font-bold sm:text-4xl">Watch a family <span className="text-sand-300">branch into light</span></h2>
          <p className="mx-auto mt-3 max-w-2xl text-center text-muted-foreground">The actual 3D world from inside the app, growing a sample family into the sky. Drag, zoom and tap a glowing member — in your world, every orb is someone you love.</p>
        </Reveal>
        <Reveal delay={150}>
          <div className="glass relative mx-auto mt-10 max-w-5xl rounded-3xl p-3 shadow-[0_0_80px_-20px_rgba(219,185,110,.45)] sm:p-6">
            <MiniTree />
            <div className="mt-5 text-center">
              <Magnetic><Link href={ctaHref}><Button size="lg">{ctaLabel}</Button></Link></Magnetic>
            </div>
          </div>
        </Reveal>
      </section>

      {/* ── How it works ─────────────────────────────────────────────── */}
      <section id="how" className="mx-auto w-full max-w-6xl scroll-mt-20 px-4 py-16">
        <Reveal><h2 className="text-center font-serif text-3xl font-bold sm:text-4xl">How your world grows</h2>
        <p className="mx-auto mt-3 max-w-2xl text-center text-muted-foreground">Three steps from an empty desert to a glowing family tree.</p></Reveal>
        <div className="relative mt-12 grid gap-4 md:grid-cols-3">
          <svg aria-hidden className="absolute left-0 right-0 top-10 hidden h-6 w-full md:block" viewBox="0 0 100 10" preserveAspectRatio="none">
            <path d="M2 5 Q 25 0 50 5 T 98 5" fill="none" stroke="#dbb96e" strokeWidth="0.35" strokeDasharray="2 2" opacity="0.6">
              <animate attributeName="stroke-dashoffset" values="40;0" dur="6s" repeatCount="indefinite" />
            </path>
          </svg>
          {steps.map((s, i) => (
            <Reveal key={s.title} delay={i * 150}>
              <TiltCard>
                <div className="p-6">
                  <div className="flex items-center gap-3">
                    <span className="glass flex h-12 w-12 items-center justify-center rounded-2xl text-2xl opacity-100 transition-transform duration-300 group-hover:scale-110">{s.emoji}</span>
                    <span className="font-serif text-4xl font-bold text-sand-300/50">0{i + 1}</span>
                  </div>
                  <h3 className="mt-4 font-serif text-xl font-bold">{s.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{s.text}</p>
                </div>
              </TiltCard>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ── Sharing & roles ──────────────────────────────────────────── */}
      <section className="mx-auto w-full max-w-6xl px-4 py-10">
        <Reveal><h2 className="text-center font-serif text-3xl font-bold sm:text-4xl">Share it — <span className="text-sand-300">you control who can edit</span></h2>
        <p className="mx-auto mt-3 max-w-2xl text-center text-muted-foreground">Invite family with a link. They start as viewers; promote trusted relatives to editors or admins whenever you like.</p></Reveal>
        <Reveal delay={120}>
          <div className="mx-auto mt-8 max-w-xl"><CopyInviteMock /></div>
        </Reveal>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {roles.map((r, i) => (
            <Reveal key={r.title} delay={i * 130}>
              <TiltCard className={r.glow}>
                <div className="p-6 text-center">
                  <div className="text-4xl opacity-100 transition-transform duration-300 group-hover:scale-110">{r.emoji}</div>
                  <h3 className="mt-3 font-serif text-xl font-bold">{r.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{r.text}</p>
                </div>
              </TiltCard>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ── Bento features ───────────────────────────────────────────── */}
      <section className="mx-auto w-full max-w-6xl px-4 py-16">
        <Reveal><h2 className="text-center font-serif text-3xl font-bold sm:text-4xl">Made for <span className="text-sand-300">every generation</span></h2></Reveal>
        <div className="mt-10 grid gap-4 sm:grid-cols-3">
          {features.map((f, i) => (
            <Reveal key={f.title} delay={(i % 3) * 120} className={f.span}>
              <TiltCard className="hover:shadow-[0_0_44px_-14px_rgba(45,212,191,.55)]">
                <div className="p-6">
                  <div className="w-fit text-3xl opacity-100 transition-transform duration-300 group-hover:scale-125">{f.emoji}</div>
                  <h3 className="mt-3 font-serif text-lg font-bold">{f.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{f.text}</p>
                </div>
              </TiltCard>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ── FAQ + final CTA ──────────────────────────────────────────── */}
      <section className="mx-auto w-full max-w-4xl px-4 py-10">
        <Reveal><h2 className="text-center font-serif text-3xl font-bold sm:text-4xl">Questions, answered</h2></Reveal>
        <Reveal delay={120}><div className="mt-8"><Faq items={faqs} /></div></Reveal>
      </section>
      <section className="relative overflow-hidden px-4 py-24 text-center">
        <div aria-hidden className="absolute left-1/2 top-1/2 h-96 w-96 -translate-x-1/2 -translate-y-1/2 rounded-full bg-sand-400/15 blur-3xl" />
        <Reveal>
          <div className="animate-spin-slow mx-auto w-fit text-5xl" aria-hidden>✦</div>
          <h2 className="text-glow relative mt-5 font-serif text-4xl font-bold sm:text-5xl">Your ancestors are waiting<br />at the <span className="text-sand-300">trunk of light.</span></h2>
          <div className="relative mt-9">
            <Magnetic><Link href={ctaHref}><Button size="lg" className="shadow-[0_0_40px_-6px_rgba(219,185,110,.85)]">🌌 Start your World of Paths</Button></Link></Magnetic>
          </div>
        </Reveal>
      </section>
    </div>
  );
}
