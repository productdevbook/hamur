import { createHmac, timingSafeEqual } from "node:crypto"
import { stripBase } from "../shared/url.ts"
import { matchesRoute } from "./dev-handlers.ts"
import { bare, crossSiteResponse, isLoopback } from "./hosts.ts"

export { createDevToken, DEV_TOKEN_ENV } from "./runner-protocol.ts"
export const DEV_TOKEN_PARAM = "hamur-dev-token"

const BASE_ROUTES = [
  "/_hamur/devtools/",
  "/_hamur/open-in-editor",
  "/_hamur/routes",
  "/_hamur/inspect",
  "/_hamur/dev/mcp",
]
/** Headers a reverse proxy, tunnel or CDN adds; a browser on this machine sends none of them. */
const PROXY_HEADERS = [
  "forwarded",
  "x-forwarded-for",
  "x-forwarded-host",
  "x-forwarded-proto",
  "x-forwarded-port",
  "x-real-ip",
  "cf-connecting-ip",
  "true-client-ip",
  "via",
  "cdn-loop",
]
const DEV_COOKIE = /^hamur-dev-\d+$/
const TEXT = { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" }

export const devCookieName = (port: number): string => `hamur-dev-${port}`

/** The cookie's value: an HMAC of the port keyed by the token, so the cookie a browser sends to another port of the host proves nothing there and leaks no token. */
export const devCookieValue = (token: string, port: number): string =>
  createHmac("sha256", token).update(String(port)).digest("base64url")

export interface DevDataPaths {
  baseURL: string
  /** `/_hamur/logs`, outside `app.baseURL`. */
  logs: string
  /** `/_hamur/overlay`, outside `app.baseURL`: it answers source snippets. */
  overlay: string
  /** `/_hamur/reload`, a dev data route only with `?devtools=1`. */
  reload: string
  /** The routes of the dev handlers, below `app.baseURL`; those under `/_hamur/` are dev data routes. */
  handlerRoutes: readonly string[]
}

/** The path with each segment decoded as the router decodes it (`/_hamur/devtool%73` is `/_hamur/devtools`); `undefined` for a malformed escape. */
export function decodedPath(pathname: string): string | undefined {
  try {
    return pathname
      .split("/")
      .map((segment) => (segment.includes("%") ? decodeURIComponent(segment) : segment))
      .join("/")
  } catch {
    return undefined
  }
}

/** The paths that take the dev data route rule, read as the router reads them; a malformed escape takes the rule too. */
export function isDevDataRoute(url: URL, paths: DevDataPaths): boolean {
  const pathname = decodedPath(url.pathname)
  if (pathname === undefined) return true
  if (pathname === paths.logs || pathname === paths.overlay) return true
  if (pathname === paths.reload) return url.searchParams.get("devtools") === "1"
  const path = stripBase(pathname, paths.baseURL)
  if (path === undefined) return false
  return (
    BASE_ROUTES.some((route) => matchesRoute(route, path)) ||
    paths.handlerRoutes.some((route) => route.startsWith("/_hamur/") && matchesRoute(route, path))
  )
}

/** `Sec-Fetch-Site` absent, `same-origin` or `none`, and `Origin` absent or the request URL's own origin; another localhost port is another app. */
export function isSameOrigin(request: Request, publicOrigin?: string): boolean {
  const site = request.headers.get("sec-fetch-site")
  if (site !== null && site !== "same-origin" && site !== "none") return false
  const origin = request.headers.get("origin")
  return origin === null || origin === new URL(request.url).origin || origin === publicOrigin
}

const isLoopbackPeer = (address: string): boolean =>
  isLoopback(bare(address)) || /^::ffff:127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/i.test(bare(address))

/** A loopback peer, a local `Host`, no proxy header and `Sec-Fetch-Site` absent, `same-origin` or `none`: what a browser on this machine sends, and a tunnel or proxy does not. */
export function isLocalRequest(request: Request, peer: string | undefined): boolean {
  if (peer === undefined || !isLoopbackPeer(peer)) return false
  const host = bare(new URL(request.url).hostname)
  if (host !== "localhost" && !host.endsWith(".localhost") && !isLoopback(host)) return false
  const site = request.headers.get("sec-fetch-site")
  if (site !== null && site !== "same-origin" && site !== "none") return false
  return !PROXY_HEADERS.some((name) => request.headers.has(name))
}

export function cookieValue(request: Request, name: string): string | undefined {
  for (const part of (request.headers.get("cookie") ?? "").split(";")) {
    const at = part.indexOf("=")
    if (at > 0 && part.slice(0, at).trim() === name) return part.slice(at + 1).trim()
  }
  return undefined
}

export function sameToken(given: string, token: string): boolean {
  const a = Buffer.from(given)
  const b = Buffer.from(token)
  return a.length === b.length && timingSafeEqual(a, b)
}

/** `request` without any `hamur-dev-<port>` cookie, this server's or another's, so no dev handler, loader, `$fetch` forward or log sees one. */
export function withoutDevCookie(request: Request): Request {
  const header = request.headers.get("cookie")
  if (header === null) return request
  const parts = header
    .split(";")
    .map((part) => part.trim())
    .filter(Boolean)
  const kept = parts.filter((part) => !DEV_COOKIE.test(part.split("=", 1)[0]!.trim()))
  if (kept.length === parts.length) return request
  const headers = new Headers(request.headers)
  if (kept.length) headers.set("cookie", kept.join("; "))
  else headers.delete("cookie")
  // Bun's `new Request(request, { headers })` keeps the source's headers when the new set is empty.
  return new Request(request.url, {
    method: request.method,
    headers,
    body: request.body,
    signal: request.signal,
    redirect: request.redirect,
  })
}

export interface DevDataGuard {
  /** The answer to a `?hamur-dev-token=` GET, the refusal of a dev data route request, or `undefined` to go on. */
  check(request: Request, peer: string | undefined, port: number): Response | undefined
}

/** The one check of every dev data route, run by the runner right after the allowed-host check. */
export function createDevDataGuard(options: {
  token: string
  secure: boolean
  paths: () => DevDataPaths
  publicOrigin?: string
  warn: (line: string) => void
}): DevDataGuard {
  const warned = new Set<string>()
  return {
    check(request, peer, port) {
      const url = new URL(request.url)
      const given = request.method === "GET" ? url.searchParams.get(DEV_TOKEN_PARAM) : null
      if (given !== null) {
        if (!sameToken(given, options.token)) return new Response("Wrong dev token", { status: 403, headers: TEXT })
        url.searchParams.delete(DEV_TOKEN_PARAM)
        return new Response(null, {
          status: 303,
          headers: {
            location: `/${url.pathname.replace(/^\/+/, "")}${url.search}`,
            "set-cookie": `${devCookieName(port)}=${devCookieValue(options.token, port)}; Path=/; HttpOnly; SameSite=Strict${options.secure ? "; Secure" : ""}`,
            "cache-control": "no-store",
            "referrer-policy": "no-referrer",
          },
        })
      }
      if (!isDevDataRoute(url, options.paths())) return undefined
      if (!isSameOrigin(request, options.publicOrigin)) return crossSiteResponse(url.pathname)
      if (
        isLocalRequest(request, peer) ||
        sameToken(cookieValue(request, devCookieName(port)) ?? "", devCookieValue(options.token, port))
      )
        return undefined
      const from = peer ?? "an unknown address"
      if (!warned.has(from)) {
        warned.add(from)
        options.warn(`Refused ${url.pathname} from ${from}: no dev token`)
      }
      return new Response(
        `${url.pathname} needs the dev token on this device; open a URL with ?${DEV_TOKEN_PARAM}=<token> as hamur dev printed it`,
        { status: 403, headers: TEXT },
      )
    },
  }
}
