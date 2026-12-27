import Link from "next/link";
import { auth, signOut } from "@/lib/auth";
import { Button } from "@/components/ui/button";

export async function Nav() {
  const session = await auth().catch(() => null);
  return (
    <header className="sticky top-0 z-40 border-b border-border/60 bg-background/80 backdrop-blur">
      <div className="mx-auto flex h-16 w-full max-w-6xl min-w-0 items-center gap-3 px-4">
        <Link href="/" className="flex min-w-0 items-center gap-2 font-serif text-lg font-bold">
          <span aria-hidden className="text-2xl">🌌</span>
          <span className="truncate">World of Paths <span className="hidden text-sand-300 lg:inline">— Family Tree</span></span>
        </Link>
        <nav className="ml-auto flex shrink-0 items-center gap-1 sm:gap-2">
          <Link href="/#how" className="hidden rounded-md px-3 py-2 text-sm text-muted-foreground hover:text-foreground md:block">How it works</Link>
          <Link href="/#stats" className="hidden rounded-md px-3 py-2 text-sm text-muted-foreground hover:text-foreground md:block">Stats</Link>
          {session?.user ? (
            <>
              <Link href="/dashboard"><Button size="sm">My Worlds</Button></Link>
              <form action={async () => { "use server"; await signOut({ redirectTo: "/" }); }}>
                <Button size="sm" variant="ghost" type="submit">Sign out</Button>
              </form>
            </>
          ) : (
            <Link href="/login"><Button size="sm">Sign in with Google</Button></Link>
          )}
        </nav>
      </div>
    </header>
  );
}
