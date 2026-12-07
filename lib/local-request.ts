import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";

const sessionCookie = "scatto-session";
const localHosts = new Set(["localhost", "127.0.0.1", "[::1]"]);

function requestOrigin(request: Request) {
  const host = request.headers.get("host");
  if (!host) return null;
  try {
    const configured = process.env.SCATTO_ORIGIN ? new URL(process.env.SCATTO_ORIGIN) : null;
    if (configured?.host === host && ["http:", "https:"].includes(configured.protocol)) return configured;
    const candidate = new URL("http://" + host);
    if (candidate.host !== host || !localHosts.has(candidate.hostname)) return null;
    // Local aliases are allowed on the same HTTP listener in LAN mode.
    if (configured && (configured.protocol !== "http:" || (candidate.port || "80") !== (process.env.SCATTO_PORT || configured.port || "80"))) return null;
    return candidate;
  } catch { return null; }
}

export function isDashboardRequest(request: Request) {
  const origin = requestOrigin(request);
  return origin !== null && request.headers.get("origin") === origin.origin;
}

export async function jobScope(request: Request, create = false) {
  const origin = requestOrigin(request);
  if (!origin || request.headers.get("sec-fetch-site") === "cross-site") return null;
  const jar = await cookies();
  let token = jar.get(sessionCookie)?.value;
  if (!token || !/^[a-f0-9]{64}$/.test(token)) {
    if (!create) return null;
    token = randomBytes(32).toString("hex");
    jar.set(sessionCookie, token, { httpOnly: true, secure: origin.protocol === "https:", sameSite: "strict", path: "/", maxAge: 60 * 60 * 24 * 365 });
  }
  const owner = createHash("sha256").update(token).digest("hex");
  return {
    owner,
    where: { OR: !process.env.SCATTO_ORIGIN && localHosts.has(origin.hostname) ? [{ owner }, { owner: null }] : [{ owner }] },
  };
}
