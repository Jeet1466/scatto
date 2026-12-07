import { briefDuration, MAX_VIDEO_SECONDS, MIN_VIDEO_SECONDS, parseVideoDuration } from "../../../lib/duration";
import { isDashboardRequest, jobScope } from "../../../lib/local-request";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { db } from "../../../lib/db";
import { seal } from "../../../lib/crypto";
import { working } from "../../../lib/paths";
import { wakeWorker } from "../../../lib/queue";
import { GUIDED_STYLE, ACTIVE_JOB_STATUSES, isVideoFormat } from "../../../lib/video";

export const dynamic = "force-dynamic";
const select = { id: true, url: true, style: true, format: true, intro: true, status: true, createdAt: true, error: true } as const;

export async function GET(request: Request) {
  const scope = await jobScope(request, true);
  if (!scope) return new Response(null, { status: 403 });
  const jobs = await db.job.findMany({ where: scope.where, select: { ...select, updatedAt: true }, orderBy: { createdAt: "desc" }, take: 30 });
  if (jobs.some(job => job.status === "Queued" || (
    ACTIVE_JOB_STATUSES.includes(job.status)
    && Date.now() - job.updatedAt.getTime() > 120000
  ))) wakeWorker();
  return Response.json(jobs);
}

export async function POST(request: Request) {
  if (!isDashboardRequest(request)) return Response.json({ error: "Open the local Scatto dashboard to create videos." }, { status: 403 });
  const scope = await jobScope(request, true);
  if (!scope) return new Response(null, { status: 403 });
  if (Number(request.headers.get("content-length")) > 3_000_000) return Response.json({ error: "The upload exceeds 3 MB." }, { status: 413 });
  let form: FormData;
  try { form = await request.formData(); }
  catch { return Response.json({ error: "Invalid form submission." }, { status: 400 }); }
  const field = (name: string) => String(form.get(name) ?? "").trim();
  const bad = (error: string) => Response.json({ error }, { status: 400 });
  let url: URL;
  try { url = new URL(field("url")); }
  catch { return bad("Enter a complete target URL."); }
  if (!["https:", "http:"].includes(url.protocol) || url.username || url.password || url.href.length > 2048) return bad("Use an HTTP or HTTPS URL without embedded credentials.");
  const style = field("style");
  const format = field("format") || "landscape";
  if (!isVideoFormat(format)) return bad("Choose a video format.");
  const description = field("description");
  const durationInput = field("targetDuration");
  const targetSeconds = durationInput ? parseVideoDuration(durationInput) : briefDuration(description);
  if ((durationInput && targetSeconds === undefined) || (targetSeconds !== undefined && (targetSeconds < MIN_VIDEO_SECONDS || targetSeconds > MAX_VIDEO_SECONDS))) {
    return bad("Enter a target between 8 seconds and 10 minutes, such as 60 or 1:30.");
  }
  const color = field("color");
  const corner = field("corner");
  const auth = field("auth");
  const intro = field("intro");
  const outro = field("outro");
  const guided = style === GUIDED_STYLE;
  if (!["Feature Walkthrough", "Marketing Promo", GUIDED_STYLE].includes(style) || description.length > 2500 || (!guided && !description)) return bad("Choose a style and enter up to 2,500 characters of description or narration.");
  if (!/^#[0-9a-f]{6}$/i.test(color) || !["top-left","top-right","bottom-left","bottom-right"].includes(corner) || intro.length > 120 || outro.length > 120) return bad("Check your brand color, corner, and title cards.");
  if (!["none","auto","manual"].includes(auth)) return bad("Choose an authentication mode.");
  const email = field("email");
  const password = form.get("password");
  if (auth === "auto" && (!email || email.length > 320 || typeof password !== "string" || !password || password.length > 1024)) return bad("Provide login email and password.");
  if (!guided && !process.env.GEMINI_API_KEY) return bad("Set GEMINI_API_KEY in .env and restart Scatto.");
  const id = randomUUID();
  const upload = form.get("logo");
  let logo: string | null = null;
  let bytes: Buffer | null = null;
  if (upload instanceof File && upload.size) {
    if (upload.size > 2_000_000) return bad("Choose a PNG or SVG under 2 MB.");
    bytes = Buffer.from(await upload.arrayBuffer());
    if (bytes.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) logo = "logo.png";
    else if (/^\s*(?:<\?xml[^?]*\?>\s*)?<svg(?:\s|>)/i.test(bytes.toString()) && !/<(?:script|foreignObject|!DOCTYPE)\b/i.test(bytes.toString())) logo = "logo.svg";
    else return bad("Choose a valid PNG or SVG.");
  }
  const dir = working(id);
  await mkdir(dir, { recursive: true, mode: 0o700 });
  if (targetSeconds !== undefined) await writeFile(join(dir, "settings.json"), JSON.stringify({ targetSeconds }));
  if (logo && bytes) await writeFile(join(dir, logo), bytes);
  const job = await db.job.create({
    data: { id, owner: scope.owner, url: url.href, style, format, description, color, corner, auth, intro, outro, logo,
      credentials: auth === "auto" ? seal({ email, password }) : null },
    select,
  });
  wakeWorker();
  return Response.json(job, { status: 201 });
}
