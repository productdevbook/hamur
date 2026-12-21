import { rename, rm, stat, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { diffLines } from "../dev/inspect.ts"
import { isFrameworkPackage } from "../shared/packages.ts"
import { CliError } from "./types.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"

export const SECTIONS = ["dependencies", "devDependencies", "optionalDependencies", "peerDependencies"]
const VERSION = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/
const PARTIAL = /^(?:\^|~|>=|=)?\s*v?(\d+)(?:\.(\d+|[xX*]))?(?:\.(\d+|[xX*]))?(-[0-9A-Za-z.-]+)?$/
const WRITTEN = /(\d+)(?:\.(\d+|[xX*]))?(?:\.(\d+|[xX*]))?(-[0-9A-Za-z.-]+)?/
const LITERAL = /true|false|null|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/y
const CONTEXT = 3

export const isVersion = (text: unknown): text is string => typeof text === "string" && VERSION.test(text)
export const majorOf = (version: string): number => Number(version.split(".")[0])

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

/** A range of one of `SECTIONS` and the offsets of its JSON string in the file. */
export interface DependencySpan {
  section: string
  name: string
  range: string
  start: number
  end: number
}

/** The string values of the `SECTIONS` objects in a `package.json` text, so a rewrite keeps every other byte as written. */
export function dependencySpans(text: string): DependencySpan[] {
  const spans: DependencySpan[] = []
  let at = 0
  const fail = (): never => {
    throw new SyntaxError(`Unexpected text at offset ${at}`)
  }
  const space = () => {
    while (at < text.length && " \t\n\r".includes(text[at]!)) at++
  }
  const string = (): string => {
    if (text[at] !== '"') fail()
    const start = at++
    while (at < text.length && text[at] !== '"') at += text[at] === "\\" ? 2 : 1
    if (at >= text.length) fail()
    at++
    return JSON.parse(text.slice(start, at)) as string
  }
  const value = (path: string[]): void => {
    space()
    const open = text[at]
    if (open === "{" || open === "[") {
      const close = open === "{" ? "}" : "]"
      at++
      space()
      if (text[at] === close) {
        at++
        return
      }
      for (;;) {
        space()
        if (open === "[") value([...path, ""])
        else {
          const key = string()
          space()
          if (text[at++] !== ":") fail()
          space()
          if (path.length === 1 && SECTIONS.includes(path[0]!) && text[at] === '"') {
            const start = at
            const range = string()
            spans.push({ section: path[0]!, name: key, range, start, end: at })
          } else value([...path, key])
        }
        space()
        if (text[at] === ",") {
          at++
          continue
        }
        if (text[at++] === close) return
        fail()
      }
    }
    if (open === '"') {
      string()
      return
    }
    LITERAL.lastIndex = at
    const literal = LITERAL.exec(text)
    if (!literal) fail()
    at += literal![0].length
  }
  value([])
  return spans
}

/** `text` with each span's JSON string replaced by `range`. */
export function rewriteRanges(text: string, edits: Array<{ span: DependencySpan; range: string }>): string {
  let next = text
  for (const { span, range } of [...edits].sort((a, b) => b.span.start - a.span.start))
    next = next.slice(0, span.start) + JSON.stringify(range) + next.slice(span.end)
  return next
}

const padded = (match: RegExpExecArray): string => {
  const part = (value: string | undefined) => (value === undefined || /[xX*]/.test(value) ? "0" : value)
  return match[1] + "." + part(match[2]) + "." + part(match[3]) + (match[4] ?? "")
}

/** The lowest version a range admits (`^18.3.1` is `18.3.1`, `~5.1` is `5.1.0`, `>=2 <3` is `2.0.0`); `undefined` for what is not a version range (`workspace:*`, `latest`, a URL). */
export function lowestVersion(range: string): string | undefined {
  const versions: string[] = []
  for (const alternative of range.split("||")) {
    const [first = "", ...rest] = alternative.trim().split(/\s+/)
    if (rest.some((comparator) => !comparator.startsWith("<"))) return undefined
    const match = PARTIAL.exec(first)
    if (!match) return undefined
    const version = padded(match)
    if (!isVersion(version)) return undefined
    versions.push(version)
  }
  return versions.sort((a, b) => Bun.semver.order(a, b))[0]
}

/** The first version written in a range, padded with `.0` (`^19.3.0` is `19.3.0`, `>=19` is `19.0.0`). */
export function firstVersion(range: string): string | undefined {
  const match = WRITTEN.exec(range)
  if (!match) return undefined
  const version = padded(match)
  return isVersion(version) ? version : undefined
}

/**
 * The range a library range becomes for an adapter peer range: `undefined` when its lowest version satisfies the peer, `^<first>`
 * when that version is below the peer's first version and the first version satisfies it, else `"check"` (never a downgrade).
 */
export function peerRaise(range: string, peer: string): string | "check" | undefined {
  const lowest = lowestVersion(range)
  if (lowest && Bun.semver.satisfies(lowest, peer)) return undefined
  const first = peer.includes("||") ? undefined : firstVersion(peer)
  if (!lowest || !first || Bun.semver.order(lowest, first) >= 0 || !Bun.semver.satisfies(first, peer)) return "check"
  return "^" + first
}

const OVERRIDES: Array<[string, (manifest: Record<string, unknown>) => unknown]> = [
  ["overrides", (manifest) => manifest.overrides],
  ["resolutions", (manifest) => manifest.resolutions],
  ["pnpm.overrides", (manifest) => (isObject(manifest.pnpm) ? manifest.pnpm.overrides : undefined)],
]

const namesHamur = (key: string): boolean =>
  key.split(">").some((part) => {
    const name = part.trim().replace(/(?<=.)@[^/]*$/, "")
    const found = /(?:^|\/)(hamur|@hamur\/[^/]+)$/.exec(name)
    return found !== null && isFrameworkPackage(found[1]!)
  })

/** One line per `overrides`, `resolutions` or `pnpm.overrides` key, at any depth, that names `hamur` or a framework `@hamur/*` package. */
export function overrideNotes(manifest: unknown): string[] {
  if (!isObject(manifest)) return []
  const notes: string[] = []
  const walk = (field: string, value: unknown): void => {
    if (!isObject(value)) return
    for (const [key, inner] of Object.entries(value)) {
      if (namesHamur(key)) notes.push(field + " " + JSON.stringify(key) + " is left as it is; check it")
      walk(field, inner)
    }
  }
  for (const [field, read] of OVERRIDES) walk(field, read(manifest))
  return notes
}

/** Writes `next` over `file` through a temporary file in its folder, keeping its mode; `false`, and nothing written, when `file` no longer holds `source`. */
export async function writeAtomically(file: string, source: string, next: string): Promise<boolean> {
  const current = await Bun.file(file)
    .text()
    .catch(() => undefined)
  if (current !== source) return false
  const { mode } = await stat(file)
  const temporary = file + "." + process.pid + "." + crypto.randomUUID() + ".tmp"
  try {
    await writeFile(temporary, next, { flag: "wx", mode: mode & 0o777 })
    await rename(temporary, file)
  } finally {
    await rm(temporary, { force: true })
  }
  return true
}

/** The command that runs `hamur agents` with the `hamur` the install wrote to `node_modules/.bin`, under each name a Windows install gives it. */
export async function installedAgents(
  rootDir: string,
  platform: NodeJS.Platform = process.platform,
  shell = process.env.ComSpec ?? "cmd.exe",
): Promise<string[] | undefined> {
  for (const name of platform === "win32" ? ["hamur.exe", "hamur.cmd", "hamur"] : ["hamur"]) {
    const file = join(rootDir, "node_modules", ".bin", name)
    if (!(await stat(file).catch(() => undefined))) continue
    // cmd.exe does not read the quoting of a spawned argv, so no path of the app is put on its command line: the cwd is the root.
    if (name.endsWith(".cmd")) return [shell, "/d", "/c", join("node_modules", ".bin", name), "agents"]
    return [file, "agents", rootDir]
  }
}

/** A unified diff of two texts with three lines of context, without a line for the final newline. */
export function unifiedDiff(name: string, before: string, after: string): string[] {
  const trim = (text: string) => (text.endsWith("\n") ? text.slice(0, -1) : text)
  const lines = diffLines(trim(before), trim(after))
  const changed = lines.flatMap((line, index) => (line.kind === "same" ? [] : [index]))
  if (!changed.length) return []
  const oldBefore: number[] = []
  const newBefore: number[] = []
  let oldCount = 0
  let newCount = 0
  for (const line of lines) {
    oldBefore.push(oldCount)
    newBefore.push(newCount)
    if (line.kind !== "add") oldCount++
    if (line.kind !== "del") newCount++
  }
  const output = ["--- " + name, "+++ " + name]
  for (let first = 0; first < changed.length;) {
    let last = first
    while (last + 1 < changed.length && changed[last + 1]! - changed[last]! - 1 <= 2 * CONTEXT) last++
    const start = Math.max(0, changed[first]! - CONTEXT)
    const end = Math.min(lines.length - 1, changed[last]! + CONTEXT)
    const hunk = lines.slice(start, end + 1)
    const oldLines = hunk.filter((line) => line.kind !== "add").length
    const newLines = hunk.filter((line) => line.kind !== "del").length
    const oldStart = oldBefore[start]! + (oldLines ? 1 : 0)
    const newStart = newBefore[start]! + (newLines ? 1 : 0)
    output.push("@@ -" + oldStart + "," + oldLines + " +" + newStart + "," + newLines + " @@")
    for (const line of hunk) output.push((line.kind === "same" ? " " : line.kind === "del" ? "-" : "+") + line.text)
    first = last + 1
  }
  return output
}

/** The registry to request (`url`) and the same URL without `user:password@` for messages (`shown`). */
export interface Registry {
  url: string
  shown: string
}

/** `npm_config_registry`, else the npm registry, without a trailing slash. */
export function registryURL(env: Record<string, string | undefined> = process.env): Registry {
  const raw = env.npm_config_registry || "https://registry.npmjs.org"
  let url: URL | undefined
  try {
    url = new URL(raw)
  } catch {
    url = undefined
  }
  if (url) {
    url.username = ""
    url.password = ""
  }
  if (!url || (url.protocol !== "http:" && url.protocol !== "https:"))
    throw new CliError("HAMUR_E0112", diagnostic("HAMUR_E0112", { url: JSON.stringify(url ? url.href : raw) }))
  return { url: raw.replace(/\/+$/, ""), shown: url.href.replace(/\/+$/, "") }
}

/** `GET <registry>/<path>` as JSON; `undefined` for a body that is not JSON. A 404 throws `missing` when it is given. */
export async function registryJson(
  registry: Registry,
  path: string,
  options: { accept?: string; missing?: CliError } = {},
): Promise<unknown> {
  let response: Response
  try {
    response = await fetch(registry.url + "/" + path, {
      headers: options.accept ? { accept: options.accept } : {},
      signal: AbortSignal.timeout(30_000),
    })
  } catch (error) {
    throw new CliError(
      "HAMUR_E0113",
      diagnostic("HAMUR_E0113", {
        registry: registry.shown,
        reason: (error instanceof Error ? error.message : String(error)).replaceAll(registry.url, registry.shown),
      }),
    )
  }
  if (!response.ok) {
    await response.body?.cancel()
    if (response.status === 404 && options.missing) throw options.missing
    throw new CliError(
      "HAMUR_E0113",
      diagnostic("HAMUR_E0113", {
        registry: registry.shown,
        reason: `${response.status} ${response.statusText}`,
      }).trimEnd(),
    )
  }
  try {
    return (await response.json()) as unknown
  } catch {
    return undefined
  }
}

/** The fields of a registry package document that `hamur upgrade` reads. */
export interface Packument {
  versions: Record<string, unknown>
  "dist-tags": Record<string, unknown>
}

export function isPackument(doc: unknown, name: string): doc is Packument {
  return isObject(doc) && doc.name === name && isObject(doc.versions) && isObject(doc["dist-tags"])
}

/** The `peerDependencies` of a registry version document, or `undefined` when it is not one of `name`. */
export function peerRanges(doc: unknown, name: string): Record<string, string> | undefined {
  if (!isObject(doc) || doc.name !== name) return undefined
  const peers = doc.peerDependencies ?? {}
  if (!isObject(peers) || Object.values(peers).some((range) => typeof range !== "string")) return undefined
  return peers as Record<string, string>
}

/** The version `--to` names: an exact version of the document, or the `latest` or `next` dist-tag; none is `latest`. */
export function pickTarget(doc: Packument, to: string | undefined, registry: string): string {
  const wanted = to ?? "latest"
  const known = (version: string) => Object.hasOwn(doc.versions, version)
  if (wanted === "latest" || wanted === "next") {
    const version = doc["dist-tags"][wanted]
    if (version === undefined) throw new CliError("HAMUR_E0115", diagnostic("HAMUR_E0115", { wanted }))
    if (!isVersion(version))
      throw new CliError(
        "HAMUR_E0116",
        diagnostic("HAMUR_E0116", { registry, wanted, version: JSON.stringify(version) }),
      )
    if (!known(version)) throw new CliError("HAMUR_E0117", diagnostic("HAMUR_E0117", { version }))
    return version
  }
  if (/^\d/.test(wanted)) {
    if (!isVersion(wanted) || !known(wanted))
      throw new CliError("HAMUR_E0117", diagnostic("HAMUR_E0117", { version: wanted }))
    return wanted
  }
  throw new CliError("HAMUR_E0115", diagnostic("HAMUR_E0115", { wanted }))
}

/** The `peerDependencies` of `version` in a registry package document; `{}` without them. */
export function versionPeers(doc: Packument, name: string, version: string): Record<string, string> {
  const found = doc.versions[version]
  return (isObject(found) ? peerRanges({ ...found, name }, name) : undefined) ?? {}
}

/**
 * The newest version of a package document that `hamur` `target` can take: not deprecated, no prerelease unless the target is one,
 * and a `hamur` peer range, when it has one, that holds the target.
 */
export function pickVersion(doc: Packument, name: string, target: string): string | undefined {
  const prerelease = target.includes("-")
  let best: string | undefined
  for (const [version, found] of Object.entries(doc.versions)) {
    if (!isVersion(version) || !isObject(found) || found.deprecated !== undefined) continue
    if (!prerelease && version.includes("-")) continue
    const hamur = versionPeers(doc, name, version).hamur
    if (hamur !== undefined && !Bun.semver.satisfies(target, hamur)) continue
    if (best === undefined || Bun.semver.order(version, best) > 0) best = version
  }
  return best
}

/** The version `hamur` `target` moves a package to: the target itself when the package has it undeprecated, else `pickVersion`. */
export function pickPackage(doc: Packument, name: string, target: string): string | undefined {
  const found = doc.versions[target]
  if (isObject(found) && found.deprecated === undefined) return target
  return pickVersion(doc, name, target)
}
