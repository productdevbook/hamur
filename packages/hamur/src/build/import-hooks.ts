import { readFileSync, realpathSync } from "node:fs"
import { basename, dirname, isAbsolute, join, resolve, sep } from "node:path"
import type { HamurContext } from "./context.ts"
import { DiagnosticError, diagnostic } from "../shared/diagnostics/index.ts"
import { isPlainObject } from "../shared/merge.ts"
import type { BuildTarget } from "./vfs.ts"

/** Absolute paths: every specifier that can name one of these files. */
export interface ImportTargets {
  files: readonly string[]
}

/** One `onResolve` given as data: Bun tests `filter.id` before any crossing, the rest after it. */
export interface ImportHook {
  name: string
  /** Default `"both"`; worker builds are `"client"`. */
  target?: "client" | "server" | "both"
  filter: {
    id: RegExp | ImportTargets | ReadonlyArray<RegExp | ImportTargets>
    importer?: { include?: RegExp; exclude?: RegExp }
    kind?: readonly Bun.ImportKind[]
  }
  resolve(args: Bun.OnResolveArgs): Bun.OnResolveResult | undefined | Promise<Bun.OnResolveResult | undefined>
}

/** `matched` (its pattern passed in a crossing), `ran` (its `kind` and `importer` passed too), `answered` (it returned a result). */
export type HookCounts = [matched: number, ran: number, answered: number]

const NAME = /^[a-z0-9@][a-z0-9@/:._-]*$/
const KINDS: readonly Bun.ImportKind[] = [
  "import-statement",
  "require-call",
  "require-resolve",
  "dynamic-import",
  "import-rule",
  "url-token",
  "internal",
  "entry-point-run",
  "entry-point-build",
]
const PROBES = [
  "react",
  "react/jsx-runtime",
  "./a",
  "../b/c.ts",
  "/abs/x.js",
  "C:\\x.ts",
  "#app/x",
  "@scope/pkg",
  "node:fs",
  "pkg/x?raw",
  "~/x",
  "a.css",
]
/** A back reference or a named group cannot be part of an alternation of other patterns. */
const UNMERGEABLE = /\\[1-9]|\\k<|\(\?</

function show(value: unknown): string {
  if (value === undefined) return "undefined"
  if (value === null || typeof value === "string" || typeof value === "boolean" || typeof value === "number")
    return JSON.stringify(value)
  if (typeof value === "function") return "a function"
  return Array.isArray(value) ? "an array" : "an object"
}

const isTargets = (value: unknown): value is ImportTargets =>
  isPlainObject(value) && Array.isArray((value as { files?: unknown }).files)

const shownRegExp = (value: unknown) => (value instanceof RegExp ? String(value) : show(value))

const test = (pattern: RegExp, text: string) => {
  pattern.lastIndex = 0
  return pattern.test(text)
}

/** Every check of an import hook, the same for `addImportHook` and for core's own (`hamur:`) hooks. */
export function checkImportHook(hook: ImportHook, fn = "addImportHook"): void {
  const { name } = hook
  if (typeof name !== "string" || !NAME.test(name))
    throw new DiagnosticError(
      "HAMUR_E1279",
      diagnostic("HAMUR_E1279", { fn, subject: `name ${show(name)}`, problem: `must match ${String(NAME)}` }),
    )
  const at = JSON.stringify(name)
  const filter = (hook as { filter?: unknown }).filter
  const id = isPlainObject(filter) ? (filter as { id?: unknown }).id : undefined
  const parts = Array.isArray(id) ? (id as unknown[]) : [id]
  if (!parts.length || parts.some((part) => !(part instanceof RegExp) && !isTargets(part)))
    throw new DiagnosticError(
      "HAMUR_E1279",
      diagnostic("HAMUR_E1279", {
        fn,
        subject: `${at} filter.id`,
        problem: `must be a RegExp, { files: string[] } or an array of them (got ${shownRegExp(Array.isArray(id) ? parts.find((part) => !(part instanceof RegExp) && !isTargets(part)) : id)})`,
      }),
    )
  for (const part of parts as Array<RegExp | ImportTargets>) {
    if (part instanceof RegExp) {
      if (/[gy]/.test(part.flags))
        throw new DiagnosticError(
          "HAMUR_E1279",
          diagnostic("HAMUR_E1279", {
            fn,
            subject: `${at} filter.id`,
            problem: `must not have the g or y flag (got ${String(part)})`,
          }),
        )
      if (PROBES.every((probe) => test(part, probe)))
        throw new DiagnosticError(
          "HAMUR_E1279",
          diagnostic("HAMUR_E1279", {
            fn,
            subject: `${at} filter.id`,
            problem: `matches every specifier (${String(part)}): name the specifiers it may answer; filter.importer and filter.kind are tested only after Bun has called it`,
          }),
        )
      continue
    }
    const relative = part.files.find((file) => typeof file !== "string" || !isAbsolute(file))
    if (relative !== undefined)
      throw new DiagnosticError(
        "HAMUR_E1279",
        diagnostic("HAMUR_E1279", {
          fn,
          subject: `${at} filter.id.files`,
          problem: `must hold absolute paths (got ${show(relative)})`,
        }),
      )
  }
  const { kind, importer } = filter as ImportHook["filter"]
  if (kind !== undefined) {
    const bad = Array.isArray(kind) ? kind.find((entry) => !KINDS.includes(entry)) : kind
    if (!Array.isArray(kind) || bad !== undefined)
      throw new DiagnosticError(
        "HAMUR_E1279",
        diagnostic("HAMUR_E1279", {
          fn,
          subject: `${at} filter.kind`,
          problem: `must list import kinds (${KINDS.map((entry) => JSON.stringify(entry)).join(", ")}) (got ${shownRegExp(bad)})`,
        }),
      )
  }
  if (
    importer !== undefined &&
    (!isPlainObject(importer) ||
      Object.keys(importer).some((key) => key !== "include" && key !== "exclude") ||
      (importer.include !== undefined && !(importer.include instanceof RegExp)) ||
      (importer.exclude !== undefined && !(importer.exclude instanceof RegExp)))
  )
    throw new DiagnosticError(
      "HAMUR_E1279",
      diagnostic("HAMUR_E1279", {
        fn,
        subject: `${at} filter.importer`,
        problem: `must be { include?: RegExp; exclude?: RegExp } (got ${shownRegExp(importer)})`,
      }),
    )
  if (typeof hook.resolve !== "function")
    throw new DiagnosticError(
      "HAMUR_E1279",
      diagnostic("HAMUR_E1279", {
        fn,
        subject: `${at} resolve`,
        problem: `must be a function (got ${show(hook.resolve)})`,
      }),
    )
}

/** One of core's import hooks, named `hamur:<name>`, checked as `addImportHook` checks a module's. */
export function importHook(hook: ImportHook): ImportHook {
  checkImportHook(hook)
  return hook
}

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")

interface Trie {
  end: boolean
  next: Map<string, Trie>
}

/** The strings as one pattern of nested non-capturing groups, sharing every common prefix; no anchors. */
export function triePattern(strings: Iterable<string>): string {
  const root: Trie = { end: false, next: new Map() }
  let any = false
  for (const text of strings) {
    any = true
    let node = root
    for (const char of text) {
      let child = node.next.get(char)
      if (!child) node.next.set(char, (child = { end: false, next: new Map() }))
      node = child
    }
    node.end = true
  }
  if (!any) return "(?!)"
  const write = (node: Trie): string => {
    const branches = [...node.next].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    if (!branches.length) return ""
    let body: string
    if (branches.length === 1) {
      const [char, child] = branches[0]!
      body = escape(char) + write(child)
      if (!node.end) return body
      return `(?:${body})?`
    }
    body = `(?:${branches.map(([char, child]) => escape(char) + write(child)).join("|")})`
    return node.end ? `${body}?` : body
  }
  return write(root)
}

const stemOf = (file: string) => basename(file).replace(/\.[^.]*$/, "")
const withoutExtension = (path: string) => path.replace(/\.[^./\\]*$/, "")

function importsOf(root: string): Record<string, unknown> {
  try {
    const imports = (JSON.parse(readFileSync(join(root, "package.json"), "utf8")) as { imports?: unknown }).imports
    return isPlainObject(imports) ? imports : {}
  } catch {
    return {}
  }
}

const CONDITIONS = ["bun", "node", "import", "default"]

function targetOf(value: unknown): string | undefined {
  if (typeof value === "string") return value
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = targetOf(item)
      if (found !== undefined) return found
    }
    return undefined
  }
  if (!isPlainObject(value)) return undefined
  for (const [condition, item] of Object.entries(value))
    if (CONDITIONS.includes(condition)) {
      const found = targetOf(item)
      if (found !== undefined) return found
    }
  return undefined
}

const slashed = (path: string) => path.split(sep).join("/")

const realOf = (path: string) => {
  try {
    return realpathSync(path)
  } catch {
    return path
  }
}

/** The `imports` spellings of `files` under one package root: each exact key whose target is one of them, each `*` key with the file's path below its `./` target. */
export function importSpellings(root: string, imports: Record<string, unknown>, files: readonly string[]): string[] {
  const spellings: string[] = []
  for (const [key, value] of Object.entries(imports)) {
    const target = targetOf(value)
    if (target === undefined || !target.startsWith("./")) continue
    const star = key.indexOf("*")
    if (star === -1) {
      const given = resolve(root, target)
      const places = new Set([given, realOf(given), join(realOf(dirname(given)), basename(given))])
      if (
        files.some((file) =>
          [...places].some(
            (place) =>
              file === place ||
              withoutExtension(file) === place ||
              (dirname(file) === place && stemOf(file) === "index"),
          ),
        )
      )
        spellings.push(key)
      continue
    }
    if (key.indexOf("*", star + 1) !== -1) continue
    const prefix = key.slice(0, star)
    const suffix = key.slice(star + 1)
    const targetStar = target.indexOf("*")
    if (targetStar === -1) continue
    const head = resolve(root, target.slice(0, targetStar))
    const tail = target.slice(targetStar + 1)
    const folder = target.slice(0, targetStar).endsWith("/")
    for (const base of new Set([head, realOf(head)].map((path) => (folder ? `${path}${sep}` : path)))) {
      for (const file of files) {
        if (!file.startsWith(base)) continue
        let middle = slashed(file.slice(base.length))
        if (tail) {
          if (!middle.endsWith(tail)) continue
          spellings.push(`${prefix}${middle.slice(0, middle.length - tail.length)}${suffix}`)
          continue
        }
        spellings.push(`${prefix}${middle}${suffix}`)
        middle = withoutExtension(middle)
        spellings.push(`${prefix}${middle}${suffix}`)
        if (middle === "index") continue
        if (middle.endsWith("/index")) spellings.push(`${prefix}${middle.slice(0, -"/index".length)}${suffix}`)
      }
    }
  }
  return spellings
}

/**
 * The specifier pattern of `files` from what the scan knows: a specifier whose last segment, without its extension, is a
 * file's name (an `index` file's also its folder's), and each spelling of a file through the `package.json` `imports` of the
 * app's and the layers' roots, as one trie.
 */
export function importTargets(hamur: HamurContext, files: readonly string[], _target: BuildTarget): string {
  const absolute = files.filter((file) => isAbsolute(file))
  if (!absolute.length) return "(?!)"
  const stems = new Set<string>()
  for (const file of absolute) {
    stems.add(stemOf(file))
    if (stemOf(file) === "index") stems.add(basename(dirname(file)))
  }
  const roots = [hamur.options.rootDir, ...hamur.options.layers.map((layer) => layer.rootDir)]
  // A spelling whose last segment the stems already match adds nothing to the pattern.
  const byName = (spelling: string) => {
    const segment = spelling.slice(Math.max(spelling.lastIndexOf("/"), spelling.lastIndexOf("\\")) + 1)
    for (let dot = segment.indexOf("."); dot !== -1; dot = segment.indexOf(".", dot + 1))
      if (stems.has(segment.slice(0, dot))) return true
    return stems.has(segment)
  }
  const spellings = new Set(
    roots.flatMap((root) => importSpellings(root, importsOf(root), absolute)).filter((spelling) => !byName(spelling)),
  )
  const byStem = `.*(?:^|[\\\\/])${triePattern(stems)}(?:\\.[^\\\\/]*)?`
  return spellings.size ? `^(?:${byStem}|${triePattern(spellings)})$` : `^${byStem}$`
}

interface CompiledHook {
  hook: ImportHook
  patterns: RegExp[]
  counts: HookCounts
}

const counted = new WeakMap<ImportHook, HookCounts>()

/** The counts of `hook` over the builds its compiled plugins ran in. */
export const hookCounts = (hook: ImportHook): HookCounts => counted.get(hook) ?? [0, 0, 0]

function compiled(hook: ImportHook, expand: (targets: ImportTargets) => RegExp): CompiledHook {
  const id = hook.filter.id
  const parts = (Array.isArray(id) ? id : [id]) as Array<RegExp | ImportTargets>
  let counts = counted.get(hook)
  if (!counts) counted.set(hook, (counts = [0, 0, 0]))
  return { hook, patterns: parts.map((part) => (part instanceof RegExp ? part : expand(part))), counts }
}

const sameFlags = (patterns: RegExp[]) => patterns.every((pattern) => pattern.flags === patterns[0]!.flags)
const mergeable = (entry: CompiledHook) =>
  sameFlags(entry.patterns) && entry.patterns.every((pattern) => !UNMERGEABLE.test(pattern.source))

function passes(entry: CompiledHook, args: Bun.OnResolveArgs): boolean {
  const { kind, importer } = entry.hook.filter
  if (kind && !kind.includes(args.kind)) return false
  if (importer?.exclude && test(importer.exclude, args.importer)) return false
  return !importer?.include || test(importer.include, args.importer)
}

type Answer = Bun.OnResolveResult | undefined | null

/** Calls the hooks in order from `from`; the first that answers wins, as Bun does through separate plugins. */
function dispatch(entries: readonly CompiledHook[], args: Bun.OnResolveArgs, from = 0): Answer | Promise<Answer> {
  for (let at = from; at < entries.length; at++) {
    const entry = entries[at]!
    if (!entry.patterns.some((pattern) => test(pattern, args.path))) continue
    entry.counts[0]++
    if (!passes(entry, args)) continue
    entry.counts[1]++
    const result = entry.hook.resolve(args)
    if (result instanceof Promise)
      return result.then((answer) => {
        if (answer !== undefined && answer !== null) {
          entry.counts[2]++
          return answer
        }
        return dispatch(entries, args, at + 1)
      })
    if (result !== undefined && result !== null) {
      entry.counts[2]++
      return result
    }
  }
  return undefined
}

const union = (patterns: RegExp[]) =>
  patterns.length === 1
    ? patterns[0]!
    : new RegExp(patterns.map((pattern) => `(?:${pattern.source})`).join("|"), patterns[0]!.flags)

/**
 * The hooks of one build side as the fewest `onResolve` registrations that keep their order: each maximal run of consecutive
 * hooks whose patterns share their flags and hold no back reference or named group is one plugin with one `onResolve`, whose
 * filter is the alternation of the run's patterns.
 */
export function compileImportHooks(
  hooks: readonly ImportHook[],
  side: BuildTarget,
  expand: (targets: ImportTargets) => RegExp = () => /(?!)/,
): Bun.BunPlugin[] {
  const entries = hooks
    .filter((hook) => (hook.target ?? "both") === "both" || hook.target === side)
    .map((hook) => compiled(hook, expand))
  const runs: CompiledHook[][] = []
  for (const entry of entries) {
    const last = runs.at(-1)
    if (last && mergeable(entry) && mergeable(last[0]!) && entry.patterns[0]!.flags === last[0]!.patterns[0]!.flags)
      last.push(entry)
    else runs.push([entry])
  }
  return runs.map((run) => ({
    name: "hamur-import-hooks",
    setup(build) {
      const callback = (args: Bun.OnResolveArgs) => dispatch(run, args)
      if (run.length === 1 && !mergeable(run[0]!))
        for (const pattern of run[0]!.patterns) build.onResolve({ filter: pattern }, callback)
      else build.onResolve({ filter: union(run.flatMap((entry) => entry.patterns)) }, callback)
    },
  }))
}

/** The `debug` line of a hook that crosses often and answers almost never; `undefined` for any other. */
export function idleHookLine(name: string, [matched, , answered]: HookCounts): string | undefined {
  if (matched < 1000 || answered >= matched / 100) return undefined
  return `Import hook ${JSON.stringify(name)}: ${matched.toLocaleString("en-US")} crossings, ${answered.toLocaleString("en-US")} answered; filter.id matches specifiers it does not answer`
}

interface HookRecord {
  readonly hooks: readonly ImportHook[]
  side: BuildTarget
}

type Hooks = readonly ImportHook[] | (() => readonly ImportHook[])

/** `hooks` read once, when a build first needs them: a filter may name files the scan lists after the plugin is made. */
function recordOf(hooks: Hooks, side: BuildTarget): HookRecord {
  let read: readonly ImportHook[] | undefined = typeof hooks === "function" ? undefined : hooks
  return {
    side,
    get hooks() {
      return (read ??= (hooks as () => readonly ImportHook[])())
    },
  }
}

const CARRIED = Symbol("hamur.importHooks")
const PLACED = Symbol("hamur.importHooksPlaced")

type Carrier = Bun.BunPlugin & { [CARRIED]?: HookRecord }
type Placed = Bun.PluginBuilder & { [PLACED]?: ReadonlySet<HookRecord> }

/** `build` that also names the records whose hooks a placed registration holds; read through any proxy a wrapper puts around it. */
function placedBuilder(build: Bun.PluginBuilder, records: ReadonlySet<HookRecord>): Bun.PluginBuilder {
  return new Proxy(build, {
    get(target, key) {
      if (key === PLACED) return records
      const value = Reflect.get(target, key)
      return typeof value === "function" ? value.bind(target) : value
    },
  })
}

/**
 * `plugin` with `hooks` as its `onResolve`s: `placeImportHooks` merges them with the hooks of the plugins next to it; a build
 * that does not place them gets them from the plugin's own `setup`, compiled alone.
 */
export function withImportHooks(plugin: Bun.BunPlugin, hooks: Hooks, side: BuildTarget = "client"): Bun.BunPlugin {
  const record = recordOf(hooks, side)
  return {
    ...plugin,
    [CARRIED]: record,
    setup(build) {
      if (!((build as Placed)[PLACED] instanceof Set && (build as Placed)[PLACED]!.has(record)))
        for (const own of compileImportHooks(record.hooks, side)) void own.setup(build)
      return plugin.setup(build)
    },
  } as Carrier
}

/** A plugin that holds only import hooks. */
export const importHooksPlugin = (hooks: Hooks, side?: BuildTarget): Bun.BunPlugin =>
  withImportHooks({ name: "hamur-import-hooks", setup() {} }, hooks, side)

/** The import hooks a plugin list carries, in order. */
export const carriedHooks = (plugins: readonly Bun.BunPlugin[]): ImportHook[] =>
  plugins.flatMap((plugin) => (plugin as Carrier)[CARRIED]?.hooks ?? [])

/**
 * `plugins` with the hooks of each run of consecutive plugins that carry import hooks compiled by `compileImportHooks` and
 * registered before the run: no plugin between two hooks of a run registers an `onResolve` of its own, so Bun's order holds.
 * The hooks are read and compiled at the first `setup`, as a carrier reads its own.
 */
export function placeImportHooks(
  plugins: readonly Bun.BunPlugin[],
  side: BuildTarget,
  expand: (targets: ImportTargets) => RegExp,
): Bun.BunPlugin[] {
  const out: Bun.BunPlugin[] = []
  let run: Carrier[] = []
  const flush = () => {
    if (!run.length) return
    const records = new Set(run.map((plugin) => plugin[CARRIED]!))
    let compiledRun: Bun.BunPlugin[] | undefined
    out.push(
      {
        name: "hamur-import-hooks",
        setup(build) {
          const compiled = (compiledRun ??= compileImportHooks(
            [...records].flatMap((record) => record.hooks),
            side,
            expand,
          ))
          for (const plugin of compiled) void plugin.setup(build)
        },
      },
      ...run.map(({ [CARRIED]: _carried, ...plugin }): Bun.BunPlugin => ({
        ...plugin,
        setup: (build) => plugin.setup(placedBuilder(build, records)),
      })),
    )
    run = []
  }
  for (const plugin of plugins) {
    if ((plugin as Carrier)[CARRIED]) {
      run.push(plugin as Carrier)
      continue
    }
    flush()
    out.push(plugin)
  }
  flush()
  return out
}
