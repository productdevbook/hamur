import { currentOf, type RequestInput } from "../shared/request-input.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"
import { slashPath } from "../shared/slash-path.ts"
import { HAMUR_W2088 } from "../shared/diagnostics/texts/server.ts"
import { eventInternals, type HamurEvent } from "./event.ts"

const INTERNAL =
  /(?:^|\/)(?:node_modules\/(?:hamur|@hamur\/[^/]+)|packages\/hamur\/(?:src|dist))\/|^node:|^native$|^bun:/

interface Frame {
  name?: string
  file: string
  line: string
}

function decoded(path: string): string {
  try {
    return decodeURI(path)
  } catch {
    return path
  }
}

/** A frame's file as `/` segments: a `file://` URL decoded, the `/` before a drive letter dropped, the drive letter lower case. */
const pathOf = (file: string) =>
  slashPath(file.startsWith("file://") ? decoded(file.slice(7)) : file)
    .replace(/^\/(?=[A-Za-z]:\/)/, "")
    .replace(/^[A-Za-z]:/, (drive) => drive.toLowerCase())

function userFrame(stack: string | undefined): Frame | undefined {
  const frames: Frame[] = []
  for (const text of (stack ?? "").split("\n").slice(1)) {
    const found = /^\s*at (?:(.+?) \()?(.+?):(\d+):\d+\)?\s*$/.exec(text)
    if (!found) continue
    const file = pathOf(found[2]!)
    if (INTERNAL.test(file)) continue
    const name = found[1] === "<anonymous>" ? undefined : found[1]
    frames.push({ ...(name ? { name } : {}), file, line: found[3]! })
  }
  return frames.find((frame) => frame.file.includes("/app/")) ?? frames[0]
}

/**
 * True when Hamur's own code (the `hamur` package or an `@hamur/*` one) reads the request for the app's code below it: a Hamur
 * frame comes before the first frame of the app. A stack with no app frame is not Hamur's: Bun drops the frame of a load that
 * reads in a tail call, which leaves Hamur's loader as the caller.
 */
export function calledFromInternals(stack: string | undefined): boolean {
  let internal = false
  for (const text of (stack ?? "").split("\n").slice(2)) {
    const found = /\(?([^()\s]+):\d+:\d+\)?\s*$/.exec(text)?.[1]
    if (found === undefined || found === "native") continue
    if (!INTERNAL.test(pathOf(found))) return internal
    internal = true
  }
  return false
}

const WHOLE = new Set<PropertyKey>(["entries", "keys", "values", "forEach", "toJSON", Symbol.iterator])

/** What a call of `member` on the request's headers reads, or `undefined` for a write. */
function headerRead(member: PropertyKey, args: unknown[]): string | undefined {
  if (member === "get" || member === "has")
    return `the header ${JSON.stringify(typeof args[0] === "string" ? args[0].toLowerCase() : String(args[0]))}`
  if (member === "getSetCookie") return 'the header "set-cookie"'
  if (WHOLE.has(member)) return "the request headers"
  return undefined
}

const unwatched = new WeakMap<Request, Headers>()

/** The request's headers without the guard: for Hamur's own reads that report themselves through `assertStaticRead`. */
export function requestHeaders(request: Request): Headers
export function requestHeaders(request: RequestInput): RequestInput["headers"]
export function requestHeaders(request: RequestInput): RequestInput["headers"] {
  const current = currentOf(request)
  return (current && unwatched.get(current)) ?? request.headers
}

/** Shadows `request.headers` and `request.clone` until the returned release runs: a read through them, `new Request(request)` and `fetch(request)` included, calls `read`. */
export function watchRequest(request: Request, read: (what: string, stack: string | undefined) => void): () => void {
  const report = (what: string, stack: string | undefined) => {
    if (!calledFromInternals(stack)) read(what, stack)
  }
  const headers = new Proxy(request.headers, {
    get(target, property) {
      const value = Reflect.get(target, property, target)
      if (typeof value !== "function") return value
      return (...args: unknown[]) => {
        const what = headerRead(property, args)
        if (what) report(what, new Error().stack)
        return value.apply(target, args)
      }
    },
  })
  const clone = request.clone
  unwatched.set(request, request.headers)
  Object.defineProperty(request, "headers", { value: headers, configurable: true })
  Object.defineProperty(request, "clone", {
    value: () => {
      report("the request", new Error().stack)
      return clone.call(request)
    },
    configurable: true,
  })
  return () => {
    unwatched.delete(request)
    delete (request as { headers?: Headers }).headers
    delete (request as { clone?: Request["clone"] }).clone
  }
}

const fromApp = (file: string) => (file.includes("/app/") ? file.slice(file.lastIndexOf("/app/") + 1) : file)

/** The values of the message of a read of the request while the reads of an `ensureStatic` page run; `files` are the page and its layouts, `what` is `the cookie "x"`. */
export function staticReadValues(
  files: readonly string[],
  what: string,
  stack: string | undefined,
): { file: string; what: string; at: string } {
  const frame = userFrame(stack)
  const named =
    (frame && files.find((file) => frame.file.endsWith(pathOf(file)))) ??
    files.at(-1) ??
    (frame ? fromApp(frame.file) : "a read")
  const at = frame ? ` (at ${frame.name ? `${frame.name} ` : ""}${fromApp(frame.file)}:${frame.line})` : ""
  return { file: named, what, at }
}

/** Called by every read of the cookie, a header, the session and the client address; does nothing unless the handler guards this event's reads. */
export function assertStaticRead(event: HamurEvent, what: string): void {
  eventInternals(event).staticGuard?.(what, new Error().stack)
}

export interface ForkReads {
  pattern: string
  varies: readonly string[]
  cookies: readonly string[]
  trustProxy: boolean
}

const GEO_HEADERS = ["cf-ipcountry", "x-nf-geo", "x-vercel-ip-country"]
const warnedForks = new Set<string>()

/** Whether a read of `what` on a cache fork gets nothing because the fork drops it. */
function dropped(what: string, { varies, cookies, trustProxy }: ForkReads): boolean {
  const header = /^the header ("(?:[^"\\]|\\.)*")$/.exec(what)
  if (header) {
    const name = (JSON.parse(header[1]!) as string).toLowerCase()
    if (name === "cookie") return !cookies.length && !varies.includes(name)
    return !varies.includes(name) && !(trustProxy && (name === "x-forwarded-host" || name === "x-forwarded-proto"))
  }
  const cookie = /^the cookie ("(?:[^"\\]|\\.)*")$/.exec(what)
  if (cookie) return !varies.includes("cookie") && !cookies.includes(JSON.parse(cookie[1]!) as string)
  if (what === "the session") return !varies.includes("cookie")
  if (what === "the user agent") return !varies.includes("user-agent")
  if (what === "the request geolocation") return !GEO_HEADERS.some((name) => varies.includes(name))
  return what === "the client address"
}

/**
 * In dev, a read of the request on a cache fork that the fork drops (a cookie, a header, the session, the client address, the
 * user agent, the geolocation) warns once per route rule and read. Hamur's own reads, which the fork's key and render make, do not.
 */
export function watchForkReads(fork: HamurEvent, reads: ForkReads): void {
  const read = (named: string, stack: string | undefined) => {
    const what = named.startsWith("the header ") ? named.toLowerCase() : named
    if (!dropped(what, reads) || calledFromInternals(stack)) return
    const key = `${reads.pattern}\0${what}`
    if (warnedForks.has(key)) return
    warnedForks.add(key)
    const rule = `routeRules[${JSON.stringify(reads.pattern)}].cache.varies`
    fork.log.child({ name: "hamur" }).warn(diagnostic(HAMUR_W2088, { pattern: reads.pattern, what, rule }))
  }
  eventInternals(fork).staticGuard = (what, stack) => {
    const lines = (stack ?? "").split("\n")
    lines.splice(2, 1)
    read(what, lines.join("\n"))
  }
  watchRequest(fork.request, read)
}
