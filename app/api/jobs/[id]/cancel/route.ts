import { db } from "../../../../../lib/db";
import { isDashboardRequest, jobScope } from "../../../../../lib/local-request";
import { validId } from "../../../../../lib/paths";
import { ACTIVE_JOB_STATUSES } from "../../../../../lib/video";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!isDashboardRequest(request)) return new Response(null, { status: 403 });
  const scope = await jobScope(request);
  if (!scope) return new Response(null, { status: 404 });
  const { id } = await params;
  if (!validId(id)) return new Response(null, { status: 404 });
  const updated = await db.job.updateMany({
    where: { ...scope.where, id, status: { in: ["Queued", ...ACTIVE_JOB_STATUSES] } },
    data: { status: "Cancelled", error: null, credentials: null },
  });
  return new Response(null, { status: updated.count ? 204 : 409 });
}
