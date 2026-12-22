import { existsSync, readFileSync, statSync } from "node:fs"
import { join, posix, relative, sep } from "node:path"
import { pathFile, readDoor, type DoorEntry, type DoorReader } from "../../build/door.ts"
import { parseDefinitions } from "../../build/functions.ts"
import { applyEdits, mask } from "../../build/source-scan.ts"
import { parsePagePath } from "../../router/pattern.ts"
import { pageEntriesOf } from "../../scan/page-entries.ts"
import { metaLiteralsOf, type MetaLiterals } from "../../scan/page-meta.ts"
import { isLoadFile } from "../../scan/page-modules.ts"
import { pageReadsOf, readFactsOf, type ReadFacts } from "../../scan/page-reads.ts"
import { buildPage, SCRIPT_FILE, SCRIPT_LOADERS, type Page } from "../../scan/pages.ts"
import { collect, lineAt, order, readAliases, sourceFile, type Change, type FixPlan } from "./engine.ts"
import { kindOf, planLoad, type DoorHandler, type LoadKind, type LoadPlan } from "./load-body.ts"
import { importsIn, LeftError, parseLoadFile, withContextPattern, type LoadFile } from "./load-file.ts"
import { isDoor, specifiersOf, type AppFiles } from "./load-kinds.ts"
import { editPage, hookCallsOf, styleOf } from "./load-page.ts"

/** Where the app keeps its files, each relative to its root, `""` for the root itself. */
export interface AppPlaces {
  srcDir: string
  serverDir: string
  pagesDirs: string[]
  layoutsDir: string
  /** The app is built to files, with no server that answers a handler. */
  static?: boolean
  /** The folders and files that are read. */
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
}

/** The id the lines of this plan are printed under. */
export const READS_ID = "load-file"

const PAGE_EXTENSIONS = [".tsx", ".jsx", ".vue", ".svelte", ".ts", ".js", ".mts", ".mjs"]
const TRIES = [
  "",
  ".ts",
  ".tsx",
  ".mts",
  ".js",
  ".jsx",
  ".mjs",
  ".vue",
  ".svelte",
  "/index.ts",
  "/index.tsx",
  "/index.js",
]
const LOAD_SPECIFIER = /(["'`])([^"'`\n]*\.load(?:\.m?[jt]s)?)\1/g
const CONVENTION = /\.(?:error|not-found|pending|template|meta)$/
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

const spelled = (path: string): string[] =>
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
function readHandlers(dir: string, door: string, text: string | undefined): Map<string, DoorHandler> | string {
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
  dir: string,
  places: AppPlaces,
  edited: ReadonlyMap<string, string> = new Map(),
): Promise<ReadsPlan> {
  const plan: ReadsPlan = { changes: [], moved: [], review: [], left: [] }
  const { files } = await collect(dir, {
    config: [],
    dirs: places.roots,
    skip: ["node_modules", "dist", ...places.skip],
  })
  if (!files.some(isLoadFile)) return plan
  const texts = new Map<string, string>()
  for (const path of [...new Set(files)].sort(order))
    texts.set(path, edited.get(path) ?? (await Bun.file(join(dir, path)).text()))
  const aliases = [
    ...(await readAliases(dir)),
    { prefix: "~/", dir: places.srcDir },
    { prefix: "@/", dir: places.srcDir },
  ]
  const app: AppFiles = {
    text: (path) => texts.get(path),
    door:
      ["index.ts", "index.mts", "index.js", "index.mjs"]
        .map((name) => at(places.serverDir, name))
        .find((path) => texts.has(path)) ?? at(places.serverDir, "index.ts"),
    resolve(from, specifier) {
      const alias = aliases.find(({ prefix }) => specifier.startsWith(prefix))
      if (!alias && !/^\.{1,2}\//.test(specifier)) return undefined
      const base = posix.normalize(
        alias ? at(alias.dir, specifier.slice(alias.prefix.length)) : posix.join(posix.dirname(from), specifier),
      )
      return TRIES.map((end) => base + end).find((path) => texts.has(path))
    },
  }
  const handlers = readHandlers(dir, app.door, texts.get(app.door))
  const now = new Map(texts)
  const levels = levelsOf(dir, places, texts)
  const world = worldOf(app, texts, levels, places)

  for (const level of levels) {
    const source = texts.get(level.path)!
    let kind: LoadKind = "constants"
    let text = source
    try {
      const file = parseLoadFile(level.path, source)
      kind = kindOf(app, file)
      const row = { path: level.path, line: 1, kind }
      const parsed = withContextPattern(file)
      text = parsed.source
      const result = convert({ dir, places, app, now, handlers, world, level }, parsed)
      for (const [path, after] of result.texts) {
        if (after === undefined) now.delete(path)
        else now.set(path, after)
      }
      plan.moved.push(row)
      if (result.review.length) plan.review.push({ ...row, path: result.at, reason: result.review.join("; ") })
    } catch (error) {
      if (!(error instanceof LeftError)) throw error
      plan.left.push({
        path: level.path,
        line: error.at === undefined ? 1 : lineAt(text)(error.at),
        kind,
        reason: error.message,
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
  plan.changes = [...created.sort(byPath), ...changed.sort(byPath), ...removed.sort(byPath)]
  return plan
}

/** `fixes` and the plan of the load files as one: a file both change goes from what it was to what the second left. */
export function withReads(fixes: FixPlan, reads: ReadsPlan): FixPlan & { review: FixPlan["left"] } {
  const before = new Map(fixes.changes.map((change) => [change.path, change.before]))
  const again = new Set(reads.changes.map(({ path }) => path))
  const listed = (rows: ReadsPlan["left"]) =>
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
    left: [...fixes.left, ...listed(reads.left)].sort(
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
          route = buildPage(below(pagesDir, file)!, posix.extname(file), join(dir, pagesDir), undefined)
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

/** What the rest of the app does with the data of the load files. */
interface World {
  /** A load file whose data other code takes, with the reason. */
  pinned: Map<string, string>
  /** The files whose hook reads the data of the page they stand in. */
  readers: Set<string>
  reach(path: string): Set<string>
}

function worldOf(app: AppFiles, texts: ReadonlyMap<string, string>, levels: Level[], places: AppPlaces): World {
  const pinned = new Map<string, string>()
  const pin = (level: Level, reason: string) => {
    if (!pinned.has(level.path)) pinned.set(level.path, reason)
  }
  const pages = new Set(levels.flatMap(({ file }) => file ?? []))
  const readers = new Set<string>()
  const layoutOf = (level: Level): string | false | null | undefined => {
    if (!level.file) return null
    try {
      return readFactsOf(level.file, texts.get(level.file)!, level.file).meta.layout
    } catch {
      return null
    }
  }
  for (const [path, source] of texts) {
    if (isLoadFile(path)) {
      if (!/(?<![\w$])parent(?![\w$])/.test(mask(source, { jsx: false }))) continue
      const child = levels.find((level) => level.path === path)!
      for (const level of levels)
        if (
          level !== child &&
          (level.kind === "layout" || (child.kind === "page" && child.key.startsWith(`${level.key}/`)))
        )
          pin(level, `${path} takes its data with parent()`)
      continue
    }
    if (hookCallsOf(path, source).length) readers.add(path)
    if (!/\b(?:useRouteData|injectRouteData|useMatches|injectMatches)\b/.test(source)) continue
    const { masked } = sourceFile(path, source)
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
      /\.\s*data(?![\w$])|[{,]\s*data\s*[,}:]/.test(masked)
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
  const reached = new Map<string, Set<string>>()
  const reach = (path: string): Set<string> => {
    const known = reached.get(path)
    if (known) return known
    const seen = new Set<string>()
    const queue = [path]
    for (let from = queue.pop(); from !== undefined; from = queue.pop())
      for (const specifier of specifiersOf(from, texts.get(from)!)) {
        const target = app.resolve(from, specifier)
        if (target === undefined || seen.has(target) || target === app.door || pages.has(target)) continue
        seen.add(target)
        queue.push(target)
      }
    reached.set(path, seen)
    return seen
  }
  return { pinned, readers, reach }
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

function convert({ dir, places, app, now, handlers, world, level }: Convert, file: LoadFile): Converted {
  const { path } = level
  if (!level.file) throw new LeftError("no page or layout stands beside it")
  if (level.kind === "layout" && below(places.layoutsDir, path) === undefined)
    throw new LeftError("it is in neither the pages nor the layouts folder")
  if (/\.mdx?$/.test(level.file))
    throw new LeftError("a Markdown page has no reads; call useAsyncData in a component the page shows")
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
  checkReaders(world, level, page)

  const target = `${at(places.serverDir, level.kind === "page" ? "pages" : "layouts")}/${level.key}${posix.extname(path).replace("m", "")}`
  const pascal = level.kind === "layout" ? `Layout${pascalOf(level.key)}` : pascalOf(level.key)
  const above = level.kind === "page" ? aboveOf(now, level) : []
  const door = typeof handlers === "string" ? new Map<string, DoorHandler>() : handlers
  const plan = planLoad(file, {
    files: app,
    door,
    ...(level.route ? { params: spelled(level.route.path) } : {}),
    ...limitsOf(now, places, level, facts, meta, above),
    ...(places.static
      ? { noHandler: "the app has no server to answer a handler; write what the load does in the component" }
      : {}),
    pascal,
    target,
  })
  const texts = new Map<string, string | undefined>()
  if (plan.server) {
    if (now.has(target) || existsSync(join(dir, target))) throw new LeftError(`${target} is there already`)
    checkReached(app, world, file, plan)
    const problem = parses(target, plan.server.text)
    if (problem !== undefined) throw new LeftError(`its handler would not parse: ${problem}`)
    texts.set(target, plan.server.text)
    texts.set(app.door, withDoorLine(now.get(app.door), app.door, target, plan.server.names, plan.server.text))
  }
  const written = editPage(
    level.file,
    page,
    {
      reads: plan.reads,
      shape: plan.shape,
      ...(plan.entries ? { entries: plan.entries } : {}),
      meta: [
        ...(plan.dynamicParams === undefined
          ? []
          : [{ key: "dynamicParams", text: `dynamicParams: ${plan.dynamicParams}` }]),
        ...(plan.redirect === undefined ? [] : [{ key: "redirect", text: plan.redirect }]),
      ],
    },
    file.source,
  )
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

/** The page files whose folder or group the page stands in, and the `search` of the app. */
const aboveOf = (now: ReadonlyMap<string, string>, level: Level): string[] =>
  [...now.keys()].filter((path) => {
    const key = below(level.dir, path)
    return key !== undefined && !isLoadFile(path) && level.key.startsWith(`${withoutExtension(key)}/`)
  })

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
      scanned(() => metaLiteralsOf(file, text, file, true), file).path !== undefined ||
      /\bpath\s*:/.test(/export\s+const\s+meta[\s\S]*?\n\}/.exec(text)?.[0] ?? "")
    middleware ||= own.middleware === true
  }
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
    meta.redirect ||
    meta.rules ||
    route?.pathless ||
    route?.slot ||
    route?.intercept ||
    children ||
    hookCallsOf(level.file!, now.get(level.file!)!).length
      ? "the page does more than redirect"
      : undefined
  return {
    ...(noParams ? { noParams } : {}),
    ...(typed
      ? { noQuery: "a search schema converts the query of the page; type the input of its handler by hand" }
      : {}),
    ...(noRedirect ? { noRedirect } : {}),
  }
}

/** Whether a component takes `data` as a prop. */
const takesData = (masked: string): boolean =>
  /\(\s*\{[^{}()]*(?<![\w$.])data(?![\w$])[^{}()]*\}|(?<![\w$.])props\s*\.\s*data(?![\w$])/.test(masked) ||
  /(?<![\w$.])data(?![\w$])[^;\n]*=\s*(?:\$props|defineProps)/.test(masked)

/** A component the page shows, or a boundary beside it, that reads the data of the page without naming it. */
function checkReaders(world: World, level: Level, page: string): void {
  const own = level.file!
  const base = withoutExtension(own)
  const beside = [...world.readers].filter((path) => {
    const name = withoutExtension(path)
    return CONVENTION.test(name) && name.replace(CONVENTION, "") === base
  })
  const other = [...beside, ...[...world.reach(own)].filter((path) => world.readers.has(path))].find(
    (path) => path !== own,
  )
  if (other) throw new LeftError(`${other} reads its data too; hand it on as a prop, or write its reads by hand`)
  if (!world.readers.has(own) && takesData(sourceFile(own, page).masked))
    throw new LeftError("the page takes data without the hook of its adapter; write its reads by hand")
}

/** The app's code that moves to the server with the load has to be free of views and of a branch on the side it runs. */
function checkReached(app: AppFiles, world: World, file: LoadFile, plan: LoadPlan): void {
  const masked = mask(plan.server!.text, { jsx: false })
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
    for (const path of [target, ...world.reach(target)]) {
      if (VIEW.test(path)) throw new LeftError(`it reaches ${path}, which is no code for a handler`)
      const code = mask(app.text(path)!, { jsx: false })
      if (/import\s*\.\s*meta\s*\.\s*(?:server|client)/.test(code))
        throw new LeftError(`it reaches ${path}, which does one thing on the server and another in the browser`)
    }
  }
}

function withDoorLine(text: string | undefined, door: string, target: string, names: string[], like: string): string {
  const source = text ?? ""
  const masked = mask(source, { jsx: false })
  const taken = names.find((name) => new RegExp(`(?<![\\w$.])${name}(?![\\w$])`).test(masked))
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
