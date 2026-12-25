import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getTreeRole, canEdit } from "@/lib/permissions";
import { TreeView } from "@/components/tree-view";
import { SharePanel } from "@/components/share-panel";
import { Badge } from "@/components/ui/badge";
import { deleteTree } from "@/app/actions";
import { DeleteTreeDialog } from "@/components/confirm-dialog";

export const dynamic = "force-dynamic";

export default async function TreePage({ params }: { params: { id: string } }) {
  const session = await auth().catch(() => null);
  if (!session?.user?.id) redirect(`/login?callbackUrl=/tree/${params.id}`);
  const role = await getTreeRole(params.id, session.user.id).catch(() => null);
  if (!role) notFound(); // private tree: no access = not found
  const tree = await prisma.tree.findUnique({
    where: { id: params.id },
    include: {
      persons: { orderBy: { createdAt: "asc" } },
      relationships: true,
      access: { include: { user: { select: { name: true, email: true, image: true } } }, orderBy: { createdAt: "asc" } },
    },
  });
  if (!tree) notFound();
  const roleEmoji = { OWNER: "👑", ADMIN: "🛡️", EDITOR: "✏️", VIEWER: "👀" } as const;

  return (
    <div className="mx-auto w-full max-w-6xl min-w-0 px-4 py-8">
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1">
          <Link href="/dashboard" className="text-sm text-muted-foreground hover:text-foreground">← My worlds</Link>
          <h1 className="mt-1 truncate font-serif text-3xl font-bold sm:text-4xl">🌳 {tree.name}</h1>
          {tree.description && <p className="mt-1 text-muted-foreground">{tree.description}</p>}
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <Badge>{roleEmoji[role]} {role}</Badge>
          <Badge>✨ {tree.persons.length} members</Badge>
        </div>
      </div>

      <div className="mt-6">
        <TreeView
          treeId={tree.id}
          persons={tree.persons.map((p: any) => ({ id: p.id, name: p.name, birthYear: p.birthYear, deathYear: p.deathYear, gender: p.gender, notes: p.notes, photoUrl: p.photoUrl }))}
          rels={tree.relationships.map((r: any) => ({ id: r.id, fromPersonId: r.fromPersonId, toPersonId: r.toPersonId, type: r.type }))}
          canEditTree={canEdit(role)}
        />
      </div>

      <section className="mt-8">
        <h2 className="font-serif text-2xl font-bold">🔗 Sharing & access</h2>
        <div className="mt-4">
          <SharePanel treeId={tree.id} myRole={role} currentUserId={session.user.id}
            access={tree.access.map((a: any) => ({ id: a.id, role: a.role, user: a.user }))} />
        </div>
      </section>

      {role === "OWNER" && (
        <div className="mt-10 border-t border-destructive/40 pt-6">
          <h2 className="font-serif text-lg font-bold text-destructive">Danger zone</h2>
          <p className="mt-1 text-sm text-muted-foreground">Deleting this world removes the tree, all members and all access. This cannot be undone. You will be asked to type the tree name and slide to confirm.</p>
          <DeleteTreeDialog treeName={tree.name} memberCount={tree.persons.length} onDelete={deleteTree.bind(null, tree.id)} />
        </div>
      )}
    </div>
  );
}
