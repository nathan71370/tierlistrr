import { json } from "@/lib/auth/http";
import { providerAccountUrl } from "@/lib/auth/oidc";
import { accountHrefFor } from "@/lib/oidc/flow";
import { getSessionState } from "@/lib/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const { user, via, refusal } = await getSessionState();
  return json({ user, refusal, accountHref: await accountHrefFor(via, providerAccountUrl) });
}
