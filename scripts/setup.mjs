import { config } from "dotenv";
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync } from "node:fs";
import { join } from "node:path";
const win = process.platform === "win32";
function run(command, args) {
  const result = spawnSync(command, args, { stdio: "inherit" });
  if (result.status !== 0) throw new Error(command + " failed", { cause: result.error });
}
if (!existsSync(".env")) copyFileSync(".env.example", ".env");
config({ quiet: true });
run(process.execPath, ["node_modules/prisma/build/index.js", "db", "push"]);
run(process.execPath, ["node_modules/playwright/cli.js", "install", process.env.CHROMIUM_EXECUTABLE ? "ffmpeg" : "chromium"]);
const python = join(".venv", win ? "Scripts/python.exe" : "bin/python");
if (!existsSync(python)) run("python", ["-m", "venv", ".venv"]);
run(python, ["-m", "pip", "install", "-r", "requirements.txt"]);
