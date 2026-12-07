import type { Page } from "playwright";

export async function captureScene(page: Page) {
  return page.screenshot({ type: "png", timeout: 3500 });
}
