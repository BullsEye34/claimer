import { NextRequest, NextResponse } from "next/server";
import { AUTH_COOKIE } from "@/lib/auth";

/** Parse session from cookie. Proxy runs in Node.js runtime, so Buffer is available. */
function parseSession(req: NextRequest) {
  const raw = req.cookies.get(AUTH_COOKIE)?.value;
  if (!raw) return null;
  try {
    return JSON.parse(Buffer.from(raw, "base64").toString("utf8")) as {
      id: string;
      role: string;
    };
  } catch {
    return null;
  }
}

export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // Always allow: login page, auth API routes
  if (pathname.startsWith("/login") || pathname.startsWith("/api/auth")) {
    return NextResponse.next();
  }

  const session = parseSession(req);

  if (!session) {
    // API routes → 401 JSON so client components can handle it gracefully
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }
    // Page routes → redirect to login
    const loginUrl = new URL("/login", req.url);
    if (pathname !== "/") loginUrl.searchParams.set("from", pathname);
    return NextResponse.redirect(loginUrl);
  }

  const { role } = session;

  // Customers are restricted to /claims, /claims/new, /claims/[id], /settings
  if (role === "CUSTOMER") {
    const blocked =
      pathname === "/" ||
      pathname.startsWith("/fraud") ||
      pathname.startsWith("/analytics");

    if (blocked) {
      if (pathname.startsWith("/api/")) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
      return NextResponse.redirect(new URL("/claims", req.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
