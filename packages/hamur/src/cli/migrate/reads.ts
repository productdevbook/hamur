import { existsSync, readFileSync, statSync } from "node:fs"
import { realpath } from "node:fs/promises"
import { join, posix, relative, sep } from "node:path"
import { pathFile, readDoor, type DoorEntry, type DoorReader } from "../../build/door.ts"
import { parseDefinitions } from "../../build/functions.ts"
import { applyEdits, closing, jsxOf, mask } from "../../build/source-scan.ts"
import { parsePagePath } from "../../router/pattern.ts"
import { pageEntriesOf } from "../../scan/page-entries.ts"
import { metaLiteralsOf, shellLiteralsOf, type MetaLiterals } from "../../scan/page-meta.ts"
import { accessRuleOf, createRouteRules, type RouteRuleTable } from "../../shared/route-rules.ts"
import { pageReadsOf, readFactsOf, type ReadFacts } from "../../scan/page-reads.ts"
import { buildPage, SCRIPT_FILE, SCRIPT_LOADERS, type Page } from "../../scan/pages.ts"
import { collect, lineAt, order, sourceFile, type Change, type FixPlan } from "./engine.ts"
import { kindOf, planLoad, type DoorHandler, type LoadKind, type LoadPlan, SIDE } from "./load-body.ts"
import {
  hidesContext,
  importsIn,
  isLoadFile,
  LeftError,
  parseLoadFile,
  usesOf,
  withContextPattern,
  type LoadFile,
} from "./load-file.ts"
import { globbedBy, GLOBS, hidesImports, isDoor, specifiersOf, type AppFiles } from "./load-kinds.ts"
import { editPage, hidesHook, hookCallsOf, libraryOf, styleOf, type PageEdit } from "./load-page.ts"
import { resolverOf } from "./load-resolve.ts"

/** Where the app keeps its files, each relative to its root, `""` for the root itself. */
export interface AppPlaces {
  srcDir: string
  serverDir: string
  pagesDirs: string[]
  layoutsDir: string
  /** The app is built to files, with no server that answers a handler. */
  static?: boolean
  /** The config was not read, so what stands before a page is not known. */
  unread?: boolean
  /** `app.scripts`; `false` for an app whose pages run no script. */
  scripts?: boolean
  hydrate?: "full" | "islands"
  rules?: RouteRuleTable
  /** The app may be served below a path: `redirect()` puts it before its target, and a rule does not. */
  based?: boolean
  caseSensitive?: boolean
  /** The source folder of each layer. */
  layers?: string[]
  /** The folders and files whose load files move. */
  roots: string[]
  skip: string[]
}

interface Row {
  path: string
  line: number
  kind: LoadKind
}

export interface ReadsPlan {
  changes: Change[]
  /** The load files that are gone. */
  moved: Row[]
  /** What was written and a person has to look at, at the file that holds it now. */
  review: Array<Row & { reason: string }>
  left: Array<Row & { reason: string }>
  /** The uses of a type that went with the load files. */
  types: Array<Omit<Row, "kind"> & { reason: string }>
}

/** The id the lines of this plan are printed under. */
export const READS_ID = "load-file"

const PAGE_EXTENSIONS = [".tsx", ".jsx", ".vue", ".svelte", ".ts", ".js", ".mts", ".mjs"]
const LOAD_SPECIFIER = /(["'`])([^"'`\n]*\.load(?:\.m?[jt]s)?)\1/g
const CONVENTION = /\.(?:error|not-found|pending|template|meta)$/
const FOLDER = /(?:^|\/)_meta\.m?[jt]s$/
const SHOWN_GUARDS = 3
const SHOWS = /\.(?:vue|svelte)$/
const VIEW = /\.(?:tsx|jsx|vue|svelte|css|scss|less)$/

interface Level {
  path: string
  kind: "page" | "layout"
  /** Its place below the pages or layouts folder, without the extension. */
  key: string
  dir: string
  /** The page or layout file. */
  file?: string
  route?: Page
}

const below = (dir: string, path: string): string | undefined =>
  dir === "" ? path : path.startsWith(`${dir}/`) ? path.slice(dir.length + 1) : undefined
const at = (dir: string, path: string): string => (dir === "" ? path : `${dir}/${path}`)
const withoutExtension = (path: string): string => path.slice(0, -posix.extname(path).length)

/** The params of a route path, each as `param()` spells it. */
export const spelled = (path: string): string[] =>
  parsePagePath(path).flatMap((segment) => {
    if (segment.kind === "static") return []
    if (segment.kind === "param") return [segment.name]
    if (segment.kind === "optional") return [`${segment.name}?`]
    if (segment.kind === "catchAll") return [`...${segment.name}`]
    if (segment.kind === "optionalCatchAll") return [`...${segment.name}?`]
    return segment.parts.flatMap((part) =>
      typeof part === "string" ? [] : [part.optional ? `${part.param}?` : part.param],
    )
  })

const pascalOf = (key: string): string =>
  key
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean)
    .map((part) => part[0]!.toUpperCase() + part.slice(1))
    .join("")

/** The names the door takes from the door of a layer or a module, as entries no file here holds. */
function foreignEntries(text: string, specifier: string): DoorEntry[] {
  const masked = mask(text, { jsx: false })
  return [...masked.matchAll(/(?<![\w$.])(?:export|import)\s*\{([^}]*)\}\s*from\s*(["'])/g)].flatMap((found) => {
    const from = found.index + found[0].length
    if (text.slice(from, masked.indexOf(found[2]!, from)) !== specifier) return []
    return found[1]!.split(",").flatMap((part) => {
      const name = part.trim().split(/\s+/)[0]
      return name ? [{ name, file: "", local: name, exported: name, owner: specifier, ownerName: name }] : []
    })
  })
}

/** The handlers of the door; a string when it cannot be read. */
export function readHandlers(dir: string, door: string, text: string | undefined): Map<string, DoorHandler> | string {
  const found = new Map<string, DoorHandler>()
  if (text === undefined) return found
  const shown = (path: string) => relative(dir, path).split(sep).join("/")
  const reader: DoorReader = {
    owner: "#server",
    shown,
    foreign: (specifier) => foreignEntries(text, specifier),
    file: (specifier, from) => {
      const base = join(from, "..", specifier)
      return existsSync(base) && statSync(base).isFile() ? base : (pathFile(base) ?? base)
    },
  }
  let entries: DoorEntry[]
  try {
    entries = readDoor(join(dir, door), reader)
  } catch (error) {
    return error instanceof Error ? error.message : String(error)
  }
  for (const { name, file, local, exported, owner } of entries) {
    if (file === "") {
      found.set(name, {
        file,
        exported,
        problem: `comes from ${owner}, whose code is not in this app; write its read by hand`,
      })
      continue
    }
    let problem: string | undefined
    try {
      const { method, verb, live, raw } = parseDefinitions(readFileSync(file, "utf8"), shown(file), [local])[0]!
      if (live) problem = "is a live handler, which is no read"
      else if (raw) problem = "answers a Response, which is no read"
      else if (method !== "GET")
        problem = `is a ${verb ?? method} handler, and a page reads GET handlers only; its method is part of its address, so change it by hand`
    } catch (error) {
      problem = `cannot be read: ${error instanceof Error ? error.message : String(error)}`
    }
    found.set(name, { file: shown(file), exported, ...(problem ? { problem } : {}) })
  }
  return found
}

function parses(path: string, text: string): string | undefined {
  try {
    new Bun.Transpiler({ loader: SCRIPT_LOADERS[SCRIPT_FILE.exec(path)?.[1] ?? "ts"] }).transformSync(text)
  } catch (error) {
    return error instanceof Error ? error.message : String(error)
  }
  return undefined
}

/** Reads the app in `dir` as text and plans the move of each load file to `reads`. `edited` holds the files another fix changes, as it leaves them. */
export async function planReads(
  root: string,
  places: AppPlaces,
  edited: ReadonlyMap<string, string> = new Map(),
): Promise<ReadsPlan> {
  // files of layers and packages are known by their real path
  const dir = await realpath(root).catch(() => root)
  const plan: ReadsPlan = { changes: [], moved: [], review: [], left: [], types: [] }
  const { files } = await collect(dir, {
    config: [],
    dirs: places.roots,
    skip: ["node_modules", "dist", ...places.skip],
  })
  const layered = await layersOf(dir, places, new Set(files))
  for (const [path, text] of layered)
    if (isLoadFile(path))
      plan.left.push({
        path,
        line: 1,
        kind: kindIn(path, text),
        reason: path.includes("node_modules/")
          ? "it is in the layer of a package, which has to move it"
          : "it is in a layer; run hamur upgrade --fix in the folder of the layer",
      })
  const texts = new Map<string, string>()
  for (const path of [...new Set(files)].sort(order))
    texts.set(path, edited.get(path) ?? (await Bun.file(join(dir, path)).text()))
  if (!files.some(isLoadFile)) {
    plan.types = goneTypesIn(texts)
    return plan
  }
  const app: AppFiles = {
    ...resolverOf(dir, places.srcDir, texts),
    door:
      ["index.ts", "index.mts", "index.js", "index.mjs"]
        .map((name) => at(places.serverDir, name))
        .find((path) => texts.has(path)) ?? at(places.serverDir, "index.ts"),
  }
  const outside = await outsideOf(app, dir, places, texts)
  const handlers = readHandlers(dir, app.door, texts.get(app.door))
  const now = new Map(texts)
  const levels = levelsOf(dir, places, texts)
  const world = worldOf(app, texts, levels, places, layered, outside)

  for (const level of levels) {
    const source = texts.get(level.path)!
    let kind: LoadKind = "constants"
    let text = source
    try {
      const file = parseLoadFile(level.path, source)
      kind = kindOf(app, file)
      const parsed = withContextPattern(file)
      text = parsed.source
      kind = kindOf(app, parsed)
      const row = { path: level.path, line: 1, kind }
      for (const [from, text] of outside)
        if (importsLoad(app, from, text, level.path)) throw new LeftError(`${from} imports it`)
      for (const [from, text] of [...now, ...outside, ...layered]) {
        if (from !== level.path && aliasedLoads(app, from, text).includes(level.path))
          throw new LeftError(`${from} imports it`)
        const specifier = from === level.path ? undefined : mayImportLoad(app, from, text, level.path)
        if (specifier) throw new LeftError(`${from} may import it as ${specifier}`)
      }
      const result = convert({ dir, places, app, now, handlers, world, level }, parsed)
      for (const [path, after] of result.texts) {
        if (after === undefined) now.delete(path)
        else now.set(path, after)
      }
      plan.moved.push(row)
      if (result.review.length) plan.review.push({ ...row, path: result.at, reason: result.review.join("; ") })
    } catch (error) {
      const left = error instanceof LeftError
      const message = error instanceof Error ? error.message : String(error)
      plan.left.push({
        path: level.path,
        line: left && error.at !== undefined ? lineAt(text)(error.at) : 1,
        kind,
        reason: left ? message : `the fix stopped on it, ${message}; move it by hand`,
      })
    }
  }

  const created: Change[] = []
  const changed: Change[] = []
  const removed: Change[] = []
  for (const [path, after] of now) {
    const before = texts.get(path)
    if (before === undefined) created.push({ path, to: path, after })
    else if (before !== after) changed.push({ path, to: path, before, after })
  }
  for (const [path, before] of texts)
    if (!now.has(path)) removed.push({ path, to: path, before, after: "", remove: true })
  const byPath = (a: Change, b: Change) => order(a.path, b.path)
  const isDoorFile = ({ path }: Change) => path === app.door
  const all = [...created.sort(byPath), ...changed.sort(byPath)]
  // A run that stops half way leaves pages whose handlers are there, so a second one finishes it.
  plan.changes = [
    ...created.filter((change) => !isDoorFile(change)),
    ...all.filter(isDoorFile),
    ...changed.filter((change) => !isDoorFile(change)),
    ...removed.sort(byPath),
  ]
  plan.left.sort((a, b) => order(a.path, b.path))
  plan.types = goneTypesIn(now)
  return plan
}

const GONE_TYPE = "LoaderData"

/** Each use of `LoaderData` of `hamur/app` outside the load files. Which handler gives its value is not in the text, so a person writes it. */
function goneTypesIn(texts: ReadonlyMap<string, string>): ReadsPlan["types"] {
  return [...texts].flatMap(([path, source]) => {
    if (isLoadFile(path) || !source.includes(GONE_TYPE)) return []
    const lineOf = lineAt(source)
    return sourceFile(path, source).code.flatMap(({ start, end, lang }) => {
      const text = source.slice(start, end)
      const masked = mask(text, { jsx: lang !== "ts" })
      return importsIn(text, masked).flatMap((statement) => {
        const local =
          statement.specifier === "hamur/app"
            ? statement.bindings.find(({ imported }) => imported === GONE_TYPE)?.local
            : undefined
        if (local === undefined) return []
        const uses = usesOf(masked, local).filter(({ index }) => index < statement.start || index >= statement.end)
        const lines = new Set(
          (uses.length ? uses : [{ index: statement.start }]).map(({ index }) => lineOf(start + index)),
        )
        return [...lines].map((line) => ({
          path,
          line,
          reason: `${GONE_TYPE} is gone; write Awaited<ReturnType<typeof handler>> with the handler of #server that gives the value`,
        }))
      })
    })
  })
}

function kindIn(path: string, text: string): LoadKind {
  try {
    return kindOf(
      {
        text: () => undefined,
        resolve: () => undefined,
        missing: () => false,
        places: () => [],
        matching: () => [],
        door: "",
      },
      parseLoadFile(path, text),
    )
  } catch {
    return "logic"
  }
}

/** The code of the layers, by its path from the app's root. */
async function layersOf(dir: string, places: AppPlaces, own: ReadonlySet<string>): Promise<Map<string, string>> {
  const texts = new Map<string, string>()
  for (const layer of places.layers ?? []) {
    const from = await realpath(layer).catch(() => undefined)
    if (!from) continue
    const { files } = await collect(from, { config: [], dirs: [""], skip: ["node_modules", "dist", ...places.skip] })
    for (const file of files) {
      const path = relative(dir, join(from, file)).split(sep).join("/")
      if (!own.has(path) && file !== "package.json") texts.set(path, await Bun.file(join(from, file)).text())
    }
  }
  return texts
}

const NAMES_DATA = /\.load|\b(?:useRouteData|injectRouteData|useMatches|injectMatches)\b|\.\s*glob\b/

/** The files of the app outside the folders read that name a load file, take the data of a level or add middleware. */
async function outsideOf(
  app: AppFiles,
  dir: string,
  places: AppPlaces,
  texts: ReadonlyMap<string, string>,
): Promise<Map<string, string>> {
  const { files } = await collect(dir, { config: [], dirs: [""], skip: ["node_modules", "dist", ...places.skip] })
  const found = new Map<string, string>()
  for (const path of files) {
    if (texts.has(path)) continue
    const text = await Bun.file(join(dir, path)).text()
    if (
      NAMES_DATA.test(text) ||
      aliasedLoads(app, path, text).length ||
      (text.includes("addRouteMiddleware") && !/\.(?:test|spec)\./.test(path))
    )
      found.set(path, text)
  }
  return found
}

const IMPORTED = /(?<![\w$.])(?:from|import(?:\s*\()?)\s*(["'`])([^"'`\n]+)\1/g

/** The load files `text` imports by an alias of `imports` or of `paths`, which need not say `.load`. */
const aliasedLoads = (app: AppFiles, from: string, text: string): string[] =>
  [...text.matchAll(IMPORTED)].flatMap(({ 2: specifier }) => {
    const path = /\.load(?:\.m?[jt]s)?$/.test(specifier!) ? undefined : app.resolve(from, specifier!)
    return path !== undefined && isLoadFile(path) ? [path] : []
  })

const importsLoad = (app: AppFiles, from: string, text: string, load: string): boolean =>
  [...text.matchAll(LOAD_SPECIFIER)].some((match) => app.resolve(from, match[2]!) === load)

/** A specifier no file was found for that may name the load file: its last part is the file's, or a part of it is computed. */
function mayImportLoad(app: AppFiles, from: string, text: string, load: string): string | undefined {
  if (!text.includes(".load") && !/\.\s*glob\b/.test(text)) return undefined
  const code = mask(text, { jsx: jsxOf(from), keepStrings: true })
  const name = withoutExtension(load)
  const named = [...code.matchAll(LOAD_SPECIFIER)].find(({ 2: specifier }) => {
    if (app.resolve(from, specifier!) !== undefined) return false
    const last = posix.basename(specifier!.replace(/\$\{[^}]*\}/g, "*")).replace(/\.m?[jt]s$/, "")
    return last.includes("*") ? globbed(last).match(posix.basename(name)) : last === posix.basename(name)
  })?.[2]
  if (named) return named
  const masked = mask(text, { jsx: jsxOf(from) })
  for (const { index, 0: call } of masked.matchAll(/import\s*\.\s*meta\s*\.\s*glob\s*(?:<[^()]*>)?\s*\(/g)) {
    const patterns = text
      .slice(index, closing(masked, index + call.length - 1) + 1)
      .matchAll(/(["'`])([^"'`]*\*[^"'`]*)\1/g)
    for (const { 2: pattern } of patterns)
      if (!pattern!.startsWith("!") && app.places(from, pattern!).some((place) => globbed(place).match(load)))
        return pattern
  }
  return undefined
}

/** A glob in which only `*` stands for something. */
const globbed = (pattern: string) => new Bun.Glob(pattern.replace(/[[\]{}?!]/g, "?"))

/** `fixes` and the plan of the load files as one: a file both change goes from what it was to what the second left. */
export function withReads(fixes: FixPlan, reads: ReadsPlan): FixPlan & { review: FixPlan["left"] } {
  const before = new Map(fixes.changes.map((change) => [change.path, change.before]))
  const again = new Set(reads.changes.map(({ path }) => path))
  const listed = (rows: ReadsPlan["types"]) =>
    rows.map(({ path, line, reason }) => ({ path, line, id: READS_ID, reason }))
  const files = reads.changes.length
  return {
    changes: [
      ...fixes.changes.filter(({ path }) => !again.has(path)),
      ...reads.changes.map((change) =>
        before.has(change.path) ? { ...change, before: before.get(change.path) } : change,
      ),
    ],
    fixed: [...fixes.fixed, ...(reads.moved.length ? [{ id: READS_ID, uses: reads.moved.length, files }] : [])],
    left: [...fixes.left, ...listed(reads.left), ...listed(reads.types)].sort(
      (a, b) => order(a.path, b.path) || a.line - b.line || order(a.id, b.id),
    ),
    review: listed(reads.review).sort((a, b) => order(a.path, b.path)),
  }
}

function levelsOf(dir: string, places: AppPlaces, texts: ReadonlyMap<string, string>): Level[] {
  return [...texts.keys()].filter(isLoadFile).map((path): Level => {
    const base = path.replace(/\.load\.m?[jt]s$/, "")
    const file =
      PAGE_EXTENSIONS.map((extension) => base + extension).find((candidate) => texts.has(candidate)) ??
      [`${base}.md`, `${base}.mdx`].find((candidate) => existsSync(join(dir, candidate)))
    for (const pagesDir of places.pagesDirs) {
      const key = below(pagesDir, base)
      if (key === undefined) continue
      let route: Page | undefined
      if (file)
        try {
          route = buildPage(below(pagesDir, file)!, posix.extname(file), join(dir, pagesDir))
        } catch {
          route = undefined
        }
      return { path, kind: "page", key, dir: pagesDir, ...(file ? { file } : {}), ...(route ? { route } : {}) }
    }
    return {
      path,
      kind: "layout",
      key: below(places.layoutsDir, base) ?? "",
      dir: places.layoutsDir,
      ...(file ? { file } : {}),
    }
  })
}

/** The app's files the file imports, by name or by a pattern. */
function takenBy(app: AppFiles, path: string): Array<string | undefined> {
  const source = app.text(path)!
  return [
    ...specifiersOf(path, source).map((specifier) => app.resolve(path, specifier)),
    ...(globbedBy(app, path, source) ?? []),
  ]
}

/** An import no file was found for, as a reason ends: a path may be that of a file a build writes. */
const lostText = (specifier: string, other = "which this fix cannot find"): string =>
  `${specifier}, ${/^\.{1,2}\//.test(specifier) ? "which is not there; if a build or a script writes it, run that first" : other}`

/** What the rest of the app does with the data of the load files. */
interface World {
  /** A load file whose data other code takes, with the reason. */
  pinned: Map<string, string>
  /** Whether the file's hook reads the data of the page it stands in. */
  reads(path: string): boolean
  /** Why a page that shows the file keeps its load: it takes the data, or imports, in a form this fix does not read. */
  hidden(path: string): string | undefined
  /** The files that add middleware to every route. */
  adders: string[]
  files: ReadonlyMap<string, string>
  reach(path: string): Set<string>
  /** `from` alone imports `path` of all it reaches, by name, and no name it takes reads the data of the page. */
  spares(from: string, path: string): boolean
}

function worldOf(
  app: AppFiles,
  texts: ReadonlyMap<string, string>,
  levels: Level[],
  places: AppPlaces,
  layered: ReadonlyMap<string, string>,
  outside: ReadonlyMap<string, string>,
): World {
  const pinned = new Map<string, string>()
  const pin = (level: Level, reason: string) => {
    if (!pinned.has(level.path)) pinned.set(level.path, reason)
  }
  const pages = new Set(levels.flatMap(({ file }) => file ?? []))
  const layoutOf = (level: Level): string | false | null | undefined => {
    if (!level.file) return null
    try {
      return readFactsOf(level.file, texts.get(level.file)!, level.file).meta.layout
    } catch {
      return null
    }
  }
  const read = (path: string, source: string) => {
    if (isLoadFile(path)) {
      const child = levels.find((level) => level.path === path)
      if (!child || !takesParent(path, source)) return
      for (const level of levels)
        if (
          level !== child &&
          (level.kind === "layout" || (child.kind === "page" && child.key.startsWith(`${level.key}/`)))
        )
          pin(level, `${path} takes its data with parent()`)
      return
    }
    if (!/\b(?:useRouteData|injectRouteData|useMatches|injectMatches)\b/.test(source)) return
    const file = sourceFile(path, source)
    const masked = file.masked
    if (hidesMatches(path, source))
      for (const level of levels)
        pin(level, `${path} names useRouteData or useMatches in a form this fix does not read`)
    for (const found of masked.matchAll(
      /(?<![\w$.])(?:useRouteData|injectRouteData)\s*(?:<[^()]*>)?\s*\(\s*(["'])?/g,
    )) {
      const from = found.index + found[0].length
      const name = found[1] ? source.slice(from, masked.indexOf(found[1], from)) : undefined
      for (const level of levels)
        if (name === undefined || (level.route?.name ?? level.key) === name || level.key === name)
          pin(level, `${path} reads its data with useRouteData`)
    }
    if (
      /(?<![\w$.])(?:useMatches|injectMatches)\s*(?:<[^()]*>)?\s*\(/.test(masked) &&
      /(?<![\w$])data(?![\w$])/.test(source)
    ) {
      const layout = below(places.layoutsDir, path)
      const own = layout === undefined ? undefined : withoutExtension(layout)
      for (const level of levels) {
        const used =
          own === undefined ? null : level.kind === "layout" ? (level.key === own ? null : false) : layoutOf(level)
        if (used === null || (used ?? "default") === own) pin(level, `${path} reads its data with useMatches`)
      }
    }
  }
  for (const [path, source] of [...texts, ...outside]) {
    if (outside.has(path) && TEST.test(path)) continue
    try {
      read(path, source)
    } catch {
      for (const level of levels) pin(level, `${path}, which may read its data, cannot be read`)
    }
  }
  for (const [path, source] of layered)
    if (
      isLoadFile(path)
        ? takesParent(path, source)
        : /\b(?:useRouteData|injectRouteData)\b/.test(source) ||
          (/\b(?:useMatches|injectMatches)\b/.test(source) && /\bdata\b/.test(source))
    )
      for (const level of levels) pin(level, `${path}, of a layer, may read its data`)
  const adders = [...texts, ...layered, ...outside].flatMap(([path, source]) =>
    /\baddRouteMiddleware\b/.test(source) && !isFree(app, path, source) ? [path] : [],
  )
  const reached = new Map<string, Set<string>>()
  const reach = (path: string): Set<string> => {
    const known = reached.get(path)
    if (known) return known
    const seen = new Set<string>()
    const queue = [path]
    for (let from = queue.pop(); from !== undefined; from = queue.pop())
      for (const target of takenBy(app, from)) {
        if (target === undefined || seen.has(target) || target === app.door || pages.has(target)) continue
        seen.add(target)
        queue.push(target)
      }
    reached.set(path, seen)
    return seen
  }
  const hooks = new Map<string, { reads: boolean; hidden?: string }>()
  const hookOf = (path: string) => {
    let found = hooks.get(path)
    if (!found) hooks.set(path, (found = scanHook(app, path)))
    return found
  }
  return {
    pinned,
    reads: (path) => hookOf(path).reads,
    hidden: (path) => hookOf(path).hidden,
    adders,
    files: texts,
    reach,
    spares: (from, path) => {
      const names = namesTaken(app, from, path)
      return (
        names !== undefined &&
        [...reach(from)].every((other) => !takenBy(app, other).includes(path)) &&
        !readsUnder(path, app.text(path)!, names)
      )
    },
  }
}

/** The names `from` takes of the script `path`; `undefined` when it takes them in another form than by name. */
function namesTaken(app: AppFiles, from: string, path: string): Set<string> | undefined {
  const names = new Set<string>()
  let statements = 0
  for (const { start, end, lang } of sourceFile(from, app.text(from)!).code) {
    const text = app.text(from)!.slice(start, end)
    const masked = mask(text, { jsx: lang !== "ts" })
    for (const { specifier, bindings, typeOnly } of importsIn(text, masked)) {
      if (typeOnly || app.resolve(from, specifier) !== path) continue
      statements++
      if (!bindings.length || bindings.some(({ imported }) => imported === "*")) return undefined
      for (const { imported } of bindings) names.add(imported)
    }
    for (const found of masked.matchAll(/(?<![\w$.])export\s*\{([^}]*)\}\s*from\s*(["'])/g)) {
      const quote = found.index + found[0].length
      if (app.resolve(from, text.slice(quote, masked.indexOf(found[2]!, quote))) !== path) continue
      statements++
      for (const part of found[1]!.split(",")) {
        const name = part
          .trim()
          .replace(/^type\s+/, "")
          .split(/\s+/)[0]
        if (name) names.add(name)
      }
    }
  }
  return takenBy(app, from).filter((target) => target === path).length === statements ? names : undefined
}

/** Whether the script still calls the data hook once the exports outside `names` are gone; `true` when it cannot be told. */
function readsUnder(path: string, source: string, names: ReadonlySet<string>): boolean {
  const loader = SCRIPT_LOADERS[SCRIPT_FILE.exec(path)?.[1] ?? ""]
  if (!loader) return true
  try {
    // A default export may be used in the file under a name of its own, so it stays.
    const gone = new Bun.Transpiler({ loader })
      .scan(source)
      .exports.filter((name) => name !== "default" && !names.has(name))
    const left = new Bun.Transpiler({ loader, exports: { eliminate: gone }, trimUnusedImports: true }).transformSync(
      source,
    )
    const masked = mask(left, { jsx: false })
    return (
      hidesHook("left.js", left) ||
      hookCallsOf("left.js", left).length > 0 ||
      gone.some((name) => usesOf(masked, name).length > 0)
    )
  } catch {
    return true
  }
}

const TEST = /\.(?:test|spec)\.|(?:^|\/)(?:tests?|__tests__)\//

const takesParent = (path: string, source: string): boolean => {
  if (/(?<![\w$])parent(?![\w$])/.test(mask(source, { jsx: false }))) return true
  try {
    return hidesContext(parseLoadFile(path, source))
  } catch {
    return true
  }
}

const MATCHES = ["useRouteData", "injectRouteData", "useMatches", "injectMatches"]

/** Whether the file names one of the hooks that read another level in a form other than a call of the adapter's own. */
function hidesMatches(path: string, source: string): boolean {
  const { code } = sourceFile(path, source)
  return code.some(({ start, end, lang }) => {
    const text = source.slice(start, end)
    let masked = mask(text, { jsx: lang !== "ts" })
    for (const statement of importsIn(text, masked)) {
      const own = statement.bindings.filter(({ imported }) => MATCHES.includes(imported))
      if (own.some(({ imported, local }) => imported !== local)) return true
      if (own.length && !statement.specifier.startsWith("@hamur/adapter-")) return true
      masked =
        masked.slice(0, statement.start) + " ".repeat(statement.end - statement.start) + masked.slice(statement.end)
    }
    return [...masked.matchAll(new RegExp(`(?<![\\w$])(?:${MATCHES.join("|")})(?![\\w$])`, "g"))].some(
      ({ index, 0: name }) => {
        const before = masked.slice(0, index)
        if (/\.\s*$/.test(before) || !/^\s*[<(]/.test(masked.slice(index + name.length))) return true
        return (
          name.endsWith("Matches") &&
          /(?:return|=>)\s*$/.test(before) &&
          !/^\s*(?:<[^()]*>)?\s*\(\s*\)\s*\??\./.test(masked.slice(index + name.length))
        )
      },
    )
  })
}

function scanHook(app: AppFiles, path: string): { reads: boolean; hidden?: string } {
  const source = app.text(path)
  if (source === undefined) return { reads: false, hidden: `${path} cannot be read` }
  try {
    const lost = specifiersOf(path, source).find((specifier) => app.missing(path, specifier))
    const hidden =
      lost !== undefined
        ? `${path} imports ${lostText(lost)}`
        : hidesImports(app, path, source)
          ? `${path} imports a file by a name this fix cannot read`
          : hidesHook(path, source) ||
              (!SHOWS.test(path) && !SCRIPT_FILE.test(path) && /\b(?:useData|injectData)\b/.test(source))
            ? `${path} names useData in a form this fix does not rewrite; call the hook of the adapter by its name`
            : undefined
    return { reads: hookCallsOf(path, source).length > 0, ...(hidden ? { hidden } : {}) }
  } catch {
    return { reads: false, hidden: `${path} cannot be read` }
  }
}

const FREE = /\breadsWait\s*:\s*false\b/

/** Whether each middleware the file adds says that the reads of a page need not wait for it. */
function isFree(app: AppFiles, path: string, source: string): boolean {
  const masked = mask(source, { jsx: false })
  return [...masked.matchAll(/(?<![\w$.])addRouteMiddleware\s*\(/g)].every(({ index, 0: text }) => {
    const open = index + text.length - 1
    const call = source.slice(open, closing(masked, open))
    if (FREE.test(call)) return true
    const target = /(["'`])(\.{1,2}\/[^"'`]+)\1/.exec(call)?.[2]
    const file = target === undefined ? undefined : app.resolve(path, target)
    return file !== undefined && FREE.test(app.text(file)!)
  })
}

/** The pages and the `_meta` files a page takes keys from, outermost first. */
const chainOf = (files: Iterable<string>, dir: string, key: string): string[] =>
  [...files]
    .filter((path) => {
      const own = below(dir, path)
      if (own === undefined || isLoadFile(path)) return false
      if (FOLDER.test(path)) {
        const folder = posix.dirname(own)
        return folder === "." || key.startsWith(`${folder}/`)
      }
      return key.startsWith(`${withoutExtension(own)}/`)
    })
    .sort((a, b) => a.split("/").length - b.split("/").length)

const ALONE =
  "its load ran on the server alone, and a handler of its body would have an address anyone can call; write it by hand"
const MAYBE_ALONE =
  "its page may run no script, as the meta of the page or of one above is no plain literal, so an address of a handler may be new; write it by hand"
const ALONE_LAYOUT = "no page around it hands its load to the browser, and a read of a layout does; write it by hand"

/** Why the load of the page at `path` never ran in a browser, or may not have; `undefined` when it did. */
function ranAlone(
  places: AppPlaces,
  files: ReadonlyMap<string, string>,
  dir: string,
  path: string,
): string | undefined {
  if (places.scripts === false) return ALONE
  const text = files.get(path)!
  const key = withoutExtension(below(dir, path)!)
  const chain = [...chainOf(files.keys(), dir, key), path]
  let scripts: unknown
  let hydrate = places.hydrate ?? "full"
  for (const file of chain) {
    const source = files.get(file)!
    const shell = scanned(() => shellLiteralsOf(file, source, file), file)
    if (shell.open || shell.scripts !== undefined) scripts = shell.scripts ?? null
    if (FOLDER.test(file)) continue
    const literals = scanned(() => metaLiteralsOf(file, source, file, routeOf(dir, file)?.pathless), file)
    if (literals.rules?.scripts === false) return ALONE
    hydrate = literals.hydrate ?? hydrate
  }
  if (scripts !== undefined && scripts !== true) return scripts === null ? MAYBE_ALONE : ALONE
  const { serverOnly, alias = [] } = scanned(() => metaLiteralsOf(path, text, path), path)
  if (hydrate === "islands" || serverOnly) return ALONE
  const route = routeOf(dir, path)
  // a rule with a condition holds for some requests, which is enough
  const rules = Object.entries(places.rules ?? {}).flatMap(([pattern, rule]): Array<[string, { scripts: false }]> =>
    [rule].flat().some((entry) => entry.scripts === false) ? [[pattern, { scripts: false }]] : [],
  )
  const { match } = createRouteRules(Object.fromEntries(rules), places.caseSensitive ?? false)
  return route && [route.path, ...alias].some((each) => match(each).rule.scripts === false) ? ALONE : undefined
}

function routeOf(dir: string, path: string): Page | undefined {
  try {
    return buildPage(below(dir, path)!, posix.extname(path), dir)
  } catch {
    return undefined
  }
}

const isPage = (path: string): boolean =>
  PAGE_EXTENSIONS.includes(posix.extname(path)) &&
  !isLoadFile(path) &&
  !CONVENTION.test(withoutExtension(path)) &&
  !posix.basename(path).startsWith("_")

/** Whether no page the layout may stand around runs a script. */
function layoutAlone(places: AppPlaces, files: ReadonlyMap<string, string>, name: string): boolean {
  if (places.scripts === false) return true
  const pages = places.pagesDirs.flatMap((dir) =>
    [...files.keys()].flatMap((path) => (below(dir, path) !== undefined && isPage(path) ? [{ dir, path }] : [])),
  )
  const layoutOf = ({ dir, path }: (typeof pages)[number]) =>
    [...chainOf(files.keys(), dir, withoutExtension(below(dir, path)!)), path]
      .map((file) => scanned(() => readFactsOf(file, files.get(file)!, file), file).meta.layout)
      .findLast((layout) => layout !== undefined)
  const mine = pages.filter((page) => {
    const layout = layoutOf(page)
    return layout === null || (layout ?? "default") === name
  })
  const around = mine.length ? mine : pages
  return around.length > 0 && around.every(({ dir, path }) => ranAlone(places, files, dir, path) !== undefined)
}

/** What ran or stood before the load and does not before the address of a handler, a sentence each. */
function guardsOf(places: AppPlaces, world: World, level: Level): string[] {
  const { files } = world
  const chain =
    level.kind === "page"
      ? [...chainOf(files.keys(), level.dir, level.key), level.file!]
      : [...files.keys()].filter((path) =>
          places.pagesDirs.some(
            (dir) => below(dir, path) !== undefined && !isLoadFile(path) && (isPage(path) || FOLDER.test(path)),
          ),
        )
  const from = [
    ...chain.filter((path) => scanned(() => readFactsOf(path, files.get(path)!, path), path).middleware),
    ...world.adders,
  ]
  const shown =
    from.length > SHOWN_GUARDS
      ? `${from.slice(0, SHOWN_GUARDS).join(", ")} and ${from.length - SHOWN_GUARDS} more`
      : from.join(", ")
  const rules = places.rules ?? {}
  const own =
    level.kind === "page"
      ? chain.flatMap((path) => {
          if (FOLDER.test(path)) return []
          const found = scanned(() => metaLiteralsOf(path, files.get(path)!, path), path).rules
          return found?.basicAuth ? ["basicAuth"] : found?.ipRestriction ? ["ipRestriction"] : []
        })
      : []
  const paths = level.route
    ? [
        level.route.path,
        ...(scanned(() => metaLiteralsOf(level.file!, files.get(level.file!)!, level.file!), level.file!).alias ?? []),
      ]
    : []
  const access = paths.map((path) => accessRuleOf(rules, places.caseSensitive ?? false)(path)).find((each) => each)
  const key = access?.key ?? own[0]
  return [
    ...(from.length ? [`the route middleware of ${shown} does not run`] : []),
    ...(key ? [`the rule ${key}${access ? ` of ${access.pattern}` : ""} does not hold`] : []),
  ]
}

interface Convert {
  dir: string
  places: AppPlaces
  app: AppFiles
  now: ReadonlyMap<string, string>
  handlers: ReadonlyMap<string, DoorHandler> | string
  world: World
  level: Level
}

interface Converted {
  /** Each file as the move leaves it; `undefined` for one it deletes. */
  texts: Map<string, string | undefined>
  at: string
  review: string[]
}

/** Why a load file beside a Markdown page stays, for each part of it that has a place elsewhere. */
function markdownReason(page: string, { statements }: LoadFile): string {
  const has = (name: string) => statements.some((entry) => entry.exported && entry.name === name)
  const entries = has("entries")
  return [
    ...(has("load") || !entries
      ? ["a Markdown page has no reads; call useAsyncData in a component the page shows"]
      : []),
    ...(entries
      ? [
          page.endsWith(".mdx")
            ? "its entries go in the page: export const entries"
            : "a .md page cannot list its paths: rename it to .mdx and export entries there",
        ]
      : []),
  ].join("; ")
}

function convert({ dir, places, app, now, handlers, world, level }: Convert, file: LoadFile): Converted {
  const { path } = level
  if (!level.file) throw new LeftError("no page or layout stands beside it")
  if (level.kind === "layout" && below(places.layoutsDir, path) === undefined)
    throw new LeftError("it is in neither the pages nor the layouts folder")
  if (/\.mdx?$/.test(level.file)) throw new LeftError(markdownReason(level.file, file))
  if (typeof handlers === "string" && file.imports.some(({ specifier }) => isDoor(app, path, specifier)))
    throw new LeftError(`${app.door} cannot be read: ${handlers}`)
  const pinned = world.pinned.get(path)
  if (pinned) throw new LeftError(pinned)

  const page = now.get(level.file)!
  const facts = scanned(() => readFactsOf(level.file!, page, level.file!), "the page")
  const meta: MetaLiterals =
    level.kind === "page"
      ? scanned(() => metaLiteralsOf(level.file!, page, level.file!, level.route?.pathless), "the page")
      : {}
  checkReaders(places, world, level)
  const lost = specifiersOf(path, file.source).find((specifier) => app.missing(path, specifier))
  if (lost !== undefined) throw new LeftError(`it imports ${lostText(lost)}`)

  const target = `${at(places.serverDir, level.kind === "page" ? "pages" : "layouts")}/${level.key}${posix.extname(path).replace("m", "")}`
  const pascal = level.kind === "layout" ? `Layout${pascalOf(level.key)}` : pascalOf(level.key)
  const above = level.kind === "page" ? chainOf(now.keys(), level.dir, level.key) : []
  const alone =
    level.kind === "page"
      ? ranAlone(places, world.files, level.dir, level.file)
      : layoutAlone(places, world.files, level.key)
        ? ALONE
        : undefined
  if (level.kind === "page" && !level.route) throw new LeftError("the path of its page cannot be read")
  if (alone && level.kind === "layout" && places.scripts !== false) throw new LeftError(ALONE_LAYOUT)
  const noHandler = places.static
    ? "the app has no server to answer a handler; write what the load does in the component"
    : places.unread
      ? "the config was not read, so what stands before a handler of it is not known; write it by hand"
      : alone
  const guards = guardsOf(places, world, level)
  const door = typeof handlers === "string" ? new Map<string, DoorHandler>() : handlers
  const plan = planLoad(file, {
    files: app,
    door,
    ...(level.route ? { params: spelled(level.route.path) } : {}),
    ...limitsOf(now, places, level, facts, meta, above),
    ...(noHandler ? { noHandler } : {}),
    ...(guards.length ? { guards: guards.join(" and ") } : {}),
    pascal,
    target,
  })
  const texts = new Map<string, string | undefined>()
  if (plan.server) {
    const there = now.get(target) ?? (existsSync(join(dir, target)) ? "" : undefined)
    if (there !== undefined && there !== plan.server.text) throw new LeftError(`${target} is there already`)
    checkReached(app, world, file, plan)
    const problem = parses(target, plan.server.text)
    if (problem !== undefined) throw new LeftError(`its handler would not parse: ${problem}`)
    texts.set(target, plan.server.text)
    texts.set(app.door, withDoorLine(now.get(app.door), app.door, target, plan.server, handlers))
  }
  const edit: PageEdit = {
    reads: plan.reads,
    shape: plan.shape,
    ...(plan.entries ? { entries: plan.entries } : {}),
    meta: [
      ...(plan.dynamicParams === undefined
        ? []
        : [{ key: "dynamicParams", text: `dynamicParams: ${plan.dynamicParams}` }]),
      ...(plan.redirect === undefined ? [] : [{ key: "redirect", text: plan.redirect }]),
    ],
  }
  const done = isWritten(level.file, page, edit, file.source)
  if (!done && !world.reads(level.file) && takesData(level.file, page))
    throw new LeftError("the page takes data without the hook of its adapter; write its reads by hand")
  if (!done && plan.redirect !== undefined && meta.redirect) throw new LeftError("the page has a meta.redirect already")
  const written = done ? page : editPage(level.file, page, edit, file.source)
  texts.set(level.file, written)
  texts.set(path, undefined)
  followTypes(app, now, texts, level, target, plan)
  checkWritten(level, texts.get(level.file)!, plan)
  return { texts, at: plan.server ? target : level.file, review: plan.review }
}

function scanned<T>(read: () => T, what: string): T {
  try {
    return read()
  } catch (error) {
    throw new LeftError(`${what} cannot be read: ${error instanceof Error ? error.message : String(error)}`)
  }
}

/** Whether a run that stopped before it deleted the load file wrote the page: it holds what `edit` would write, and its hook takes the reads. */
function isWritten(path: string, page: string, edit: PageEdit, like: string): boolean {
  if (hookCallsOf(path, page).length) return false
  const factsOf = (text: string) => {
    const { dynamicParams, redirect } = metaLiteralsOf(path, text, path)
    const entries = pageEntriesOf(path, text, path)
    return JSON.stringify([
      Object.entries(pageReadsOf(path, text, path) ?? {}).map(([name, { fn, input, lazy }]) => [name, fn, input, lazy]),
      entries && { ...entries, at: undefined },
      edit.meta.some(({ key }) => key === "dynamicParams") && dynamicParams,
      edit.meta.some(({ key }) => key === "redirect") && redirect,
    ])
  }
  try {
    return factsOf(page) === factsOf(editPage(path, "", edit, like))
  } catch {
    return false
  }
}

/** Whether a route rule may stand on the path: it has no segment that mixes text and a param. */
function takesRule(path: string): boolean {
  try {
    return parsePagePath(path).every(({ kind }) => kind !== "mixed")
  } catch {
    return false
  }
}

function limitsOf(
  now: ReadonlyMap<string, string>,
  places: AppPlaces,
  level: Level,
  facts: ReadFacts,
  meta: MetaLiterals,
  above: string[],
): { noParams?: string; noQuery?: string; noRedirect?: string } {
  if (level.kind === "layout") return { noRedirect: "it is a layout" }
  const waits = new Set(facts.waits)
  let path = meta.path !== undefined
  let middleware = facts.middleware === true
  for (const file of above) {
    const text = now.get(file)!
    const own = scanned(() => readFactsOf(file, text, file), file)
    for (const wait of own.waits) waits.add(wait)
    path ||=
      scanned(() => metaLiteralsOf(file, text, file), file).path !== undefined ||
      /\bpath\s*:/.test(/export\s+const\s+meta[\s\S]*?\n\}/.exec(text)?.[0] ?? "")
    middleware ||= own.middleware === true
  }
  const mixed = [level.route?.path, meta.path, ...(meta.alias ?? [])].some(
    (own) => own !== undefined && !takesRule(own),
  )
  const typed =
    waits.has("search") || [...now.keys()].some((file) => /^search\.[mc]?[jt]s$/.test(below(places.srcDir, file) ?? ""))
  const noParams = path
    ? "meta.path sets the path of the page, so its params are not those of the file name"
    : waits.has("params") || level.route?.matchers
      ? "a schema or a matcher converts the params of the page; type the input of its handler by hand"
      : undefined
  const { route } = level
  const children = [...now.keys()].some((file) => below(level.dir, file)?.startsWith(`${level.key}/`))
  const noRedirect =
    middleware ||
    meta.rules ||
    route?.pathless ||
    route?.slot ||
    route?.intercept ||
    children ||
    hookCallsOf(level.file!, now.get(level.file!)!).length
      ? "the page does more than redirect"
      : places.based || places.unread
        ? "a rule does not put the path the app is served below before its target"
        : mixed
          ? "a segment of its path mixes text and a param, which no rule takes"
          : undefined
  return {
    ...(noParams ? { noParams } : {}),
    ...(typed
      ? { noQuery: "a search schema converts the query of the page; type the input of its handler by hand" }
      : {}),
    ...(noRedirect ? { noRedirect } : {}),
  }
}

/** Whether the component of a page takes, or may take, anything as a prop. */
function takesData(path: string, source: string): boolean {
  const { masked } = sourceFile(path, source)
  if (
    /\(\s*\{[^{}()]*(?<![\w$.])data(?![\w$])[^{}()]*\}|(?<![\w$.])props\s*\.\s*data(?![\w$])/.test(masked) ||
    /(?<![\w$.])data(?![\w$])[^;\n]*=\s*(?:\$props|defineProps)/.test(masked)
  )
    return true
  // the adapters of Hamur hand a page nothing but its params, and those only when its meta asks for them
  if (libraryOf(path, source) || /(?<![\w$.])props\s*:\s*true(?![\w$])/.test(masked)) return false
  if (
    /(?<![\w$.])(?:\$props|defineProps|\$\$props|\$\$restProps|export\s+let|props\s*:|@?[iI]nput\s*[.<(])/.test(masked)
  )
    return true
  const found = /(?<![\w$.])export\s+default(?![\w$])\s*/.exec(masked)
  if (!found) return !SHOWS.test(path)
  let text = masked.slice(found.index + found[0].length)
  const name = /^([\w$]+)\s*;?\s*(?:\n|$)/.exec(text)?.[1]?.replaceAll("$", "\\$")
  if (name) {
    const at = new RegExp(`(?<![\\w$.])(?:function|class|const|let)\\s+${name}(?![\\w$])`).exec(masked)
    if (!at) return true
    text = masked.slice(at.index)
  }
  if (/^(?:abstract\s+)?class(?![\w$])/.test(text)) return false
  if (text.startsWith("{")) return /(?<![\w$.])setup\s*\(\s*[^\s)]/.test(text)
  const params = /(?:\(([^()]*)\)\s*(?::[^={]*)?(?:=>|\{)|(?<![\w$.])([\w$]+)\s*=>)/.exec(text)
  return !params || (params[1] ?? params[2]!).trim() !== ""
}

/** A file the page shows, or one that stands around it or in its place, that reads the data of the page without naming it. */
function checkReaders(places: AppPlaces, world: World, level: Level): void {
  const own = level.file!
  const base = withoutExtension(own)
  const beside = [...world.files.keys()].filter((path) => {
    if (isLoadFile(path)) return false
    const name = withoutExtension(path)
    if (CONVENTION.test(name) && name.replace(CONVENTION, "") === base) return true
    if (level.kind === "page" && posix.basename(path).startsWith("_") && !FOLDER.test(path)) {
      const folder = below(level.dir, posix.dirname(path) + "/")
      return folder !== undefined && level.key.startsWith(folder)
    }
    const shell = below(places.srcDir, path)
    return shell !== undefined && shell.startsWith("plugins/")
  })
  const spared = (root: string, path: string) =>
    world.reads(path) && world.hidden(path) === undefined && world.spares(root, path)
  const from = new Map<string, string>()
  for (const root of [own, ...beside])
    for (const path of [root, ...world.reach(root)])
      if (!from.has(path) && (root === own || path === root || !spared(root, path))) from.set(path, root)
  const shown = [...from.keys()]
  const hidden = shown.map((path) => world.hidden(path)).find((reason) => reason !== undefined)
  if (hidden) throw new LeftError(hidden)
  const other = shown.find((path) => path !== own && world.reads(path))
  if (!other) return
  const root = from.get(other)!
  const brought = root === own || root === other ? "" : `, which ${root} brings to the page,`
  throw new LeftError(`${other}${brought} reads its data too; hand it on as a prop, or write its reads by hand`)
}

/** The app's code that moves to the server with the load has to be free of views and of a branch on the side it runs. */
function checkReached(app: AppFiles, world: World, file: LoadFile, plan: LoadPlan): void {
  const server = plan.server!.text
  const masked = mask(server, { jsx: false })
  const check = (target: string) => {
    for (const path of [target, ...world.reach(target)]) {
      if (VIEW.test(path) || (!SCRIPT_FILE.test(path) && !path.endsWith(".json")))
        throw new LeftError(`it reaches ${path}, which is no code for a handler`)
      const lost = specifiersOf(path, app.text(path)!).find((specifier) => app.missing(path, specifier))
      if (lost !== undefined)
        throw new LeftError(`it reaches ${path}, which imports ${lostText(lost, "a file this fix cannot find")}`)
      if (hidesImports(app, path, app.text(path)!))
        throw new LeftError(`it reaches ${path}, which imports a file by a name this fix cannot read`)
      const code = mask(app.text(path)!, { jsx: false })
      if (SIDE.test(code))
        throw new LeftError(`it reaches ${path}, which does one thing on the server and another in the browser`)
    }
  }
  const globs = [...masked.matchAll(GLOBS)].map(({ index }) =>
    server.slice(index, closing(masked, masked.indexOf("(", index))),
  )
  if (globs.length) {
    const before = globbedBy(app, file.path, file.source)
    if (!before) throw new LeftError("it finds files with import.meta.glob in a form this fix cannot read")
    if (globs.some((call) => /(["'`])!?\.{1,2}\//.test(call)))
      throw new LeftError(
        "it finds files with import.meta.glob from its own folder; write the pattern with a key of the imports of package.json",
      )
    before.forEach(check)
  }
  for (const { specifier, bindings, typeOnly } of file.imports) {
    const target = app.resolve(file.path, specifier)
    if (typeOnly || target === undefined || target === app.door) continue
    if (
      !bindings.some(
        (binding) =>
          !binding.typeOnly && new RegExp(`(?<![\\w$.])${binding.local.replaceAll("$", "\\$")}(?![\\w$])`).test(masked),
      )
    )
      continue
    check(target)
  }
}

function withDoorLine(
  text: string | undefined,
  door: string,
  target: string,
  server: { text: string; names: string[] },
  handlers: ReadonlyMap<string, DoorHandler> | string,
): string {
  if (typeof handlers === "string") throw new LeftError(`${door} cannot be read: ${handlers}`)
  const { names, text: like } = server
  const source = text ?? ""
  const masked = mask(source, { jsx: false })
  if (names.every((name) => handlers.get(name)?.file === target)) return source
  const taken = names.find((name) => handlers.has(name) || new RegExp(`(?<![\\w$.])${name}(?![\\w$])`).test(masked))
  if (taken) throw new LeftError(`the door has a ${taken} already`)
  const style = /from\s*(["'])[^"'\n]*\1[ \t]*(;?)/.exec(source)
  const { quote, semicolon } = style ? { quote: style[1]!, semicolon: style[2]! } : styleOf(source, like)
  const from = posix.relative(posix.dirname(door), target)
  return `${source}${source === "" || source.endsWith("\n") ? "" : "\n"}export { ${names.join(", ")} } from ${quote}./${from}${quote}${semicolon}\n`
}

/** Points each `import type` of the load file at the server file. */
function followTypes(
  app: AppFiles,
  now: ReadonlyMap<string, string>,
  texts: Map<string, string | undefined>,
  level: Level,
  target: string,
  plan: LoadPlan,
): void {
  for (const path of now.keys()) {
    if (path === level.path) continue
    const source = texts.has(path) ? texts.get(path) : now.get(path)
    if (source === undefined || !source.includes(".load")) continue
    const found = [...source.matchAll(LOAD_SPECIFIER)].filter((match) => app.resolve(path, match[2]!) === level.path)
    if (!found.length) continue
    const statements = sourceFile(path, source).code.flatMap(({ start, end, lang }) => {
      const text = source.slice(start, end)
      return importsIn(text, mask(text, { jsx: lang !== "ts" })).map((entry) => ({
        ...entry,
        start: start + entry.start,
        end: start + entry.end,
      }))
    })
    const edits = found.map((match) => {
      const statement = statements.find(({ start, end }) => match.index > start && match.index < end)
      if (
        !statement ||
        !statement.bindings.length ||
        !(statement.typeOnly || statement.bindings.every(({ typeOnly }) => typeOnly))
      )
        throw new LeftError(`${path} imports it`)
      const other = statement.bindings.find(({ imported }) => !plan.types.includes(imported))
      if (other) throw new LeftError(`${path} uses the type of its ${other.imported}`)
      const specifier = posix.relative(posix.dirname(path), target)
      return {
        start: match.index + 1,
        end: match.index + match[0].length - 1,
        text: specifier.startsWith(".") ? specifier : `./${specifier}`,
      }
    })
    texts.set(path, applyEdits(source, edits))
  }
}

/** The page as the build will read it: what it cannot read is a load file left as it is. */
function checkWritten({ file, kind }: Level, text: string, plan: LoadPlan): void {
  if (/\bRoute\s*\.\s*LoadData\b/.test(sourceFile(file!, text).masked))
    throw new LeftError("the page names the type of its data, Route.LoadData, elsewhere")
  const reads = scanned(() => pageReadsOf(file!, text, file!), "the page it would write")
  const names = Object.keys(reads ?? {})
  if (names.join() !== plan.reads.map(({ name }) => name).join())
    throw new LeftError("the page it would write has other reads")
  if (kind === "layout") return
  const entries = scanned(() => pageEntriesOf(file!, text, file!), "the page it would write")
  if ((entries !== undefined) !== (plan.entries !== undefined))
    throw new LeftError("the page it would write has other entries")
  scanned(() => metaLiteralsOf(file!, text, file!), "the page it would write")
}
