import { json } from "@/lib/auth/http";
import { getSessionState } from "@/lib/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const { user, refusal } = await getSessionState();
  return json({ user, refusal });
}
