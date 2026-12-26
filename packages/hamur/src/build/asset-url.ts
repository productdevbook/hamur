import { statSync, type Stats } from "node:fs"
import { dirname, extname, join, relative, resolve } from "node:path"
import { formatPosition, shownPath } from "../config/errors.ts"
import { mapImport } from "./imports.ts"
import { matchFiles } from "./build-reads.ts"
import type { HamurContext } from "./context.ts"
import { serverOnlyFile } from "./import-guard.ts"
import { fromRealPath, importPath } from "./paths.ts"
import { SCRIPT_EXTENSIONS } from "./query.ts"
import { applyEdits, closing, findCalls, mask, members, type Edit } from "./source-scan.ts"
import type { ChainStep } from "./transform-chain.ts"
import { buildLogger } from "../log/index.ts"
import type { BuildTarget } from "./vfs.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"

const RUNTIME = join(import.meta.dir, "../runtime/asset-base.ts")
const SCRIPT = /\.[cm]?[jt]sx?$/
const COMPILED = /\.(?:[cm]?[jt]sx?|vue|svelte|mdx)$/
const FROM_DISK = /\.(?:[cm]?[jt]sx?|mdx)$/
// The release build rewrites the literal source text of an import.meta.url read, so it is never written whole.
const BASE = ["import", "meta", "url"].join(".")
const NEW_URL = /new\s+URL\s*\(/
const EXTENSION = /\.[A-Za-z0-9]+$/

interface AssetUrlScope {
  hamur: HamurContext
  /** The asset URL of a file, which the writer may emit. */
  url: (file: string) => Promise<string>
  warn: (message: string) => void
}

type First = { quasis: string[] }

/** The text of a string literal or template literal, split at its `${…}` parts; `undefined` for anything else, escapes included. */
export function parseFirst(text: string, masked: string): First | undefined {
  const quote = text[0]
  if (text.length < 2 || text.at(-1) !== quote) return undefined
  if (quote === '"' || quote === "'") {
    const inner = text.slice(1, -1)
    return /[\\\n]/.test(inner) || inner.includes(quote) ? undefined : { quasis: [inner] }
  }
  if (quote !== "`") return undefined
  const quasis: string[] = []
  let from = 1
  for (;;) {
    const at = masked.indexOf("${", from)
    if (at === -1 || at >= text.length - 1) {
      quasis.push(text.slice(from, -1))
      break
    }
    quasis.push(text.slice(from, at))
    const end = closing(masked, at + 1)
    if (end === -1) return undefined
    from = end + 1
  }
  return quasis.some((quasi) => quasi.includes("\\")) ? undefined : { quasis }
}

export function position(code: string, offset: number): { line: number; column: number } {
  const before = code.slice(0, offset)
  return { line: before.split("\n").length, column: offset - before.lastIndexOf("\n") }
}

/**
 * `new URL("<literal>", import.meta.url)` with a relative or `package.json` `imports` literal that names an existing file other than
 * a script becomes `new URL("<asset URL>", __hamurAssetBase())`; a template literal with a variable part becomes a lookup over every
 * file of its glob. `new URL` inside `new Worker(…)` or `new SharedWorker(…)` is left alone. `undefined` when nothing changes.
 */
export async function rewriteAssetUrls(
  code: string,
  file: string,
  jsx: boolean,
  scope: AssetUrlScope,
): Promise<string | undefined> {
  // Only a call whose base is import.meta.url is rewritten, and that needs "meta" in the code.
  if (!code.includes("meta")) return undefined
  const { hamur, url, warn } = scope
  const { rootDir } = hamur.options
  const masked = mask(code, { jsx })
  const workers = findCalls(masked, ["new\\s+(?:Shared)?Worker"])
  const inPackage = file.split(/[\\/]/).includes("node_modules")
  const shown = fromRealPath([rootDir])
  const show = (path: string) => shownPath(rootDir, shown(path))
  const absolute = (spec: string): string | undefined => {
    if (spec.startsWith("./") || spec.startsWith("../") || spec === "." || spec === "..")
      return resolve(dirname(file), spec)
    const mapped = mapImport(spec, file)
    return mapped === spec ? undefined : mapped
  }
  const edits: Edit[] = []
  const names = new Set<string>()
  for (const call of findCalls(masked, ["new\\s+URL"])) {
    if (workers.some((worker) => call.start > worker.open && call.close < worker.close)) continue
    const args = members(masked, call.open, call.close)
    if (args.length !== 2 || masked.slice(args[1]!.start, args[1]!.end).replace(/\s+/g, "") !== BASE) continue
    const raw = code.slice(args[0]!.start, args[0]!.end)
    const first = raw.trim()
    const lead = raw.length - raw.trimStart().length
    const at = position(code, call.start)
    const say = (message: string) => {
      if (!inPackage)
        warn(
          formatPosition(
            rootDir,
            diagnostic(
              "HAMUR_W1217",
              diagnostic("HAMUR_W1217", {
                first: first.length > 60 ? `${first.slice(0, 57)}...` : first,
                base: BASE,
                message,
              }),
            ),
            { file: shown(file), ...at },
          ),
        )
    }
    const parsed = parseFirst(first, masked.slice(args[0]!.start + lead, args[0]!.start + lead + first.length))
    if (!parsed) {
      if (!/^["'`]/.test(first))
        say("the first argument is not a string or template literal, so the call is left as written")
      continue
    }
    const pattern = parsed.quasis.join("*")
    if (parsed.quasis.length === 1) {
      const target = absolute(pattern)
      if (target === undefined) continue
      let info: Stats | undefined
      try {
        info = statSync(target)
      } catch {}
      if (info?.isDirectory()) continue
      if (!info) {
        say(`${show(target)} does not exist`)
        continue
      }
      if (SCRIPT_EXTENSIONS.has(extname(target).slice(1).toLowerCase())) {
        say(`${show(target)} is a script, which has no URL until it is built; import it with ?url for its built file`)
        continue
      }
      edits.push({
        start: call.start,
        end: call.close + 1,
        text: `new URL(${JSON.stringify(await url(target))}, __hamurAssetBase())`,
      })
      names.add("__hamurAssetBase")
      continue
    }
    const star = pattern.indexOf("*")
    const slash = pattern.lastIndexOf("/", star)
    const directory = slash === -1 ? undefined : absolute(pattern.slice(0, slash))
    if (directory === undefined || !EXTENSION.test(parsed.quasis.at(-1)!)) continue
    const matched = await matchFiles(hamur, {
      parts: [{ cwd: directory, glob: pattern.slice(slash + 1) }],
      without: [],
      dot: false,
      skipNames: [],
      skipDirs: [],
    })
    const found = [...matched.keys()]
      .filter((path) => !SCRIPT_EXTENSIONS.has(extname(path).slice(1).toLowerCase()))
      .map((path) => relative(directory, path).split("\\").join("/"))
    if (!found.length) {
      say(`${show(join(directory, pattern.slice(slash + 1)))} matches no file`)
      continue
    }
    const entries = await Promise.all(
      found
        .sort()
        .map(
          async (name) =>
            `${JSON.stringify(`${pattern.slice(0, slash)}/${name}`)}: ${JSON.stringify(await url(join(directory, name)))}`,
        ),
    )
    edits.push({
      start: call.start,
      end: call.close + 1,
      text: `new URL(__hamurAssetPick({ ${entries.join(", ")} }, ${first}), __hamurAssetBase())`,
    })
    names.add("__hamurAssetBase").add("__hamurAssetPick")
  }
  if (!edits.length) return undefined
  const statement = `import { ${[...names].sort().join(", ")} } from ${JSON.stringify(importPath(file, RUNTIME))};`
  const body = applyEdits(code, edits)
  if (body.startsWith("#!")) {
    const line = body.indexOf("\n")
    return line === -1 ? `${body}\n${statement}` : `${body.slice(0, line + 1)}${statement} ${body.slice(line + 1)}`
  }
  return `${statement} ${body}`
}

const warned = new WeakMap<HamurContext, Set<string>>()

/** `hamur:asset-url`. Every script module outside a server-only file of the server build, `node_modules` included, as Vite's core transforms. */
export function assetUrlStep(
  hamur: HamurContext,
  target: BuildTarget,
  url: (file: string) => Promise<string>,
): ChainStep {
  const serverOnly = target === "server" ? serverOnlyFile(hamur) : undefined
  const seen = warned.get(hamur) ?? new Set<string>()
  warned.set(hamur, seen)
  const warn = (message: string) => {
    if (seen.has(message)) return
    seen.add(message)
    buildLogger("hamur").warn(message)
  }
  return {
    name: "hamur:asset-url",
    files: SCRIPT,
    code: NEW_URL,
    sees: (path, namespace, loaded) =>
      namespace === "file" && (loaded ? COMPILED : FROM_DISK).test(path) && !serverOnly?.(path),
    transform: (code, { path, loader }) => rewriteAssetUrls(code, path, loader !== "ts", { hamur, url, warn }),
  }
}
