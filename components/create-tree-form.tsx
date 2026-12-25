"use client";

import { useState } from "react";
import { createTree } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { ConfirmDialog, type ConfirmState } from "@/components/confirm-dialog";

export function CreateTreeForm() {
  const [confirm, setConfirm] = useState<ConfirmState | null>(null);
  return (
    <>
      <form
        className="grid gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          const name = String(fd.get("name") || "").trim();
          const founder = String(fd.get("founder") || "").trim();
          setConfirm({
            title: "🌱 Plant this new world?",
            description: (
              <>
                Create <strong>{name}</strong>
                {founder ? <> with <strong>{founder}</strong> as the first ancestor at the trunk</> : null}?
                You will be its owner and can invite family as viewers or editors.
              </>
            ),
            actionLabel: "🌳 Plant this tree",
            onConfirm: async () => { await createTree(fd); },
          });
        }}
      >
        <div className="grid gap-2"><Label htmlFor="name">Tree name *</Label><Input id="name" name="name" required placeholder="e.g. The Shaikh Family Paths" /></div>
        <div className="grid gap-2"><Label htmlFor="founder">First ancestor (optional)</Label><Input id="founder" name="founder" placeholder="e.g. Grandfather's name" /></div>
        <div className="grid gap-2"><Label htmlFor="description">Description</Label><Textarea id="description" name="description" placeholder="Our family's journey…" /></div>
        <Button type="submit" className="w-full">🌳 Plant this tree</Button>
      </form>
      <ConfirmDialog state={confirm} onClose={() => setConfirm(null)} />
    </>
  );
}
