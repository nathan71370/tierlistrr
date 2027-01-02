import { notFound } from "next/navigation";
import { getTierlistView } from "@/lib/data";
import { getCurrentSession } from "@/lib/session";
import { isAiConfigured } from "@/lib/ai";
import { readHomeUrl } from "@/lib/home";
import { SiteHeader } from "@/components/SiteHeader";
import { TierBoard } from "@/components/board/TierBoard";

export const dynamic = "force-dynamic";

export default async function TierlistPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ u?: string | string[] }>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const requestedUserId = typeof sp.u === "string" ? sp.u : null;

  const session = await getCurrentSession();
  const currentUserId = session?.user?.id ?? null;

  // Read at each request; the home button is for signed-in people only.
  const homeHref = readHomeUrl(process.env);

  const view = await getTierlistView(slug, { currentUserId, requestedUserId });
  if (!view) notFound();

  return (
    <>
      <SiteHeader homeHref={currentUserId ? homeHref : null} />
      <TierBoard
        tierlist={view.tierlist}
        ownerLabel={view.ownerLabel}
        initialTiers={view.tiers}
        initialItems={view.items}
        initialPlacements={view.placements}
        participants={view.participants}
        viewedUserId={view.viewedUserId}
        currentUserId={currentUserId}
        canEdit={view.canEdit}
        isOwner={view.isOwner}
        isAuthed={view.isAuthed}
        isConsensus={view.isConsensus}
        consensusAvailable={view.consensusAvailable}
        aiEnabled={isAiConfigured()}
      />
    </>
  );
}
