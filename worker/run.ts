import "dotenv/config";
import type { Job } from "@prisma/client";
import { existsSync } from "node:fs";
import { unlink } from "node:fs/promises";
import { join } from "node:path";
import { setTimeout as pause } from "node:timers/promises";
import { db } from "../lib/db";
import { working, output } from "../lib/paths";
import { recordBrowser } from "./agent";
import { renderVideo } from "./render";
import { execute } from "./process";
import { reviseTimedNarration } from "./guided-narration";
import { readJobSettings } from "../lib/job-settings";
import { ACTIVE_JOB_STATUSES } from "../lib/video";

async function processJob(job: Job) {
  const dir = working(job.id);
  const where = { id: job.id, status: { in: ACTIVE_JOB_STATUSES } };
  const cancellation = new AbortController();
  const check = async () => {
    const row = await db.job.findUnique({ where: { id: job.id }, select: { status: true } });
    if (!row || row.status === "Cancelled") cancellation.abort();
  };
  const stage = async (status: string) => {
    if (!(await db.job.updateMany({ where, data: { status } })).count) cancellation.abort();
    cancellation.signal.throwIfAborted();
  };
  const watch = setInterval(() => { void check().catch(console.error); }, 500);
  const heartbeat = setInterval(() => {
    void db.job.updateMany({ where, data: { updatedAt: new Date() } }).catch(console.error);
  }, 15000);
  try {
    await check();
    const localPython = join(process.cwd(), ".venv", process.platform === "win32" ? "Scripts/python.exe" : "bin/python");
    const python = process.env.PYTHON_BIN || (existsSync(localPython) ? localPython : "python");
    const { reuseCapture, targetSeconds, refitNarration } = await readJobSettings(dir);
    const synthesize = () => execute(python, [join(process.cwd(), "worker", "tts_align.py"), dir], 20 * 60_000, cancellation.signal);
    if (!reuseCapture) {
      await recordBrowser(job, dir, cancellation.signal);
      await stage("Generating Voiceover");
      await synthesize();
    }
    if (targetSeconds && (!reuseCapture || refitNarration)) {
      await stage("Generating Voiceover");
      if (await reviseTimedNarration(job, dir, targetSeconds, cancellation.signal)) await synthesize();
    }
    await stage("Rendering Video");
    await renderVideo(job, dir, cancellation.signal);
    await stage("Completed");
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown worker error.";
    const sanitized = process.env.GEMINI_API_KEY ? message.replaceAll(process.env.GEMINI_API_KEY, "[redacted]") : message;
    await db.job.updateMany({ where, data: { status: "Failed", credentials: null, error: sanitized.split("\n").slice(-7).join("\n").slice(0, 1200) } });
    if (cancellation.signal.aborted) {
      await Promise.all([output(job.id), join(dir, "result.mp4")].map(path => unlink(path).catch(() => {})));
    }
  } finally { clearInterval(watch); clearInterval(heartbeat); }
}

async function run() {
  await db.job.updateMany({
    where: { status: { in: ACTIVE_JOB_STATUSES }, updatedAt: { lt: new Date(Date.now() - 120000) } },
    data: { status: "Failed", credentials: null, error: "The worker stopped before completing this job. Create a new video to retry." },
  });
  const active = new Set<Promise<void>>();
  for (;;) {
    if (active.size < 2) {
      const job = await db.job.findFirst({ where: { status: "Queued" }, orderBy: { createdAt: "asc" } });
      if (job) {
        const { reuseCapture } = await readJobSettings(working(job.id)).catch(() => ({ reuseCapture: false }));
        const claim = await db.job.updateMany({ where: { id: job.id, status: "Queued" }, data: { status: reuseCapture ? "Rendering Video" : "Recording Browser" } });
        if (!claim.count) continue;
        const task = processJob(job).catch(console.error).finally(() => { active.delete(task); });
        active.add(task);
        continue;
      }
      if (!active.size) return;
    }
    await pause(400);
  }
}

run().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => db.$disconnect());
