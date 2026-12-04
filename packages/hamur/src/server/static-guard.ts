import { eventInternals, type HamurEvent } from "./event.ts"

const INTERNAL = /(?:^|\/)(?:packages\/hamur|node_modules\/hamur|hamur\/(?:src|dist))\/|^node:|^native$|^bun:/

interface Frame {
  name?: string
  file: string
  line: string
}

function userFrame(stack: string | undefined): Frame | undefined {
  const frames: Frame[] = []
  for (const text of (stack ?? "").split("\n").slice(1)) {
    const found = /^\s*at (?:(.+?) \()?(.+?):(\d+):\d+\)?\s*$/.exec(text)
    if (!found || INTERNAL.test(found[2]!.replace(/^file:\/\//, "")) || found[2]!.includes("/node_modules/")) continue
    frames.push({ ...(found[1] ? { name: found[1] } : {}), file: found[2]!.replace(/^file:\/\//, ""), line: found[3]! })
  }
  return frames.find((frame) => frame.file.includes("/app/")) ?? frames[0]
}

/** True when the code that called the function whose stack this is (its second frame) is Hamur's own, which reads the request for its own work. */
export function calledFromInternals(stack: string | undefined): boolean {
  const text = (stack ?? "").split("\n")[2] ?? ""
  const file = /\(?([^()\s]+):\d+:\d+\)?\s*$/.exec(text)?.[1]?.replace(/^file:\/\//, "")
  return file !== undefined && (INTERNAL.test(file) || file.includes("/node_modules/"))
}

const WATCHED = new Set(["cookie", "authorization"])

/** `headers` as the loads see it: a `get` or `has` of the cookie or the authorization header reports a read of the request. */
export function watchHeaders(headers: Headers, read: (what: string, stack: string | undefined) => void): Headers {
  return new Proxy(headers, {
    get(target, property) {
      const value = Reflect.get(target, property, target)
      if (typeof value !== "function") return value
      return (...args: unknown[]) => {
        const name = typeof args[0] === "string" ? args[0].toLowerCase() : ""
        if ((property === "get" || property === "has") && WATCHED.has(name)) {
          const stack = new Error().stack
          if (!calledFromInternals(stack)) read(`the header ${JSON.stringify(name)}`, stack)
        }
        return value.apply(target, args)
      }
    },
  })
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
