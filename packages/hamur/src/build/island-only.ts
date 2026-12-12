import { statSync } from "node:fs"
import { isAbsolute, sep } from "node:path"
import { islandUseReport, type KeptUse } from "../adapter/island-uses.ts"
import type { Adapter } from "../adapter/types.ts"
import { buildLogger } from "../log/index.ts"
import type { IslandEntry } from "../scan/islands.ts"
import { position } from "./asset-url.ts"
import type { HamurContext } from "./context.ts"
import { globFiles, globState, readGlobCalls, type GlobCall } from "./glob.ts"
import type { ImportGuard } from "./import-guard.ts"
import { fileLibraries } from "./island-plugins.ts"
import { islandOfFile, islandReferenceServerFile } from "./islands.ts"
import { realPath, shownPath } from "./paths.ts"
import { formatSize } from "./report.ts"
import { applyEdits, mask, parseImports, type Edit } from "./source-scan.ts"
import type { ChainStep } from "./transform-chain.ts"

const SCRIPT = /\.[cm]?[jt]sx?$/
const COMPILED = /\.(?:[cm]?[jt]sx?|vue|svelte)$/
const GLOB = /import\.meta\.glob\b/
const BOUND = /(?<![\w$.])(?<!\bexport\s+)const\s+([\w$]+)\s*(?::[^=;]*)?=\s*$/
const BOUND_END = /^[ \t]*(?:;|\r?\n|$|as\s|satisfies\s)/
const escape = (text: string) => text.replace(/[\\^$.*+?()[\]{}|/-]/g, "\\$&")

/** How the adapters of the first-party libraries write an `Island`, for the reason `--debug` gives. */
const SYNTAX: Readonly<Record<string, "markup" | "call">> = {
  react: "markup",
  preact: "markup",
  solid: "markup",
  html: "call",
}

interface IslandOnlyState {
  /** The keys of the islands a file imports as their reference module. */
  referenced: Set<string>
  /** Island key → the real paths of the importers the import guard gave the island's server module. */
  kept: Map<string, Set<string>>
  /** Island key → real path of a file → why that file keeps the island's code; `null` where the server renders it. */
  reasons: Map<string, Map<string, string | null>>
  /** The real paths of the files the step read. */
  read: Set<string>
}

const states = new WeakMap<HamurContext, IslandOnlyState>()

function stateOf(hamur: HamurContext): IslandOnlyState {
  let state = states.get(hamur)
  if (!state)
    states.set(hamur, (state = { referenced: new Set(), kept: new Map(), reasons: new Map(), read: new Set() }))
  return state
}

/**
 * The server build starts: what the last one recorded is dropped, and every island's reference module is written.
 * Bun's resolver keeps the entries of a folder it listed, so a file written there while the bundle runs may not resolve.
 */
export function resetIslandOnly(hamur: HamurContext): void {
  states.delete(hamur)
  if (hamur.options.dev) return
  for (const island of hamur.islands ?? []) islandReferenceServerFile(hamur, island)
}

/** The import guard gave `importer` the server module of `island`, whose code the server bundle then holds. */
export function noteServerIsland(hamur: HamurContext, island: IslandEntry, importer: string): void {
  const kept = stateOf(hamur).kept
  let importers = kept.get(island.key)
  if (!importers) kept.set(island.key, (importers = new Set()))
  importers.add(realPath(importer))
}

function note(state: IslandOnlyState, island: IslandEntry, path: string, reason: string | null): void {
  const file = realPath(path)
  let byFile = state.reasons.get(island.key)
  if (!byFile) state.reasons.set(island.key, (byFile = new Map()))
  if (!byFile.has(file) || reason === null) byFile.set(file, reason)
}

interface Answer {
  only: string[]
  kept: KeptUse[]
}

// One build reads a file once; a process that builds again (`--watch`, the trim phase) finds the answer for unchanged code here.
const MEMO = new Map<string, Answer>()
const MEMO_ENTRIES = 20_000

function remember(key: string, answer: Answer): void {
  if (MEMO.size >= MEMO_ENTRIES) MEMO.delete(MEMO.keys().next().value!)
  MEMO.set(key, answer)
}

interface Binding {
  name: string
  islands: IslandEntry[]
  /** The quoted specifier of a default import, which the step rewrites. */
  specifier?: { start: number; end: number }
  /** The id of the glob module a `const` holds. */
  glob?: string
}

/** The adapter of the library whose files `path` is. */
function adapterOf(hamur: HamurContext, path: string): { library: string | undefined; adapter: Adapter | undefined } {
  const library = fileLibraries(hamur).of(path)
  if (library === undefined) return { library, adapter: undefined }
  const adapter =
    library === hamur.adapter.name ? hamur.adapter : (hamur.islandLibraries ?? []).find(({ name }) => name === library)
  return { library, adapter }
}

/** Why a binding that is not only keeps its island: `null` when an `Island` renders it on the server. */
function keptReason(shown: string, code: string, uses: readonly KeptUse[]): string | null {
  if (uses.some(({ kind }) => kind === "renders")) return null
  const use = uses[0]
  if (!use) return `${shown} uses it other than as the component of an Island with on="only"`
  const at = `${shown}:${position(code, use.offset).line}`
  if (use.kind === "on") return `${shown} uses it with ${use.on} at ${at}`
  if (use.kind === "spread") return `${shown} uses it in an Island with a spread at ${at}`
  if (use.kind === "unused") return `${shown} imports it and never renders it`
  return `${shown} uses it also as a value at ${at}`
}

/** The name of the `const`, not exported, that `call` is the whole value of. */
function boundName(masked: string, call: GlobCall): string | undefined {
  if (!BOUND_END.test(masked.slice(call.close + 1))) return undefined
  return BOUND.exec(masked.slice(Math.max(0, call.start - 500), call.start))?.[1]
}

/**
 * `hamur:island-only`, a step of the server build: in a file of the app or a layer, each default import of an island from outside
 * the file's library folder, and each `const` bound to an `import.meta.glob` whose matches are all islands, that the file's library
 * adapter's `islandUses` finds used only with `on="only"`, gets the island's reference module in place of its code; a default
 * import's specifier is rewritten, a glob is marked for `hamur:glob`. Nothing else of the file changes, and no line moves.
 */
export function islandOnlyStep(hamur: HamurContext, guard: ImportGuard): ChainStep {
  const { rootDir, buildDir } = hamur.options
  const stems = new Set(
    (hamur.islands ?? []).flatMap(({ name }) => {
      const parts = name.split("/")
      return parts.at(-1) === "index" && parts.length > 1 ? [parts.at(-2)!, "index"] : [parts.at(-1)!]
    }),
  )
  const code = new RegExp(`(?:${[...stems].map(escape).join("|")}|import\\.meta\\.glob)`)
  return {
    name: "hamur:island-only",
    files: SCRIPT,
    code,
    sees: (path, namespace, loaded) =>
      namespace === "file" &&
      (loaded ? COMPILED : SCRIPT).test(path) &&
      !path.split(sep).includes("node_modules") &&
      !path.startsWith(`${buildDir}${sep}`),
    async transform(source, { path, loader }) {
      const state = stateOf(hamur)
      state.read.add(realPath(path))
      const shown = shownPath(rootDir, path)
      const jsx = loader !== "ts"
      const masked = mask(source, { jsx })
      const bindings: Binding[] = []
      for (const statement of parseImports(source, masked)) {
        if (statement.typeOnly) continue
        const island = guard.islandImport(statement.specifier, path)
        if (!island) continue
        const [binding] = statement.bindings
        if (statement.bindings.length !== 1 || binding!.kind !== "default" || !statement.clause) {
          note(state, island, path, `${shown} imports it other than by a default import`)
          continue
        }
        const start = source.indexOf(statement.specifier, statement.clause.end) - 1
        bindings.push({
          name: binding!.local,
          islands: [island],
          specifier: { start, end: start + statement.specifier.length + 2 },
        })
      }
      const unmarked = new Set<string>()
      if (GLOB.test(source)) {
        let calls: GlobCall[] = []
        try {
          calls = readGlobCalls(source, path, jsx, hamur)
        } catch {}
        for (const call of calls) {
          const matches = (await globFiles(hamur, path, call.spec)).map(([file]) => islandOfFile(hamur, file))
          const islands = matches.filter((island) => island !== undefined)
          if (!islands.length) continue
          const name = boundName(masked, call)
          if (call.spec.query !== "" || name === undefined || islands.length !== matches.length) {
            unmarked.add(call.id)
            for (const island of islands) note(state, island, path, `${shown} reaches it through import.meta.glob`)
            continue
          }
          bindings.push({ name, islands, glob: call.id })
        }
      }
      if (!bindings.length) return undefined
      const { library, adapter } = adapterOf(hamur, path)
      if (!adapter?.islandUses) {
        const reason = library
          ? `${shown} is not read: the ${library} adapter does not read the uses of islands`
          : `${shown} is not read: it belongs to no library`
        for (const { islands } of bindings) for (const island of islands) note(state, island, path, reason)
        return undefined
      }
      // a .vue or .svelte file reaches the step compiled: its imports are read there, its uses in the file as written
      const written = SCRIPT.test(path) ? source : await Bun.file(path).text()
      const names = [...new Set(bindings.map(({ name }) => name))]
      const table = bindings.map(({ name, islands }) => `${name}=${islands.map(({ key }) => key).join("+")}`)
      const key = JSON.stringify([Bun.hash(written).toString(36), written.length, path, adapter.name, table])
      let answer = MEMO.get(key)
      if (!answer) {
        const only = adapter.islandUses(written, path, names)
        const kept = names.filter((name) => !only.has(name))
        const syntax = SYNTAX[adapter.name]
        answer = {
          only: names.filter((name) => only.has(name)),
          kept:
            kept.length && syntax
              ? islandUseReport(written, { adapter: `@hamur/adapter-${adapter.name}`, syntax, bindings: kept })
              : [],
        }
        remember(key, answer)
      }
      const only = new Set(answer.only)
      for (const binding of bindings)
        if (binding.glob !== undefined && !only.has(binding.name)) unmarked.add(binding.glob)
      const edits: Edit[] = []
      for (const binding of bindings) {
        if (!only.has(binding.name) || (binding.glob !== undefined && unmarked.has(binding.glob))) {
          const reason = only.has(binding.name)
            ? `${shown} reaches it through import.meta.glob`
            : keptReason(
                shown,
                written,
                answer.kept.filter((use) => use.binding === binding.name),
              )
          for (const island of binding.islands) note(state, island, path, reason)
          continue
        }
        for (const island of binding.islands) state.referenced.add(island.key)
        if (binding.glob !== undefined) globState(hamur).references.add(binding.glob)
        if (binding.specifier)
          edits.push({
            ...binding.specifier,
            text: JSON.stringify(islandReferenceServerFile(hamur, binding.islands[0]!)),
          })
      }
      return edits.length ? applyEdits(source, edits) : undefined
    },
  }
}

/**
 * After the server build: one line for the islands whose server bundle holds their keys, not their code, and under `--debug`
 * one line per island that keeps its code for a use the build could not read.
 */
export function reportIslandOnly(hamur: HamurContext): void {
  const state = states.get(hamur)
  if (!state) return
  const log = buildLogger("hamur")
  const islands = hamur.islands ?? []
  const shown = (file: string) => shownPath(hamur.options.rootDir, file)
  let count = 0
  let bytes = 0
  for (const island of islands) {
    const importers = state.kept.get(island.key)
    if (!importers?.size) {
      if (!state.referenced.has(island.key)) continue
      count++
      bytes += statSync(island.file, { throwIfNoEntry: false })?.size ?? 0
      continue
    }
    const byFile = state.reasons.get(island.key) ?? new Map<string, string | null>()
    if ([...byFile.values()].includes(null)) continue
    const reasons = [...byFile.values()].filter((reason) => reason !== null)
    for (const importer of importers) {
      if (!isAbsolute(importer) || byFile.has(importer)) continue
      reasons.push(
        state.read.has(importer)
          ? `${shown(importer)} imports it other than by a default import`
          : importer.split(sep).includes("node_modules")
            ? `${shown(importer)} is in node_modules, which the build does not read`
            : `${shown(importer)} is not read: the build reads the uses of islands in script, .vue and .svelte files only`,
      )
    }
    const [first] = reasons.toSorted()
    if (first) log.debug(`island ${island.name} keeps its server code: ${first}`)
  }
  if (count)
    log.info(
      `${count} of ${islands.length} islands render only in the browser: the server bundle holds their keys, not their code (${formatSize(bytes)} of source)`,
    )
}
