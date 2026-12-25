import Link from "next/link";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { acceptInvite } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function InvitePage({ params }: { params: { token: string } }) {
  const [session, invite] = await Promise.all([
    auth().catch(() => null),
    prisma.invite.findUnique({ where: { token: params.token }, include: { tree: { select: { name: true } }, createdBy: { select: { name: true } } } }).catch(() => null),
  ]);
  const expired = !invite || invite.expiresAt < new Date();
  return (
    <div className="mx-auto flex w-full max-w-md px-4 py-20">
      <Card className="w-full text-center">
        <CardHeader>
          <div className="text-4xl" aria-hidden>🌌</div>
          <CardTitle>{expired ? "This path has faded" : `You're invited to ${invite!.tree.name}`}</CardTitle>
          <CardDescription>
            {expired
              ? "This invite link is invalid or expired. Ask the tree admin to send a fresh one."
              : `${invite!.createdBy.name ?? "A family member"} invited you as ${invite!.role === "EDITOR" ? "an editor ✏️" : invite!.role === "ADMIN" ? "an admin 🛡️" : "a viewer 👀"}.`}
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3">
          {!expired && (session?.user ? (
            <form action={acceptInvite.bind(null, params.token)}>
              <Button type="submit" size="lg" className="w-full">🌳 Join this tree</Button>
            </form>
          ) : (
            <Link href={`/login?callbackUrl=/invite/${params.token}`}><Button size="lg" className="w-full">Sign in with Google to join</Button></Link>
          ))}
          <Link href="/" className="text-sm text-muted-foreground hover:text-foreground">Back to homepage</Link>
        </CardContent>
      </Card>
    </div>
  );
}
