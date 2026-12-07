import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { Readable } from "node:stream";
import { db } from "../../../../../lib/db";
import { jobScope } from "../../../../../lib/local-request";
import { legacyOutput, output, validId } from "../../../../../lib/paths";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const scope = await jobScope(request);
  if (!scope) return new Response(null, { status: 404 });
  const { id } = await params;
  if (!validId(id)) return new Response(null, { status: 404 });
  const job = await db.job.findFirst({ where: { ...scope.where, id, status: "Completed" }, select: { intro: true, url: true } });
  if (!job) return new Response(null, { status: 404 });
  let path = output(id);
  let file = await stat(path).catch(() => null);
  if (!file) {
    path = legacyOutput(id);
    file = await stat(path).catch(() => null);
  }
  if (!file?.size) return new Response(null, { status: 404 });
  const headers = new Headers({ "Content-Type": "video/mp4", "Accept-Ranges": "bytes", "Cache-Control": "private, no-store" });
  if (new URL(request.url).searchParams.has("download")) {
    const base = (job.intro || new URL(job.url).hostname).toWellFormed()
      .replace(/[<>:"/\\|?*\x00-\x1f\x7f]/g, "-").trim().replace(/[. ]+$/, "")
      .replace(/\.mp4$/i, "").replace(/^(CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(?=\.|$)/i, "_$1") || "Scatto video";
    const name = base + ".mp4";
    const ascii = name.replace(/[^\x20-\x7e]/g, "_");
    const utf8 = encodeURIComponent(name).replace(/['()*]/g, character => "%" + character.charCodeAt(0).toString(16));
    headers.set("Content-Disposition", 'attachment; filename="' + ascii + '"; filename*=UTF-8\'\'' + utf8);
  }
  const range = request.headers.get("range");
  let start = 0;
  let end = file.size - 1;
  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (match?.[1]) {
      start = Number(match[1]);
      if (match[2]) end = Math.min(end, Number(match[2]));
    } else if (match?.[2]) start = Math.max(0, file.size - Number(match[2]));
    else start = file.size;
    if (start > end || !Number.isSafeInteger(start)) return new Response(null, { status: 416, headers: { "Content-Range": "bytes */" + file.size } });
    headers.set("Content-Range", "bytes " + start + "-" + end + "/" + file.size);
  }
  headers.set("Content-Length", String(end - start + 1));
  return new Response(Readable.toWeb(createReadStream(path, { start, end })) as ReadableStream, { status: range ? 206 : 200, headers });
}
