import { readFileSync } from "node:fs"
import { relative, sep } from "node:path"
import type { HamurContext } from "../build/context.ts"
import { DEFINE } from "../build/door.ts"
import { closing, findCalls, jsxOf, mask, members } from "../build/source-scan.ts"
import { buildLogger } from "../log/index.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"

/** The keys the cloudflare preset ignores, in the order its build line names them. */
const IGNORED_ON_CLOUDFLARE = ["idleTimeout", "ping", "maxBackpressure", "compress"]

/** A socket route and the top-level keys of its `websocket` object literal, each with its value as written; `keys` is unset when the value is not a literal. */
export interface SocketRoute {
  path: string
  label: string
  keys?: Map<string, string>
}

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")

/** The socket routes of the app, read from their definitions without running code. */
export function socketRoutes(hamur: HamurContext): SocketRoute[] {
  const seen = new Set<string>()
  const routes: SocketRoute[] = []
  for (const route of hamur.serverRoutes) {
    const fn = route.fn
    if (!fn?.websocket || seen.has(fn.id)) continue
    seen.add(fn.id)
    routes.push({
      path: route.path,
      label: `${relative(hamur.options.rootDir, fn.file).split(sep).join("/")}#${fn.export}`,
      keys: readSocketKeys(fn.file, fn.export),
    })
  }
  return routes
}

/** `socketKeys` of the definition `name` in `file`; unset when the file cannot be read. */
export function readSocketKeys(file: string, name: string): Map<string, string> | undefined {
  let source: string
  try {
    source = readFileSync(file, "utf8")
  } catch {
    return undefined
  }
  return socketKeys(source, name, jsxOf(file))
}

/**
 * How a client speaks to a socket route, from its literal keys: `"json"` when `schema` is written with a value other
 * than `undefined`, `"raw"` when it is not, `undefined` when the `websocket` value or one of its members cannot be read.
 */
export function socketFraming(keys: Map<string, string> | undefined): "json" | "raw" | undefined {
  if (!keys) return undefined
  const schema = keys.get("schema")
  return schema !== undefined && schema !== "undefined" ? "json" : "raw"
}

/** One line per socket route whose `websocket` the build cannot read, where the client falls back to raw frames. */
export function logUnreadSockets(routes: SocketRoute[]): void {
  for (const { path, label, keys } of routes) {
    if (socketFraming(keys) === undefined)
      buildLogger("hamur").warn(
        diagnostic(
          "HAMUR_W2051",
          `websocket of ${path} (${label}) is not an object literal the build can read; connectWebSocket treats it as raw frames: write schema in the literal`,
        ),
      )
  }
}

/** The keys of the `websocket` object literal of the definition `name` in `source`, each with its value's source text. */
export function socketKeys(source: string, name: string, jsx: boolean): Map<string, string> | undefined {
  const masked = mask(source, { jsx })
  const declared = new RegExp(
    name === "default"
      ? `(?<![\\w$.])export\\s+default\\s+(?=${DEFINE}(?![\\w$]))`
      : `(?<![\\w$.])(?:export\\s+)?const\\s+${escape(name)}\\s*(?::[^=]+)?=\\s*(?=${DEFINE}(?![\\w$]))`,
  ).exec(masked)
  if (!declared) return undefined
  const call = findCalls(masked, [DEFINE]).find((found) => found.start === declared.index + declared[0].length)
  const open = call && literalAt(masked, call.open + 1)
  if (open === undefined) return undefined
  for (const part of members(masked, open, closing(masked, open))) {
    const key = /^\s*(?:websocket|(["'])websocket\1)\s*:\s*/.exec(source.slice(part.start, part.end))
    if (!key) continue
    const inner = literalAt(masked, part.start + key[0].length)
    if (
      inner === undefined ||
      closing(masked, inner) !== part.start + masked.slice(part.start, part.end).trimEnd().length - 1
    )
      return undefined
    const keys = new Map<string, string>()
    for (const member of members(masked, inner, closing(masked, inner))) {
      const text = source.slice(member.start, member.end)
      const found = /^\s*(?:async\s+)?(?:(["'])([\w$]+)\1|([A-Za-z_$][\w$]*))\s*(?=[:(,]|$)/.exec(text)
      if (!found) return undefined
      const at = text.indexOf(":", found[0].length)
      keys.set(
        found[2] ?? found[3]!,
        /^\s*:/.test(text.slice(found[0].length)) && at >= 0 ? text.slice(at + 1).trim() : "",
      )
    }
    return keys
  }
  return undefined
}

function literalAt(masked: string, from: number): number | undefined {
  const at = masked.slice(from).search(/\S/)
  return at >= 0 && masked[from + at] === "{" ? from + at : undefined
}

/** On cloudflare, one line per socket route whose literal sets an option workerd decides. */
export function logIgnoredSocketOptions(routes: SocketRoute[]): void {
  for (const { path, label, keys } of routes) {
    const set = IGNORED_ON_CLOUDFLARE.filter((key) => keys?.has(key))
    if (set.length)
      buildLogger("hamur").warn(
        diagnostic(
          "HAMUR_W2052",
          `websocket ${set.join(", ")} of ${path} (${label}) ${set.length === 1 ? "is" : "are"} ignored on the cloudflare preset: workerd decides ${set.length === 1 ? "it" : "them"}`,
        ),
      )
  }
}
