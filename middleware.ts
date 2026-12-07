import { NextResponse, type NextRequest } from "next/server";

export function middleware(request: NextRequest) {
  try {
    const path = decodeURIComponent(request.nextUrl.pathname).replaceAll("\\", "/").toLowerCase();
    if (path === "/outputs" || path.startsWith("/outputs/")) return new Response(null, { status: 404 });
  } catch { return new Response(null, { status: 400 }); }
  return NextResponse.next();
}

export const config = { matcher: "/((?!_next/static|_next/image|favicon.ico).*)" };
