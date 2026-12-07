import { randomBytes } from "node:crypto";
import { writeFile, unlink } from "node:fs/promises";
import { createServer } from "node:http";
import { join } from "node:path";
import type { Page } from "playwright";
import { WIDTH, HEIGHT, type RecordedAction } from "../lib/video";

export async function openBrowserPanel(original: Page, dir: string, capture?: { now: () => number; actions: RecordedAction[]; observe: (page: Page) => Promise<void>; schedule: (page: Page) => void }) {
  const token = randomBytes(32).toString("hex");
  const path = join(dir, "browser-panel.json");
  let busy = false;
  const server = createServer(async (request, response) => {
    if (request.headers.authorization !== "Bearer " + token) { response.writeHead(403).end(); return; }
    if (busy) { response.writeHead(409).end(); return; }
    busy = true;
    try {
      const page = original.context().pages().at(-1) ?? original;
      if (request.method === "GET") {
        const frame = await page.screenshot({ type: "jpeg", quality: 55, timeout: 1800 });
        response.writeHead(200, { "Content-Type": "image/jpeg", "Cache-Control": "no-store" }).end(frame);
        return;
      }
      let body = "";
      for await (const part of request) {
        body += part;
        if (body.length > 8192) { response.writeHead(413).end(); return; }
      }
      const input = JSON.parse(body);
      const point = Number.isFinite(input.x) && Number.isFinite(input.y) && input.x >= 0 && input.x <= 1 && input.y >= 0 && input.y <= 1;
      if (input.type === "click" && point) {
        const x = input.x * (WIDTH - 1);
        const y = input.y * (HEIGHT - 1);
        const target = capture && page === original ? await page.evaluate(({ x, y }) => {
          const element = document.elementFromPoint(x, y);
          const control = element?.closest("button,a,input,select,textarea,label,[role=button],[role=option],[role=tab],[role=menuitem],[role=combobox]") ?? element;
          if (!control || control.matches("input[type=password]")) return null;
          const field = control.matches("input,select,textarea,[role=combobox]");
          const raw = control.getAttribute("aria-label") || control.getAttribute("placeholder") ||
            control.getAttribute("title") || (field ? "" : control.textContent) || "";
          const label = raw.replace(/\s+/g, " ").trim().slice(0, 70);
          const bounds = control.getBoundingClientRect();
          const box = bounds.width > 500 || bounds.height > 160
            ? { x: Math.max(0, x - 15), y: Math.max(0, y - 15), width: 30, height: 30 }
            : { x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height };
          return { label: !label || /@|\d{5}|password|secret|token|card number/i.test(label) ? "On-screen control" : label, kind: field ? "field" : "click", box };
        }, { x, y }).catch(() => null) : null;

        if (capture) await capture.observe(page);
        const atMs = capture?.now() ?? 0;
        await page.mouse.click(x, y);
        if (target && capture) {
          const action: RecordedAction = { ...target, atMs };
          capture.actions.push(action);
          // Read a heading after the click, never field values or typed text.
          const heading = await page.evaluate(() => (document.querySelector("h1,[role=heading][aria-level=\"1\"]")?.textContent || "").trim().slice(0, 80)).catch(() => "");
          if (heading && !/@|\d{5}|password|secret|token/i.test(heading)) action.nextHeading = heading;
        }
      } else if (input.type === "scroll" && point && Number.isFinite(input.delta) && Math.abs(input.delta) <= 1500) {
        await page.mouse.move(input.x * (WIDTH - 1), input.y * (HEIGHT - 1));
        await page.mouse.wheel(0, input.delta);
        if (capture && page === original && input.delta !== 0) {
          const atMs = capture.now();
          const previous = capture.actions.at(-1);
          if (!previous || previous.kind !== "scroll" || atMs - previous.atMs > 1000) {
            capture.actions.push({
              atMs, kind: "scroll", label: input.delta > 0 ? "Scroll down" : "Scroll up",
              box: { x: Math.max(0, input.x * WIDTH - 15), y: Math.max(0, input.y * HEIGHT - 15), width: 30, height: 30 },
            });
          }
        }
      } else if (input.type === "text" && typeof input.text === "string" && input.text.length <= 1000) {
        await page.keyboard.insertText(input.text);
      } else if (input.type === "key" && /^(?:(?:Shift|Control)\+)?(?:Tab|Enter|Escape|Backspace|Delete|ArrowUp|ArrowDown|ArrowLeft|ArrowRight|Home|End|PageUp|PageDown|a)$/.test(input.key)) {
        await page.keyboard.press(input.key);
      } else { response.writeHead(400).end(); return; }
      capture?.schedule(page);
      response.writeHead(204).end();
    } catch { response.writeHead(503).end(); }
    finally { busy = false; }
  });
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  try {
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("Could not start the browser panel.");
    await writeFile(path, JSON.stringify({ port: address.port, token }), { mode: 0o600 });
  } catch (error) { server.close(); throw error; }
  return async () => {
    server.close();
    server.closeAllConnections();
    await unlink(path).catch(() => {});
  };
}
