import type { BunPlugin } from "bun"
import { readFileSync } from "node:fs"
import { dirname, join, sep } from "node:path"
import { shownPath } from "../config/errors.ts"
import { diagnostic, DiagnosticError } from "../shared/diagnostics/index.ts"
import { memberKey } from "../scan/default-call.ts"
import { middlewareFileCheck } from "./functions.ts"
import { realPath } from "./paths.ts"
import { removeServerHead } from "./server-head.ts"
import {
  applyEdits,
  closing,
  dropUnusedImports,
  findCalls,
  identifiers,
  mask,
  members,
  parseImports,
  type CallSite,
  type Edit,
  type ImportBinding,
} from "./source-scan.ts"
import type { BuildTarget } from "./vfs.ts"
import { withChain, type ChainStep } from "./transform-chain.ts"

type Helper = "serverOnly" | "clientOnly" | "isomorphic" | "defineMiddleware"

const HELPERS: readonly Helper[] = ["serverOnly", "clientOnly", "isomorphic", "defineMiddleware"]
const QUICK = /\b(?:serverOnly|clientOnly|isomorphic|defineMiddleware)\b/
const APP_ENTRY = "hamur/app"
const SERVER_ENTRY = "hamur/server"

const THROWS = {
  serverOnly: `HAMUR_E3055 ${diagnostic("HAMUR_E3055", { name: "serverOnly()", side: "in the browser" })}`,
  clientOnly: `HAMUR_E3055 ${diagnostic("HAMUR_E3055", { name: "clientOnly()", side: "on the server" })}`,
}

function throwing(name: "serverOnly" | "clientOnly"): string {
  return `(() => { throw new Error(${JSON.stringify(THROWS[name])}); })`
}

/** The expression that the `side` member of `isomorphic({ server, client })` stands for, or `undefined` for a shape this rewrite does not read. */
function sideValue(source: string, masked: string, call: CallSite, side: "server" | "client"): string | undefined {
  const inside = masked.slice(call.open + 1, call.close)
  const brace = inside.search(/\S/)
  if (brace === -1 || inside[brace] !== "{") return undefined
  const open = call.open + 1 + brace
  const close = closing(masked, open)
  if (close === -1 || masked.slice(close + 1, call.close).trim() !== "") return undefined
  const parts = members(masked, open, close)
  const at = parts.map((part) => memberKey(source, masked, part)?.name).lastIndexOf(side)
  if (at === -1) return undefined
  const later = parts.slice(at + 1).map((part) => masked.slice(part.start, part.end))
  if (later.some((code) => MAY_SET_AGAIN.test(code))) return undefined
  // `members` also splits at the comma of `new Map<K, V>()`, and what follows such a cut is no member.
  const next = later.find((code) => !SHORTHAND.test(code))
  if (next !== undefined && !MEMBER.test(next)) return undefined
  const part = parts[at]!
  const text = source.slice(part.start, part.end)
  const code = masked.slice(part.start, part.end)
  const head = new RegExp(`^(\\s*)(async\\s+)?${side}(?![\\w$])\\s*`).exec(code)
  if (!head) return undefined
  const rest = code.slice(head[0].length)
  if (rest.startsWith(":")) return text.slice(head[0].length + 1).trim()
  if (rest.trim() === "") return head[2] ? undefined : side
  if (rest.startsWith("(")) return `${head[2] ?? ""}function ${text.slice(head[0].length)}`.trim()
  return undefined
}

const MAY_SET_AGAIN = /^\s*(?:\.\.\.|\[|\*|(?:get|set|async)\s*[*[]|(?:get|set)\s+[\w$"'])/
const SHORTHAND = /^\s*[\w$]+\s*$/
const MEMBER = /^\s*(?:async\s+)?(?:[\w$]+|(["'])\s*\1)\s*(?:<[^()<>]*>\s*)?(?:[:(]|$)/

const SIDE_MEMBER = /^\s*(?:async\s+)?(?:\*\s*)?(?:(server|client)|(["'])(server|client)\2)\s*(?=[:(])/

/** The 1-based line of `offset` in `source`. */
export function lineOf(source: string, offset: number): number {
  return source.slice(0, offset).split("\n").length
}

/**
 * In the client build `defineMiddleware` takes a request step, which is all server code, or one inline
 * object literal whose members are `server` and `client`, written out; returns what to drop, with the trailing comma if
 * any, or the reason it cannot be split.
 */
function serverMembers(masked: string, call: CallSite): Array<{ start: number; end: number; step?: true }> | string {
  const inside = masked.slice(call.open + 1, call.close)
  const brace = inside.search(/\S/)
  if (/^\s*(?:async\s+)?(?:function\b|\(|[\w$]+\s*=>)/.test(inside))
    return [{ start: call.open + 1 + brace, end: call.open + 1 + inside.trimEnd().length, step: true }]
  const refused =
    "its argument must be one inline object literal with server and client written as members, without a spread"
  if (brace === -1 || inside[brace] !== "{") return refused
  const open = call.open + 1 + brace
  const close = closing(masked, open)
  if (close === -1 || !/^\s*,?\s*$/.test(masked.slice(close + 1, call.close))) return refused
  const found: Array<{ start: number; end: number }> = []
  for (const part of members(masked, open, close)) {
    const side = SIDE_MEMBER.exec(masked.slice(part.start, part.end))
    if (!side) return refused
    if ((side[1] ?? side[3]) === "server")
      found.push({ start: part.start, end: masked[part.end] === "," ? part.end + 1 : part.end })
  }
  return found
}

interface Bindings {
  /** Local names bound to one helper of `hamur/app`. */
  names: Map<string, Helper>
  /** Local names bound to the whole module (`import * as app`). */
  namespaces: Set<string>
}

function bindings(source: string, masked: string): Bindings {
  const found: Bindings = { names: new Map(), namespaces: new Set() }
  for (const statement of parseImports(source, masked)) {
    if (statement.specifier !== APP_ENTRY) continue
    for (const binding of statement.bindings) {
      if (binding.kind === "namespace") found.namespaces.add(binding.local)
      else if (
        binding.kind === "named" &&
        !binding.typeOnly &&
        (HELPERS as readonly string[]).includes(binding.imported)
      )
        found.names.set(binding.local, binding.imported as Helper)
    }
  }
  return found
}

const REEXPORT = /(?<![\w$.])export\s*(\*(?:\s*as\s+[\w$]+)?|\{[^{}]*\})\s*from\s*(["'])/g
const EXPORT_LIST = /(?<![\w$.])export\s*\{([^{}]*)\}(?!\s*from)/g

/** The helpers of `hamur/app` that the module exports again, which hides their calls from the rewrite. */
function reexported(source: string, masked: string, found: Bindings): Helper[] {
  const hidden = new Set<Helper>()
  const listed = (list: string) =>
    list.split(",").map((item) =>
      item
        .trim()
        .split(/\s+as\s+/)[0]!
        .trim(),
    )
  for (const match of masked.matchAll(REEXPORT)) {
    const quote = match.index + match[0].length - 1
    const end = masked.indexOf(masked[quote]!, quote + 1)
    if (end === -1 || source.slice(quote + 1, end) !== APP_ENTRY) continue
    if (match[1]!.startsWith("*")) HELPERS.forEach((helper) => hidden.add(helper))
    else
      for (const name of listed(match[1]!.slice(1, -1)))
        if ((HELPERS as readonly string[]).includes(name)) hidden.add(name as Helper)
  }
  for (const match of masked.matchAll(EXPORT_LIST)) {
    for (const name of listed(match[1]!)) {
      const helper = found.names.get(name)
      if (helper) hidden.add(helper)
      else if (found.namespaces.has(name)) HELPERS.forEach((entry) => hidden.add(entry))
    }
  }
  return [...hidden]
}

const escapeSource = (name: string) => name.replace(/\$/g, "\\$")

/** In the client build `defineMiddleware` is only ever called, so every use of it passes through the split. */
function assertMiddlewareCalled(
  source: string,
  masked: string,
  found: Bindings,
  calls: CallSite[],
  file: () => string,
): void {
  const names = [...found.names]
    .filter(([, helper]) => helper === "defineMiddleware")
    .map(([name]) => escapeSource(name))
  for (const space of found.namespaces) names.push(`${escapeSource(space)}\\s*\\.\\s*defineMiddleware`)
  if (!names.length) return
  const imports = parseImports(source, masked)
  const starts = new Set(calls.map((call) => call.start))
  for (const match of masked.matchAll(new RegExp(`(?<![\\w$.])(?:${names.join("|")})(?![\\w$])`, "g"))) {
    if (
      starts.has(match.index) ||
      imports.some((statement) => match.index >= statement.start && match.index < statement.end)
    )
      continue
    throw new DiagnosticError("HAMUR_E1417", diagnostic("HAMUR_E1417", {}), {
      at: `${file()}:${lineOf(source, match.index)}`,
    })
  }
}

/**
 * `defineMiddleware` of `hamur/server` in a middleware file the client build reads comes from `hamur/app` there, so
 * a file whose `server` part uses `hamur/server` names (`rateLimit`) passes the guard once the part and its imports are gone.
 * A file that holds more than imports and `defineMiddleware` is left as it is: the guard refuses it.
 */
function middlewareFromApp(source: string, jsx: boolean): string | undefined {
  if (!source.includes(SERVER_ENTRY) || !/(?<![\w$])defineMiddleware(?![\w$])/.test(source)) return undefined
  const masked = mask(source, { jsx })
  const edits: Edit[] = []
  for (const statement of parseImports(source, masked)) {
    if (statement.specifier !== SERVER_ENTRY || statement.typeOnly || !statement.clause) continue
    const moved = statement.bindings.filter(
      (binding) => binding.kind === "named" && !binding.typeOnly && binding.imported === "defineMiddleware",
    )
    if (!moved.length) continue
    const kept = statement.bindings.filter((binding) => !moved.includes(binding))
    if (kept.some((binding) => binding.kind !== "named")) continue
    const from = (list: ImportBinding[], specifier: string) =>
      `import { ${list.map(({ text }) => text).join(", ")} } from ${JSON.stringify(specifier)};`
    edits.push({
      start: statement.start,
      end: statement.end,
      text: [from(moved, APP_ENTRY), ...(kept.length ? [from(kept, SERVER_ENTRY)] : [])].join(" "),
    })
  }
  return edits.length && middlewareFileCheck(source, jsx) === true ? applyEdits(source, edits) : undefined
}

/**
 * Call-site rewrites of the import guards: on the wrong side, `serverOnly(fn)` and `clientOnly(fn)` become a function
 * that throws and `isomorphic({ server, client })` becomes the value of the build's own side; then every import nothing
 * references any more is removed. Returns `undefined` when nothing changes. A module that exports a helper of `hamur/app`
 * again is an error: the calls in the modules that import it are out of the rewrite's sight.
 */
export function rewriteCallSites(
  original: string,
  target: BuildTarget,
  jsx: boolean,
  file: string | (() => string) = "a module",
): string | undefined {
  const source = target === "client" ? (middlewareFromApp(original, jsx) ?? original) : original
  return (
    rewriteHelpers(source, target, jsx, typeof file === "string" ? () => file : file) ??
    (source === original ? undefined : source)
  )
}

function rewriteHelpers(source: string, target: BuildTarget, jsx: boolean, file: () => string): string | undefined {
  if (!source.includes(APP_ENTRY)) return undefined
  const masked = mask(source, { jsx })
  const found = bindings(source, masked)
  const hidden = reexported(source, masked, found)
  if (hidden.length) {
    throw new DiagnosticError(
      "HAMUR_E1418",
      diagnostic("HAMUR_E1418", {
        file: file(),
        names: hidden.join(", "),
        pronoun: hidden.length > 1 ? "them" : "it",
        verb: hidden.length > 1 ? "they are" : "it is",
      }),
    )
  }
  if (!QUICK.test(source)) return undefined
  const callees = [...found.names.keys()].map(escapeSource)
  for (const space of found.namespaces) callees.push(`${escapeSource(space)}\\s*\\.\\s*(?:${HELPERS.join("|")})`)
  if (!callees.length) return undefined
  const wrongSide = target === "client" ? "serverOnly" : "clientOnly"
  const edits: Edit[] = []
  const dropped = new Set<string>()
  const callsIn = (from: number, to: number): CallSite[] =>
    findCalls(masked.slice(from, to), callees).flatMap((call) => {
      const [start, open, close] = [call.start + from, call.open + from, call.close + from]
      return [{ ...call, start, open, close }, ...callsIn(open + 1, close)]
    })
  const calls = callsIn(0, masked.length)
  if (target === "client") assertMiddlewareCalled(source, masked, found, calls, file)
  for (const call of calls) {
    if (call.start < (edits.at(-1)?.end ?? 0)) continue
    const callee = source
      .slice(call.start, call.open)
      .replace(/<[\s\S]*$/, "")
      .replace(/\s+/g, "")
    const helper = found.names.get(callee) ?? (callee.split(".").pop() as Helper)
    let text: string | undefined
    if (helper === "defineMiddleware") {
      const parts = target === "client" ? serverMembers(masked, call) : []
      if (typeof parts === "string")
        throw new DiagnosticError("HAMUR_E1419", diagnostic("HAMUR_E1419", { part: parts }), {
          at: `${file()}:${lineOf(source, call.start)}`,
        })
      if (!parts.length) continue
      let kept = ""
      let from = call.start
      for (const part of parts) {
        kept += source.slice(from, part.start) + (part.step ? "{}" : "")
        from = part.end
        for (const name of identifiers(source.slice(part.start, part.end))) dropped.add(name)
      }
      text = kept + source.slice(from, call.close + 1)
    } else if (helper === wrongSide) text = throwing(helper)
    else if (helper === "isomorphic") {
      const value = sideValue(source, masked, call, target)
      text = value === undefined ? undefined : `(${value})`
    }
    if (text === undefined) continue
    edits.push({ start: call.start, end: call.close + 1, text })
    if (helper !== "defineMiddleware")
      for (const name of identifiers(source.slice(call.start, call.close + 1))) dropped.add(name)
  }
  if (!edits.length) return undefined
  const rewritten = dropUnusedImports(applyEdits(source, edits), dropped, jsx)
  // The part an edit kept can hold calls of its own.
  return rewriteHelpers(rewritten, target, jsx, file) ?? rewritten
}

/**
 * A package module that the client build loads and that calls `defineMiddleware` of `hamur/app` keeps
 * the same rule as an app's middleware file, and loses its `server` members the same way.
 */
export function rewritePackageMiddleware(source: string, file: string, jsx: boolean): string | undefined {
  if (!source.includes("defineMiddleware") || !source.includes(APP_ENTRY)) return undefined
  const found = bindings(source, mask(source, { jsx }))
  if (![...found.names.values()].includes("defineMiddleware") && !found.namespaces.size) return undefined
  const check = middlewareFileCheck(source, jsx)
  if (check === false) return undefined
  if (typeof check === "number") {
    throw new DiagnosticError("HAMUR_E1420", diagnostic("HAMUR_E1420", {}), { at: `${file}:${lineOf(source, check)}` })
  }
  return rewriteCallSites(source, "client", jsx, file)
}

const SCRIPT = /\.[cm]?[jt]sx?$/
const MDX = /\.mdx$/

export interface CallSiteScope {
  target: BuildTarget
  /** Root directories of the app and its layers; only files below them are rewritten. */
  rootDirs: string[]
  /** Client only: the adapter whose `useServerHead` and `useServerSeoMeta` calls are removed. */
  serverHead?: string
}

function scopeDirs(scope: CallSiteScope): string[] {
  return [...new Set(scope.rootDirs.flatMap((dir) => [dir, realPath(dir)]))].map((dir) => `${dir}${sep}`)
}

/**
 * The `name` of the nearest `package.json` above `path` that has one, each directory read once; `undefined` when there is
 * none below the filesystem root or a directory of `stops`.
 */
export function packageNames(stops: readonly string[] = []): (path: string) => string | undefined {
  const names = new Map<string, string | undefined>()
  const nameIn = (dir: string): string | undefined => {
    if (names.has(dir)) return names.get(dir)
    let name: string | undefined
    try {
      const value = (JSON.parse(readFileSync(join(dir, "package.json"), "utf8")) as { name?: unknown }).name
      if (typeof value === "string") name = value
    } catch {}
    names.set(dir, name)
    return name
  }
  return (path) => {
    for (let dir = dirname(path); ; dir = dirname(dir)) {
      if (stops.some((root) => `${dir}${sep}` === root)) return undefined
      const name = nameIn(dir)
      if (name !== undefined) return name
      if (dirname(dir) === dir) return undefined
    }
  }
}

/** A file of the app or a layer, an installed layer under `node_modules` included, but not a package below one of them. */
const ownedBy =
  (dirs: string[]) =>
  (path: string): boolean =>
    dirs.some((dir) => path.startsWith(dir) && !path.slice(dir.length).split(sep).includes("node_modules"))

/**
 * A package module is one whose nearest `package.json` with a `name` lies outside the app and its layers. A
 * workspace-linked package arrives at its real path, outside any `node_modules`, so the path alone cannot say it.
 */
function packageOwner(dirs: string[]): (path: string) => boolean {
  const nameOf = packageNames(dirs)
  const own = ownedBy(dirs)
  return (path) => {
    if (own(path)) return false
    if (path.includes(`${sep}node_modules${sep}`)) return true
    return nameOf(path) !== undefined
  }
}

/**
 * Rewrites the call sites of an app file, from a plugin's `onLoad` result (a `.vue` or `.svelte` file after its
 * compiler) or from disk; in the client build, a package module that defines function middleware loses its `server` members.
 */
export function callSiteStep(scope: CallSiteScope): ChainStep {
  const dirs = scopeDirs(scope)
  const inScope = ownedBy(dirs)
  const owned = scope.target === "client" ? packageOwner(dirs) : undefined
  const roots = dirs.map((dir) => dir.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")
  return {
    name: "hamur:call-sites",
    files: owned ? SCRIPT : new RegExp(`^(?:${roots}).*\\.[cm]?[jt]sx?$`),
    sees(path, namespace, loaded) {
      if (namespace !== "file") return false
      // An app's `.mdx` file reaches this step as the JavaScript `hamur:mdx` compiled it.
      if (loaded || MDX.test(path)) return inScope(path)
      return SCRIPT.test(path) && (inScope(path) || !!owned?.(path))
    },
    transform(code, { path, loader }) {
      const jsx = loader !== "ts"
      if (!inScope(path)) return rewritePackageMiddleware(code, path, jsx)
      const head = scope.serverHead === undefined ? code : (removeServerHead(code, scope.serverHead, jsx) ?? code)
      return rewriteCallSites(head, scope.target, jsx, () => shownPath(scope.rootDirs[0]!, path)) ?? head
    },
  }
}

/** The call-site step alone on `plugins`, with the last plugin for the files no plugin loads. */
export function withCallSites(plugins: BunPlugin[], scope: CallSiteScope): BunPlugin[] {
  return withChain([callSiteStep(scope)], plugins, { target: scope.target, dev: false, rootDir: scope.rootDirs[0]! })
}
