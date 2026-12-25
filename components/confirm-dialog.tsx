"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export interface ConfirmState {
  title: string;
  description: ReactNode;
  actionLabel: string;
  destructive?: boolean;
  onConfirm: () => void | Promise<void>;
}

/** Controlled shadcn AlertDialog used for every important action. Cancel is the safe default focus. */
export function ConfirmDialog({ state, onClose }: { state: ConfirmState | null; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <AlertDialog open={!!state} onOpenChange={(open) => { if (!open && !busy) onClose(); }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{state?.title}</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div>{state?.description}</div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel autoFocus disabled={busy}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            disabled={busy}
            className={state?.destructive ? "bg-destructive text-destructive-foreground hover:bg-destructive/90" : undefined}
            onClick={async (e) => {
              e.preventDefault();
              if (!state) return;
              setBusy(true);
              try { await state.onConfirm(); onClose(); }
              finally { setBusy(false); }
            }}
          >
            {busy ? "Working…" : state?.actionLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/**
 * Slide-to-confirm (original implementation, inspired by slide-to-unlock):
 * drag the handle to the end to confirm. Keyboard/touch friendly via a
 * focusable slider role with arrow keys.
 */
export function SlideToConfirm({ label, doneLabel, onComplete, disabled }: {
  label: string; doneLabel: string; onComplete: () => void; disabled?: boolean;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState(0); // 0..1
  const [done, setDone] = useState(false);
  const dragging = useRef(false);

  useEffect(() => { if (disabled) { setProgress(0); setDone(false); } }, [disabled]);

  const setFromClientX = (clientX: number) => {
    const track = trackRef.current;
    if (!track || done || disabled) return;
    const rect = track.getBoundingClientRect();
    const handle = 48;
    const p = Math.min(1, Math.max(0, (clientX - rect.left - handle / 2) / (rect.width - handle)));
    setProgress(p);
    if (p >= 0.97) { setDone(true); setProgress(1); onComplete(); }
  };
  const release = () => {
    dragging.current = false;
    if (!done) setProgress(0);
  };

  return (
    <div
      ref={trackRef}
      role="slider"
      aria-label={label}
      aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}
      aria-disabled={disabled || done}
      tabIndex={disabled ? -1 : 0}
      onKeyDown={(e) => {
        if (disabled || done) return;
        if (e.key === "ArrowRight" || e.key === "End") {
          e.preventDefault();
          const p = e.key === "End" ? 1 : Math.min(1, progress + 0.2);
          setProgress(p);
          if (p >= 1) { setDone(true); onComplete(); }
        } else if (e.key === "ArrowLeft" || e.key === "Home") {
          e.preventDefault(); setProgress(Math.max(0, progress - 0.2));
        }
      }}
      onPointerDown={(e) => { if (disabled || done) return; dragging.current = true; (e.target as HTMLElement).setPointerCapture?.(e.pointerId); setFromClientX(e.clientX); }}
      onPointerMove={(e) => { if (dragging.current) setFromClientX(e.clientX); }}
      onPointerUp={release}
      onPointerCancel={release}
      className={cn(
        "relative h-14 w-full touch-none select-none overflow-hidden rounded-full border outline-none transition focus-visible:ring-2 focus-visible:ring-ring",
        done ? "border-destructive bg-destructive/20" : "border-destructive/50 bg-destructive/10",
        disabled && "pointer-events-none opacity-40",
      )}
    >
      <div className="absolute inset-y-0 left-0 bg-destructive/30" style={{ width: `${progress * 100}%` }} />
      <span className="pointer-events-none absolute inset-0 grid place-items-center px-14 text-center text-sm font-medium text-destructive-foreground/90">
        {done ? doneLabel : label}
      </span>
      <div
        aria-hidden
        className={cn(
          "absolute top-1 grid size-11 place-items-center rounded-full bg-destructive text-lg text-white shadow-lg",
          !dragging.current && "transition-[left] duration-300",
        )}
        style={{ left: `calc(${progress * 100}% - ${progress * 48}px + 4px)` }}
      >
        {done ? "✓" : "››"}
      </div>
    </div>
  );
}

/** Delete-tree dialog: type the tree name, then slide to delete. */
export function DeleteTreeDialog({ treeName, memberCount, onDelete }: {
  treeName: string; memberCount: number; onDelete: () => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [slid, setSlid] = useState(false);
  const [busy, setBusy] = useState(false);
  const nameMatches = typed.trim() === treeName.trim();

  const reset = () => { setTyped(""); setSlid(false); setBusy(false); };

  return (
    <>
      <Button type="button" variant="destructive" className="mt-3" onClick={() => setOpen(true)}>
        🗑️ Delete this tree
      </Button>
      <AlertDialog open={open} onOpenChange={(o) => { if (!busy) { setOpen(o); if (!o) reset(); } }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>🗑️ Delete “{treeName}” forever?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently deletes the tree, all {memberCount} member{memberCount === 1 ? "" : "s"},
              every branch and all sharing access. This cannot be undone — the path will fade completely.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="grid gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="delete-tree-name">
                Type the tree name to continue: <span className="font-semibold text-foreground">{treeName}</span>
              </Label>
              <Input
                id="delete-tree-name" value={typed} autoComplete="off"
                onChange={(e) => { setTyped(e.target.value); setSlid(false); }}
                placeholder={treeName}
                aria-invalid={typed.length > 0 && !nameMatches}
              />
              {typed.length > 0 && !nameMatches && (
                <p className="text-xs text-destructive">That doesn&apos;t match the tree name yet.</p>
              )}
            </div>
            <SlideToConfirm
              label="Slide to delete this tree ››"
              doneLabel="Ready — confirm below"
              disabled={!nameMatches || busy}
              onComplete={() => setSlid(true)}
            />
            {!nameMatches && <p className="text-xs text-muted-foreground">The slider unlocks once the name matches exactly.</p>}
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel autoFocus disabled={busy}>Keep my tree</AlertDialogCancel>
            <AlertDialogAction
              disabled={!nameMatches || !slid || busy}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90 disabled:opacity-40"
              onClick={async (e) => {
                e.preventDefault();
                setBusy(true);
                try { await onDelete(); }
                finally { setBusy(false); }
              }}
            >
              {busy ? "Deleting…" : "Yes, delete forever"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
