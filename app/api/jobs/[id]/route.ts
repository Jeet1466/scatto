import { realpath, rm } from "node:fs/promises";
import { resolve } from "node:path";
import { db } from "../../../../lib/db";
import { isDashboardRequest, jobScope } from "../../../../lib/local-request";
import { legacyOutput, output, validId, working } from "../../../../lib/paths";
import { DELETABLE_JOB_STATUSES } from "../../../../lib/video";

async function removeJobFile(path: string, recursive: boolean) {
  const workspace = await realpath(process.cwd());
  const expected = resolve(workspace, path.slice(process.cwd().length + 1));
  let actual: string;
  try { actual = await realpath(path); }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return;
    throw error;
  }
  if (actual !== expected) throw new Error("Unexpected video storage location.");
  await rm(actual, { recursive, force: true });
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!isDashboardRequest(request)) return new Response(null, { status: 403 });
  const scope = await jobScope(request);
  if (!scope) return new Response(null, { status: 404 });
  const { id } = await params;
  if (!validId(id)) return new Response(null, { status: 404 });
  const job = await db.job.findFirst({ where: { ...scope.where, id }, select: { status: true } });
  if (!job) return new Response(null, { status: 404 });
  if (!DELETABLE_JOB_STATUSES.includes(job.status)) return new Response(null, { status: 409 });
  try {
    await removeJobFile(output(id), false);
    await removeJobFile(legacyOutput(id), false);
    await removeJobFile(working(id), true);
    await db.job.deleteMany({ where: { ...scope.where, id, status: { in: DELETABLE_JOB_STATUSES } } });
    return new Response(null, { status: 204 });
  } catch {
    return Response.json({ error: "Could not delete all files for this video. Close playback and try again." }, { status: 500 });
  }
}
