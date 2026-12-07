import { spawn } from "node:child_process";

export async function execute(command: string, args: string[], timeout: number, signal?: AbortSignal) {
  signal?.throwIfAborted();
  return new Promise<string>((resolve, reject) => {
    const child = spawn(command, args, { signal, windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    const timer = setTimeout(() => { child.kill(); reject(new Error(command + " timed out.")); }, timeout);
    child.stdout.on("data", data => { stdout = (stdout + data).slice(-8000); });
    child.stderr.on("data", data => { stderr = (stderr + data).slice(-8000); });
    child.once("error", error => { clearTimeout(timer); reject(error); });
    child.once("close", code => {
      clearTimeout(timer);
      if (code === 0) resolve(stdout.trim());
      else reject(new Error(command + " failed: " + stderr.trim()));
    });
  });
}
