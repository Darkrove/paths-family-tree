"use client";
import { useEffect, useRef, useState, type ReactNode, type MouseEvent } from "react";
import { cn } from "@/lib/utils";

const reducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Scroll-reveal wrapper (IntersectionObserver, staggered via delay). */
export function Reveal({ children, delay = 0, className = "" }: { children: ReactNode; delay?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    if (reducedMotion()) { setShown(true); return; }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setShown(true); io.disconnect(); } }, { threshold: 0.15 });
    io.observe(el); return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} className={cn("transition-all duration-700 ease-out will-change-transform", shown ? "translate-y-0 opacity-100" : "translate-y-8 opacity-0", className)}
      style={{ transitionDelay: `${delay}ms` }}>{children}</div>
  );
}

/** Odometer-style count-up when scrolled into view. */
export function CountUp({ value, className = "" }: { value: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [display, setDisplay] = useState(0);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    if (reducedMotion() || value === 0) { setDisplay(value); return; }
    let raf = 0;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return; io.disconnect();
      const start = performance.now(), dur = 1600;
      const tick = (now: number) => {
        const p = Math.min(1, (now - start) / dur);
        setDisplay(Math.round(value * (1 - Math.pow(1 - p, 3))));
        if (p < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }, { threshold: 0.4 });
    io.observe(el);
    return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, [value]);
  return <span ref={ref} className={className}>{display.toLocaleString("en-IN")}</span>;
}

/** Magnetic hover wrapper for CTA buttons. */
export function Magnetic({ children, className = "" }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const onMove = (e: MouseEvent) => {
    const el = ref.current; if (!el || reducedMotion()) return;
    const r = el.getBoundingClientRect();
    el.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.22}px, ${(e.clientY - r.top - r.height / 2) * 0.3}px)`;
  };
  const reset = () => { if (ref.current) ref.current.style.transform = ""; };
  return <div ref={ref} onMouseMove={onMove} onMouseLeave={reset} className={cn("inline-block transition-transform duration-200 ease-out", className)}>{children}</div>;
}

/** Scramble-in text, then cycles through words (word-roll). */
export function ScrambleWords({ words, className = "" }: { words: string[]; className?: string }) {
  const [text, setText] = useState(words[0]);
  useEffect(() => {
    if (reducedMotion()) return;
    const glyphs = "✦·:*✧";
    let idx = 0, timer: ReturnType<typeof setInterval>, cycle: ReturnType<typeof setInterval>;
    const scrambleTo = (target: string) => {
      let frame = 0;
      clearInterval(timer);
      timer = setInterval(() => {
        frame++;
        setText(target.split("").map((c, i) => (i < frame / 2 || c === " " ? c : glyphs[(frame + i * 3) % glyphs.length])).join(""));
        if (frame / 2 >= target.length) { setText(target); clearInterval(timer); }
      }, 45);
    };
    scrambleTo(words[0]);
    cycle = setInterval(() => { idx = (idx + 1) % words.length; scrambleTo(words[idx]); }, 3400);
    return () => { clearInterval(timer); clearInterval(cycle); };
  }, [words]);
  return <span className={className} aria-label={words[0]}>{text}</span>;
}

/** 3D tilt + glow card following the pointer. */
export function TiltCard({ children, className = "" }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const onMove = (e: MouseEvent) => {
    const el = ref.current; if (!el || reducedMotion()) return;
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
    el.style.transform = `perspective(900px) rotateY(${(px - 0.5) * 9}deg) rotateX(${(0.5 - py) * 9}deg) translateY(-4px)`;
    el.style.setProperty("--mx", `${px * 100}%`); el.style.setProperty("--my", `${py * 100}%`);
  };
  const reset = () => { if (ref.current) ref.current.style.transform = ""; };
  return (
    <div ref={ref} onMouseMove={onMove} onMouseLeave={reset}
      className={cn("group relative h-full overflow-hidden rounded-2xl border border-border/70 bg-card/70 backdrop-blur transition-transform duration-200 ease-out", className)}>
      <div aria-hidden className="pointer-events-none absolute inset-0 z-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        style={{ background: "radial-gradient(420px circle at var(--mx,50%) var(--my,50%), rgba(219,185,110,0.16), transparent 65%)" }} />
      <div className="relative z-10 h-full">{children}</div>
    </div>
  );
}

/** Invite-link mock with copy-button success animation. */
export function CopyInviteMock() {
  const [copied, setCopied] = useState(false);
  const link = "paths.family/invite/✦-your-tree";
  const copy = async () => {
    try { await navigator.clipboard.writeText(`https://${link}`); } catch { /* demo */ }
    setCopied(true); setTimeout(() => setCopied(false), 2200);
  };
  return (
    <div className="flex min-w-0 items-center gap-2 rounded-xl border border-border/70 bg-background/60 p-2 pl-4">
      <span aria-hidden>🔗</span>
      <span className="min-w-0 flex-1 truncate font-mono text-xs text-muted-foreground sm:text-sm">{link}</span>
      <button onClick={copy} aria-live="polite"
        className={cn("min-h-11 shrink-0 rounded-lg px-4 text-sm font-semibold transition-all duration-300",
          copied ? "scale-105 bg-emerald-400 text-emerald-950" : "bg-primary text-primary-foreground hover:bg-primary/90")}>
        {copied ? "✓ Copied!" : "Copy invite"}
      </button>
    </div>
  );
}

/** Smooth FAQ accordion. */
export function Faq({ items }: { items: { q: string; a: string }[] }) {
  const [open, setOpen] = useState(0);
  return (
    <div className="grid gap-3">
      {items.map((f, i) => (
        <div key={f.q} className="overflow-hidden rounded-2xl border border-border/70 bg-card/60 backdrop-blur">
          <button onClick={() => setOpen(open === i ? -1 : i)} aria-expanded={open === i}
            className="flex min-h-11 w-full items-center gap-3 px-5 py-4 text-left font-medium">
            <span className="min-w-0 flex-1">{f.q}</span>
            <span aria-hidden className={cn("shrink-0 text-sand-300 transition-transform duration-300", open === i && "rotate-45")}>✦</span>
          </button>
          <div className={cn("grid transition-all duration-500 ease-out", open === i ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0")}>
            <div className="overflow-hidden"><p className="px-5 pb-5 text-sm leading-relaxed text-muted-foreground">{f.a}</p></div>
          </div>
        </div>
      ))}
    </div>
  );
}
