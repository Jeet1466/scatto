import { randomUUID } from "node:crypto";
import { access, copyFile, mkdir, readFile, rmdir, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { db } from "../../../../../lib/db";
import { MAX_VIDEO_SECONDS, MIN_VIDEO_SECONDS, parseVideoDuration } from "../../../../../lib/duration";
import { readTargetSeconds } from "../../../../../lib/job-settings";
import { isDashboardRequest, jobScope } from "../../../../../lib/local-request";
import { validId, working } from "../../../../../lib/paths";
import { wakeWorker } from "../../../../../lib/queue";
import { isVideoFormat } from "../../../../../lib/video";
import { readWatermark, WATERMARK_CORNERS } from "../../../../../lib/watermark";

type Params = { params: Promise<{ id: string }> };
const exists = (path: string) => access(path).then(() => true, () => false);

async function findSource(request: Request, { params }: Params) {
  const scope = await jobScope(request);
  const { id } = await params;
  if (!scope || !validId(id)) return null;
  const job = await db.job.findFirst({
    where: { ...scope.where, id, status: "Completed" },
    select: { id: true, url: true, style: true, format: true, intro: true, outro: true, color: true, corner: true, logo: true, description: true },
  });
  return job ? { job, owner: scope.owner, dir: working(id) } : null;
}

export async function GET(request: Request, args: Params) {
  const source = await findSource(request, args);
  if (!source) return new Response(null, { status: 404 });
  const { format, intro, outro, color, corner, logo } = source.job;
  const hasScenes = await exists(join(source.dir, "scene-states.json"));
  const available = await exists(join(source.dir, "aligned.json")) &&
    (hasScenes || await exists(join(source.dir, "capture.webm")));
  if (!available) return Response.json({ error: "The saved recording files for this video are unavailable." }, { status: 409 });
  return Response.json({ format, intro, outro, color, corner, hasLogo: Boolean(logo), hasScenes, targetSeconds: await readTargetSeconds(source.dir) });
}

export async function POST(request: Request, args: Params) {
  if (!isDashboardRequest(request)) return new Response(null, { status: 403 });
  const source = await findSource(request, args);
  if (!source) return new Response(null, { status: 404 });
  if (Number(request.headers.get("content-length")) > 3_000_000) return Response.json({ error: "The upload exceeds 3 MB." }, { status: 413 });
  let form: FormData;
  try { form = await request.formData(); }
  catch { return Response.json({ error: "Invalid video options." }, { status: 400 }); }
  const field = (name: string) => String(form.get(name) ?? "").trim();
  const format = field("format");
  const intro = field("intro");
  const outro = field("outro");
  const color = field("color");
  const corner = field("corner");
  const duration = field("targetDuration");
  const targetSeconds = duration ? parseVideoDuration(duration) : undefined;
  if (duration && (targetSeconds === undefined || targetSeconds < MIN_VIDEO_SECONDS || targetSeconds > MAX_VIDEO_SECONDS)) {
    return Response.json({ error: "Enter a target between 8 seconds and 10 minutes." }, { status: 400 });
  }
  if (!isVideoFormat(format) || intro.length > 120 || outro.length > 120 || !/^#[a-f0-9]{6}$/i.test(color) || !WATERMARK_CORNERS.includes(corner)) {
    return Response.json({ error: "Check the video format, titles, color, and watermark position." }, { status: 400 });
  }
  let watermark;
  try { watermark = await readWatermark(form.get("logo")); }
  catch (error) { return Response.json({ error: (error as Error).message }, { status: 400 }); }
  const id = randomUUID();
  const dir = working(id);
  const written: string[] = [];
  let created = false;
  try {
    const aligned = JSON.parse(await readFile(join(source.dir, "aligned.json"), "utf8"));
    if (!Array.isArray(aligned) || !aligned.length) throw new Error("Saved scene timeline is missing.");
    const files = new Set(["aligned.json"]);
    for (const { audio } of aligned) {
      if (!audio) continue;
      if (typeof audio !== "string" || !/^voice-\d+\.mp3$/.test(audio)) throw new Error("Invalid saved voiceover filename.");
      files.add(audio);
    }
    if (await exists(join(source.dir, "scene-states.json"))) {
      const scenes = JSON.parse(await readFile(join(source.dir, "scene-states.json"), "utf8"));
      files.add("scene-states.json");
      for (const { imageFile } of scenes) {
        if (!imageFile) continue;
        if (typeof imageFile !== "string" || !/^scene-\d+\.png$/.test(imageFile)) throw new Error("Invalid saved snapshot filename.");
        files.add(imageFile);
      }
    } else files.add("capture.webm");
    const hasTimeline = await exists(join(source.dir, "timeline.json"));
    if (hasTimeline) files.add("timeline.json");
    const retainedLogo = field("removeLogo") !== "on" && /^logo\.(png|svg)$/.test(source.job.logo ?? "") ? source.job.logo : null;
    const logo = watermark?.name ?? retainedLogo;
    if (!watermark && retainedLogo) files.add(retainedLogo);
    const refitNarration = hasTimeline && targetSeconds !== undefined && targetSeconds !== await readTargetSeconds(source.dir);

    await mkdir(dir, { recursive: false, mode: 0o700 });
    created = true;
    for (const file of files) {
      const path = join(dir, file);
      written.push(path);
      await copyFile(join(source.dir, file), path);
    }
    if (watermark) {
      const path = join(dir, watermark.name);
      written.push(path);
      await writeFile(path, watermark.bytes);
    }
    written.push(join(dir, "settings.json"));
    await writeFile(join(dir, "settings.json"), JSON.stringify({ targetSeconds, reuseCapture: true, refitNarration }));
    const job = await db.job.create({
      data: { id, owner: source.owner, url: source.job.url, style: source.job.style, description: source.job.description, format, intro, outro, color, corner, logo, auth: "none" },
      select: { id: true, url: true, style: true, format: true, intro: true, status: true, createdAt: true, error: true },
    });
    wakeWorker();
    return Response.json(job, { status: 201 });
  } catch (error) {
    if (created) {
      await Promise.all(written.map(path => unlink(path).catch(() => {})));
      await rmdir(dir).catch(() => {});
    }
    const missing = (error as NodeJS.ErrnoException).code === "ENOENT";
    return Response.json({ error: missing ? "The saved recording files for this video are unavailable." : "Scatto could not prepare this video for regeneration." }, { status: missing ? 409 : 500 });
  }
}
