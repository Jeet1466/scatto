import { isDashboardRequest, jobScope } from "../../../../../lib/local-request";
import { db } from "../../../../../lib/db";
import { validId } from "../../../../../lib/paths";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!isDashboardRequest(request)) return new Response(null, { status: 403 });
  const scope = await jobScope(request);
  if (!scope) return new Response(null, { status: 404 });
  const { id } = await params;
  if (!validId(id)) return new Response(null, { status: 404 });
  const updated = await db.job.updateMany({ where: { ...scope.where, id, status: "Waiting for Login" }, data: { manualReady: true } });
  return new Response(null, { status: updated.count ? 204 : 409 });
}
