import { eventInternals, type HamurEvent } from "./event.ts"

const INTERNAL =
  /(?:^|\/)(?:node_modules\/(?:hamur|@hamur\/[^/]+)|packages\/hamur\/(?:src|dist))\/|^node:|^native$|^bun:/

interface Frame {
  name?: string
  file: string
  line: string
}

const pathOf = (file: string) => file.replace(/^file:\/\//, "").replaceAll("\\", "/")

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
export function requestHeaders(request: Request): Headers {
  return unwatched.get(request) ?? request.headers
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

/** The message of a read of the request while an `ensureStatic` page loads; `files` are the load files of its chain, `what` is `the cookie "x"`. */
export function staticReadMessage(files: readonly string[], what: string, stack: string | undefined): string {
  const frame = userFrame(stack)
  const named =
    (frame && files.find((file) => frame.file.endsWith(file))) ??
    files.at(-1) ??
    (frame ? fromApp(frame.file) : "a page load")
  const at = frame ? ` (at ${frame.name ? `${frame.name} ` : ""}${fromApp(frame.file)}:${frame.line})` : ""
  return `${named} reads ${what}; a static page cannot read the request${at}`
}

/** Called by every read of the cookie, a header, the session and the client address; does nothing unless the handler guards this event's loads. */
export function assertStaticRead(event: HamurEvent, what: string): void {
  eventInternals(event).staticGuard?.(what, new Error().stack)
}
