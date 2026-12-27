"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { createInvite, updateAccessRole, removeAccess } from "@/app/actions";
import { ConfirmDialog, type ConfirmState } from "@/components/confirm-dialog";

export interface AccessRow { id: string; role: string; user: { name: string | null; email: string | null; image: string | null }; }
const roleEmoji: Record<string, string> = { OWNER: "👑", ADMIN: "🛡️", EDITOR: "✏️", VIEWER: "👀" };

export function SharePanel({ treeId, access, myRole, currentUserId }: {
  treeId: string; access: AccessRow[]; myRole: string; currentUserId: string;
}) {
  const [link, setLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [confirm, setConfirm] = useState<ConfirmState | null>(null);
  const isAdmin = myRole === "OWNER" || myRole === "ADMIN";
  return (
    <div className="grid min-w-0 gap-6 lg:grid-cols-2">
      <div className="min-w-0 rounded-xl border bg-card/80 p-5">
        <h3 className="font-serif text-lg font-bold">🔗 Invite family</h3>
        {isAdmin ? (
          <form onSubmit={e => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            const role = String(fd.get("role") || "VIEWER");
            const email = String(fd.get("email") || "").trim();
            setConfirm({
              title: "🔗 Create this invite link?",
              description: <>Anyone with the link{email ? <> sent to <strong>{email}</strong></> : null} can join as <strong>{roleEmoji[role]} {role}</strong> for 7 days.{role !== "VIEWER" ? " They will be able to change the tree." : " They can view only."}</>,
              actionLabel: "✨ Create invite link",
              onConfirm: async () => {
                const token = await createInvite(treeId, fd);
                setLink(`${window.location.origin}/invite/${token}`); setCopied(false);
              },
            });
          }} className="mt-4 grid gap-3">
            <div className="grid gap-1.5"><Label>Access level</Label>
              <Select name="role" defaultValue="VIEWER">
                <option value="VIEWER">👀 Viewer — view only</option>
                <option value="EDITOR">✏️ Editor — can add & edit members</option>
                {myRole === "OWNER" && <option value="ADMIN">🛡️ Admin — manage sharing too</option>}
              </Select></div>
            <div className="grid gap-1.5"><Label>Only for this email (optional)</Label>
              <Input name="email" type="email" placeholder="family@example.com" /></div>
            <Button type="submit">✨ Create invite link (7 days)</Button>
          </form>
        ) : (
          <p className="mt-3 text-sm text-muted-foreground">Only admins can invite people to this tree. Your access: {roleEmoji[myRole]} {myRole}.</p>
        )}
        {link && (
          <div className="mt-4 grid gap-2">
            <Label>Share this link</Label>
            <div className="flex min-w-0 gap-2">
              <Input readOnly value={link} className="min-w-0 flex-1" onFocus={e => e.target.select()} />
              <Button type="button" variant="secondary" className="shrink-0"
                onClick={async () => { await navigator.clipboard.writeText(link); setCopied(true); }}>
                {copied ? "✅ Copied" : "Copy"}
              </Button>
            </div>
            <a className="text-sm text-sand-300 underline" target="_blank" rel="noreferrer"
              href={`https://wa.me/?text=${encodeURIComponent(`🌌 Join our family tree on World of Paths: ${link}`)}`}>
              💬 Share on WhatsApp
            </a>
          </div>
        )}
      </div>

      <div className="min-w-0 rounded-xl border bg-card/80 p-5">
        <h3 className="font-serif text-lg font-bold">🧑‍🤝‍🧑 Who can access this tree</h3>
        <ul className="mt-4 grid gap-3">
          {access.map(a => (
            <li key={a.id} className="flex min-w-0 flex-wrap items-center gap-2 border-b border-border/50 pb-3 last:border-0">
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium">{a.user.name ?? "Family member"}</div>
                <div className="truncate text-xs text-muted-foreground">{a.user.email ?? ""}</div>
              </div>
              <Badge>{roleEmoji[a.role]} {a.role}</Badge>
              {isAdmin && a.role !== "OWNER" && (
                <>
                  <form onSubmit={e => {
                      e.preventDefault();
                      const fd = new FormData(e.currentTarget);
                      const role = String(fd.get("role") || a.role);
                      if (role === a.role) return;
                      setConfirm({
                        title: "🛡️ Change their access?",
                        description: <><strong>{a.user.name ?? a.user.email ?? "This member"}</strong> will go from <strong>{roleEmoji[a.role]} {a.role}</strong> to <strong>{roleEmoji[role]} {role}</strong>.{role === "VIEWER" ? " They will no longer be able to edit." : " They will be able to change the tree."}</>,
                        actionLabel: "Yes, change role",
                        onConfirm: async () => { await updateAccessRole(treeId, a.id, fd); },
                      });
                    }} className="flex items-center gap-1">
                    <Select name="role" defaultValue={a.role} className="h-9 w-32" aria-label="Change role">
                      <option value="VIEWER">👀 Viewer</option>
                      <option value="EDITOR">✏️ Editor</option>
                      {myRole === "OWNER" && <option value="ADMIN">🛡️ Admin</option>}
                    </Select>
                    <Button size="sm" variant="secondary" type="submit">Save</Button>
                  </form>
                  <Button size="sm" variant="ghost" onClick={() => setConfirm({
                    title: "🚫 Remove their access?",
                    description: <><strong>{a.user.name ?? a.user.email ?? "This member"}</strong> ({roleEmoji[a.role]} {a.role}) will immediately lose access to this tree. You can invite them again later.</>,
                    actionLabel: "Yes, remove access",
                    destructive: true,
                    onConfirm: async () => { await removeAccess(treeId, a.id); },
                  })}>Remove</Button>
                </>
              )}
            </li>
          ))}
        </ul>
        <ConfirmDialog state={confirm} onClose={() => setConfirm(null)} />
        <p className="mt-3 text-xs text-muted-foreground">Signed in as {access.find(a => a.user.email)?.user.email ?? "you"} · {currentUserId ? "" : ""}Admins can promote viewers to editors anytime.</p>
      </div>
    </div>
  );
}
