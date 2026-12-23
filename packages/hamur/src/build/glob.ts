import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path"
import { formatPosition } from "../config/errors.ts"
import { importsMatch } from "./imports.ts"
import { position, parseFirst } from "./asset-url.ts"
import { sha256Hex } from "./asset-name.ts"
import type { HamurContext } from "./context.ts"
import { libraryGlobFiles } from "./island-imports.ts"
import { islandOfFile, islandReferenceServerFile } from "./islands.ts"
import { fromRealPath } from "./paths.ts"
import { applyEdits, findCalls, mask, members, type Edit } from "./source-scan.ts"
import type { ChainStep } from "./transform-chain.ts"

const SCRIPT = /\.[cm]?[jt]sx?$/
const COMPILED = /\.(?:[cm]?[jt]sx?|vue|svelte|mdx)$/
const FROM_DISK = /\.(?:[cm]?[jt]sx?|mdx)$/
const CALL = /import\.meta\.glob\b/
const OPTIONS = ["eager", "import", "query", "base", "exhaustive"]
const MENTION = /(?<![\w$.])import\.meta\.glob(?![\w$])/g
const UNREADABLE =
  "import.meta.glob: the call cannot be read; write import.meta.glob<Type>(patterns, options) with string literals"
export const GLOB_CHARS = /[*?[\]{}]/

export interface GlobSpec {
  patterns: string[]
  eager: boolean
  import?: string
  query: string
  base?: string
  exhaustive: boolean
  /** The server build: each match is an island imported as its reference module, never its code. */
  references?: true
}

/** A glob module the build registered; dev re-runs `source` through `refreshGlobs` when a matching file is added or removed. */
export interface GlobRecord {
  id: string
  importer: string
  spec: GlobSpec
  source(): Promise<string>
}

interface GlobState {
  records: Map<string, GlobRecord>
  /** Part of the transform cache key; `refreshGlobs` bumps it when a glob lists other files. */
  version: number
  /** The ids of the globs whose matches the server build imports as their islands' reference modules. */
  references: Set<string>
}

const states = new WeakMap<HamurContext, GlobState>()

export function globState(hamur: HamurContext): GlobState {
  let state = states.get(hamur)
  if (!state) states.set(hamur, (state = { records: new Map(), version: 0, references: new Set() }))
  return state
}

const slashes = (path: string) => path.split("\\").join("/")

function relativeKey(from: string, file: string): string {
  const path = slashes(relative(from, file))
  return path.startsWith("../") ? path : `./${path}`
}

interface Resolved {
  absolute: string
  key(file: string): string
}

function resolveForm(hamur: HamurContext, importer: string, text: string): Resolved | undefined {
  const { rootDir } = hamur.options
  const imported = importsMatch(text, importer)
  if (imported && isAbsolute(imported.path)) {
    const base = slashes(imported.base)
    return {
      absolute: imported.path,
      key: (file) => {
        const path = slashes(file)
        return path.startsWith(base) ? `${imported.prefix}${path.slice(base.length)}` : path
      },
    }
  }
  if (text.startsWith("./") || text.startsWith("../") || text === "." || text === "..") {
    const dir = dirname(importer)
    return { absolute: resolve(dir, text), key: (file) => relativeKey(dir, file) }
  }
  if (text.startsWith("/"))
    return { absolute: join(rootDir, text), key: (file) => `/${slashes(relative(rootDir, file))}` }
  return undefined
}

function split(absolute: string): { cwd: string; glob: string } {
  const parts = slashes(absolute).split("/")
  let at = parts.findIndex((part) => GLOB_CHARS.test(part))
  if (at === -1) at = parts.length - 1
  return { cwd: parts.slice(0, at).join("/") || "/", glob: parts.slice(at).join("/") }
}

/** The files one glob holds, each with its key, in the order of their keys: the listing is taken when this runs. */
export async function globFiles(
  hamur: HamurContext,
  importer: string,
  spec: GlobSpec,
): Promise<Array<[string, string]>> {
  const { buildDir, outputDir } = hamur.options
  const form = (text: string) => resolveForm(hamur, importer, text.replace(/^!/, ""))!
  const positive = spec.patterns.filter((pattern) => !pattern.startsWith("!"))
  const negative = spec.patterns
    .filter((pattern) => pattern.startsWith("!"))
    .map((pattern) => new Bun.Glob(slashes(form(pattern).absolute)))
  const keyed = spec.base === undefined ? undefined : resolveForm(hamur, importer, spec.base)!
  const inPackages = positive.some((pattern) => pattern.includes("node_modules"))
  const found = new Map<string, string>()
  for (const pattern of positive) {
    const resolved = form(pattern)
    const { cwd, glob } = split(resolved.absolute)
    try {
      for await (const name of new Bun.Glob(glob).scan({ cwd, dot: spec.exhaustive, onlyFiles: true })) {
        const file = join(cwd, name)
        const segments = slashes(name).split("/")
        if (
          !spec.exhaustive &&
          (segments.includes(".git") ||
            (!inPackages && segments.includes("node_modules")) ||
            file.startsWith(buildDir + sep) ||
            file.startsWith(outputDir + sep))
        )
          continue
        if (file === importer || found.has(file) || negative.some((glob) => glob.match(slashes(file)))) continue
        found.set(file, keyed ? relativeKey(keyed.absolute, file) : resolved.key(file))
      }
    } catch {}
  }
  const listed = [...found].sort(([, a], [, b]) => (a < b ? -1 : a > b ? 1 : 0))
  // A query asks for something made from the file, such as its text or its URL, not for the module.
  return spec.query === "" ? libraryGlobFiles(hamur, importer, listed) : listed
}

/** The module text of one glob: the listing is taken when this runs. */
export async function globSource(hamur: HamurContext, importer: string, spec: GlobSpec): Promise<string> {
  const entries = await globFiles(hamur, importer, spec)
  const imports: string[] = []
  const lines = entries.map(([file, key], index) => {
    const island = spec.references ? islandOfFile(hamur, file) : undefined
    const specifier = JSON.stringify(island ? islandReferenceServerFile(hamur, island) : file + spec.query)
    const pick = spec.import === undefined ? "" : JSON.stringify(spec.import)
    if (!spec.eager)
      return `  ${JSON.stringify(key)}: () => import(${specifier})${pick ? `.then((m) => m[${pick}])` : ""},`
    imports.push(`import * as __glob${index} from ${specifier};`)
    return `  ${JSON.stringify(key)}: __glob${index}${pick ? `[${pick}]` : ""},`
  })
  return `${imports.join("\n")}${imports.length ? "\n" : ""}export default {\n${lines.join("\n")}${lines.length ? "\n" : ""}};\n`
}

/** One `import.meta.glob(…)` call: its offsets, what it asks for and the id of its glob module. */
export interface GlobCall {
  start: number
  close: number
  spec: GlobSpec
  id: string
}

// Part of the chunk key of the importer, so it names the file from the root: a build in another folder gives the same keys.
const globId = (rootDir: string, shown: string, spec: GlobSpec) =>
  `#hamur/glob/${sha256Hex(JSON.stringify([slashes(relative(rootDir, shown)), spec]))}`

/** Every `import.meta.glob(patterns, options?)` call of `code`. A call the scanner cannot read as literals fails in the format of a build call-site error. */
export function readGlobCalls(code: string, file: string, jsx: boolean, hamur: HamurContext): GlobCall[] {
  const { rootDir } = hamur.options
  const masked = mask(code, { jsx })
  const calls = findCalls(masked, ["import\\.meta\\.glob"])
  const shown = fromRealPath([rootDir])(file)
  const fail = (offset: number, message: string) =>
    new Error(formatPosition(rootDir, message, { file: shown, ...position(code, offset) }))
  for (const mention of masked.matchAll(MENTION)) {
    if (!calls.some((call) => mention.index >= call.start && mention.index <= call.close))
      throw fail(mention.index, UNREADABLE)
  }
  const LITERALS = "import.meta.glob takes string literals"
  const text = (start: number, end: number) => {
    const raw = code.slice(start, end)
    const lead = raw.length - raw.trimStart().length
    return { at: start + lead, value: raw.trim(), masked: masked.slice(start + lead, start + lead + raw.trim().length) }
  }
  const literal = (start: number, end: number): { at: number; value: string } => {
    const { at, value, masked: inner } = text(start, end)
    const parsed = parseFirst(value, inner)
    if (!parsed || parsed.quasis.length !== 1) throw fail(at, LITERALS)
    return { at, value: parsed.quasis[0]! }
  }
  return calls.map((call) => {
    const args = members(masked, call.open, call.close)
    if (args.length < 1 || args.length > 2) throw fail(call.start, LITERALS)
    const first = text(args[0]!.start, args[0]!.end)
    const patterns: Array<{ at: number; value: string }> = []
    if (first.value.startsWith("[")) {
      for (const part of members(masked, first.at, first.at + first.value.length - 1))
        patterns.push(literal(part.start, part.end))
    } else patterns.push(literal(args[0]!.start, args[0]!.end))
    for (const { at, value } of patterns) {
      if (!resolveForm(hamur, file, value.replace(/^!/, "")))
        throw fail(
          at,
          `import.meta.glob patterns start with "./", "../", "/" or a package.json imports key (got ${JSON.stringify(value)})`,
        )
    }
    const spec: GlobSpec = { patterns: patterns.map(({ value }) => value), eager: false, query: "", exhaustive: false }
    if (args[1]) {
      const options = text(args[1].start, args[1].end)
      if (!options.value.startsWith("{")) throw fail(options.at, LITERALS)
      for (const part of members(masked, options.at, options.at + options.value.length - 1)) {
        const member = text(part.start, part.end)
        const colon = member.masked.indexOf(":")
        if (colon === -1) throw fail(member.at, LITERALS)
        const name = member.value
          .slice(0, colon)
          .trim()
          .replace(/^(["'])(.*)\1$/, "$2")
        if (!OPTIONS.includes(name))
          throw fail(
            member.at,
            `import.meta.glob: unknown option ${JSON.stringify(name)} (${OPTIONS.join(", ")})${name === "as" ? '; use query: "?raw"' : ""}`,
          )
        const valueStart = member.at + colon + 1
        if (name === "eager" || name === "exhaustive") {
          const value = text(valueStart, part.end)
          if (value.value !== "true" && value.value !== "false") throw fail(value.at, LITERALS)
          spec[name] = value.value === "true"
        } else if (name === "import" || name === "query" || name === "base") {
          const value = literal(valueStart, part.end).value
          if (name === "base" && !resolveForm(hamur, file, value))
            throw fail(
              member.at,
              `import.meta.glob: base starts with "./", "../", "/" or a package.json imports key (got ${JSON.stringify(value)})`,
            )
          spec[name] = value
        }
      }
    }
    return { start: call.start, close: call.close, spec, id: globId(rootDir, shown, spec) }
  })
}

/**
 * Every `import.meta.glob(patterns, options?)` call becomes the default import of its glob module, registered
 * through `register`; a call whose id is in `references` imports its matches' reference modules. A call the scanner cannot read as literals fails the build in the format of a build call-site error. `undefined` when nothing changes.
 */
export async function rewriteGlobs(
  code: string,
  file: string,
  jsx: boolean,
  hamur: HamurContext,
  register: (record: GlobRecord) => Promise<string>,
  references?: ReadonlySet<string>,
): Promise<string | undefined> {
  const calls = readGlobCalls(code, file, jsx, hamur)
  if (!calls.length) return undefined
  const shown = fromRealPath([hamur.options.rootDir])(file)
  const edits: Edit[] = []
  const locals = new Map<string, { local: string; specifier: string }>()
  for (const call of calls) {
    const spec: GlobSpec = references?.has(call.id) ? { ...call.spec, references: true } : call.spec
    const id = spec === call.spec ? call.id : globId(hamur.options.rootDir, shown, spec)
    const specifier = await register({ id, importer: file, spec, source: () => globSource(hamur, file, spec) })
    if (!locals.has(id)) locals.set(id, { local: `__hamurGlob${locals.size}`, specifier })
    edits.push({ start: call.start, end: call.close + 1, text: locals.get(id)!.local })
  }
  const statement = [...locals.values()]
    .map(({ local, specifier }) => `import ${local} from ${JSON.stringify(specifier)};`)
    .join(" ")
  const body = applyEdits(code, edits)
  if (body.startsWith("#!")) {
    const line = body.indexOf("\n")
    return line === -1 ? `${body}\n${statement}` : `${body.slice(0, line + 1)}${statement} ${body.slice(line + 1)}`
  }
  return `${statement} ${body}`
}

const devPath = (hamur: HamurContext, id: string) =>
  join(hamur.options.buildDir, "dev/glob", `${id.slice("#hamur/glob/".length)}.ts`)

async function writeChanged(path: string, source: string): Promise<boolean> {
  if ((await Bun.file(path).exists()) && (await Bun.file(path).text()) === source) return false
  await Bun.write(path, source)
  return true
}

/** The directories a glob lists files from: the fixed part of each positive pattern. */
export function globDirs(hamur: HamurContext, record: GlobRecord): string[] {
  const dirs = record.spec.patterns
    .filter((pattern) => !pattern.startsWith("!"))
    .map((pattern) => split(resolveForm(hamur, record.importer, pattern)!.absolute).cwd)
  return [...new Set(dirs)]
}

const covers = (dir: string, file: string) => file === dir || file.startsWith(dir.endsWith("/") ? dir : `${dir}/`)

/** Dev: re-runs each glob with a directory a changed path touches and rewrites its module when the listing differs; returns the files it wrote. */
export async function refreshGlobs(hamur: HamurContext, changed: string[]): Promise<string[]> {
  const state = globState(hamur)
  const written: string[] = []
  const paths = changed.map(slashes)
  for (const record of state.records.values()) {
    if (!globDirs(hamur, record).some((dir) => paths.some((path) => covers(dir, path) || covers(path, dir)))) continue
    const path = devPath(hamur, record.id)
    if (await writeChanged(path, await record.source())) written.push(path)
  }
  if (written.length) state.version++
  return written
}

/** `hamur:glob`. Build: the module is registered in the virtual file system and imported as `#hamur/glob/<hash>`; dev: written to `<buildDir>/dev/glob/<hash>.ts` and imported by that path, which `refreshGlobs` keeps current. */
export function globStep(hamur: HamurContext): ChainStep {
  const state = globState(hamur)
  const register = async (record: GlobRecord): Promise<string> => {
    state.records.set(record.id, record)
    const source = await record.source()
    if (!hamur.options.dev) {
      hamur.vfs.set(record.id, source)
      return record.id
    }
    const path = devPath(hamur, record.id)
    await writeChanged(path, source)
    return path
  }
  return {
    name: "hamur:glob",
    files: SCRIPT,
    code: CALL,
    version: () => state.version,
    sees: (path, namespace, loaded) => namespace === "file" && (loaded ? COMPILED : FROM_DISK).test(path),
    transform: (code, { path, loader, target }) =>
      rewriteGlobs(code, path, loader !== "ts", hamur, register, target === "server" ? state.references : undefined),
  }
}
