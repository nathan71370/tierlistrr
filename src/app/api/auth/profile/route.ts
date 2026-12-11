import { json, readJson } from "@/lib/auth/http";
import { oidc, sameOrigin } from "@/lib/auth/site";
import { renameUser } from "@/lib/auth/store";
import { getSessionState } from "@/lib/session";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!sameOrigin(request)) return json({ error: "FORBIDDEN" }, 403);
  const { user, via } = await getSessionState();
  if (!user) return json({ error: "SIGNED_OUT" }, 401);
  // A name that comes from the provider is changed there.
  if (oidc?.only || via === "provider") return json({ error: "NAME_FROM_PROVIDER" }, 403);

  const body = await readJson(request);
  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (!name || name.length > 80) return json({ error: "INVALID_NAME" }, 400);
  await renameUser(user.id, name);
  return json({ user: { ...user, name } });
}
