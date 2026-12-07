import "dotenv/config";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, realpathSync, renameSync } from "node:fs";
import { resolve } from "node:path";
import { join } from "node:path";

const mode = process.argv[2];
if (!["dev", "start"].includes(mode)) throw new Error("Choose dev or start.");
const configured = process.env.SCATTO_ORIGIN ? new URL(process.env.SCATTO_ORIGIN) : null;
const local = !configured || ["localhost", "127.0.0.1", "[::1]"].includes(configured.hostname);
const port = configured?.port || (configured?.protocol === "http:" && !local ? "80" : "3000");
if (configured && (!["http:", "https:"].includes(configured.protocol) || configured.origin !== configured.href.replace(/\/$/, ""))) {
  throw new Error("SCATTO_ORIGIN must be an origin such as http://192.168.1.25:3000.");
}
const root = realpathSync(process.cwd());
const oldOutputs = resolve(root, "public", "outputs");
const privateRoot = resolve(root, ".clipflow");
if (existsSync(oldOutputs) && realpathSync(oldOutputs) === oldOutputs) {
  mkdirSync(privateRoot, { recursive: true });
  if (realpathSync(privateRoot) !== privateRoot) throw new Error("Unexpected video storage location.");
  for (const entry of readdirSync(oldOutputs, { withFileTypes: true })) {
    if (!entry.isFile() || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}\.mp4$/i.test(entry.name)) continue;
    const dir = join(privateRoot, entry.name.slice(0, -4));
    mkdirSync(dir, { recursive: true });
    if (realpathSync(dir) !== dir) continue;
    const current = join(dir, "video.mp4");
    if (!existsSync(current)) renameSync(join(oldOutputs, entry.name), current);
  }
}
const result = spawnSync(process.execPath, [
  join("node_modules", "next", "dist", "bin", "next"), mode, "-H", local || configured?.protocol === "https:" ? "127.0.0.1" : "0.0.0.0",
  "-p", process.env.SCATTO_PORT || port, ...process.argv.slice(3),
], { stdio: "inherit" });
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
