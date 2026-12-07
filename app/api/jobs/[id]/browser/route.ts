import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { db } from "../../../../../lib/db";
import { isDashboardRequest, jobScope } from "../../../../../lib/local-request";
import { validId, working } from "../../../../../lib/paths";
import { GUIDED_RECORDING_STATUS } from "../../../../../lib/video";

type Params = { params: Promise<{ id: string }> };
async function relay(request: Request, { params }: Params) {
  if (request.method === "POST" && !isDashboardRequest(request)) return new Response(null, { status: 403 });
  const scope = await jobScope(request);
  if (!scope) return new Response(null, { status: 404 });
  const { id } = await params;
  if (!validId(id)) return new Response(null, { status: 404 });
  const job = await db.job.findFirst({ where: { ...scope.where, id }, select: { status: true } });
  if (!job || !["Waiting for Login", GUIDED_RECORDING_STATUS].includes(job.status)) return new Response(null, { status: 404 });
  try {
    const { port, token } = JSON.parse(await readFile(join(working(id), "browser-panel.json"), "utf8"));
    if (!Number.isInteger(port) || port < 1024 || port > 65535 || !/^[a-f0-9]{64}$/.test(token)) return new Response(null, { status: 503 });
    const body = request.method === "POST" ? await request.text() : undefined;
    if (body && body.length > 8192) return new Response(null, { status: 413 });
    const result = await fetch("http://127.0.0.1:" + port, {
      method: request.method, headers: { Authorization: "Bearer " + token },
      body, signal: AbortSignal.timeout(3500), cache: "no-store",
    });
    const headers = { "Cache-Control": "no-store", "Content-Type": "image/jpeg" };
    return new Response(request.method === "GET" && result.ok ? result.body : null, { status: result.status, headers });
  } catch { return new Response(null, { status: 503 }); }
}
export const GET = relay;
export const POST = relay;
