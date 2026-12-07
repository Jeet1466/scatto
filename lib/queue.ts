import { spawn, type ChildProcess } from "node:child_process";
import { join } from "node:path";
const state = globalThis as typeof globalThis & { clipflowWorker?: ChildProcess };
export function wakeWorker() {
  if (state.clipflowWorker) return;
  const child = spawn(process.execPath, [join(process.cwd(), "node_modules", "tsx", "dist", "cli.mjs"), "worker/run.ts"], { stdio: "inherit", windowsHide: true });
  state.clipflowWorker = child;
  const clear = () => { if (state.clipflowWorker === child) delete state.clipflowWorker; };
  child.once("error", clear);
  child.once("exit", clear);
}
