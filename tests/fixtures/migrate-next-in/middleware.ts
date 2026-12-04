import { NextResponse, type NextRequest } from "next/server";

export function middleware(request: NextRequest) {
  if (request.nextUrl.pathname === "/legacy") return NextResponse.rewrite(new URL("/posts/1", request.url));
  return NextResponse.next();
}

export const config = { matcher: ["/legacy"] };
