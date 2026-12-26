import { relative } from "node:path"
import { answeredByChild, createRouteTable } from "../app/routes.ts"
import { shownPath } from "../config/errors.ts"
import { expandOptional, parsePagePath } from "../router/pattern.ts"
import {
  objectMembers,
  pageReadsOf,
  readFactsOf,
  SFC,
  unknownFacts,
  type ReadFacts,
  type ScannedRead,
  type ScannedReads,
} from "../scan/page-reads.ts"
import { literalStart, transpiledScripts } from "../scan/page-meta.ts"
import { pageEntriesOf, type ScannedEntries } from "../scan/page-entries.ts"
import { SCRIPT_FILE, ScanError } from "../scan/pages.ts"
import { pluginsFor } from "../scan/plugins.ts"
import type { Layout, RouteRecord } from "../scan/types.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"
import { searchNames, type KnownMeta, type ReadRecord, type ReadWait } from "../shared/page-reads.ts"
import { appRules } from "../shared/route-rules.ts"
import { slashPath } from "../shared/slash-path.ts"
import { canonical } from "./build-cache.ts"
import { decodeInlineMap } from "../shared/sourcemap.ts"
import type { ChainStep } from "./transform-chain.ts"
import type { HamurContext } from "./context.ts"
import { pathFile } from "./door.ts"
import { doorOf, doorTable, entriesHandlers, type DoorExport, type DoorTable } from "./functions.ts"
import { listingOf } from "./handler-listings.ts"
import { createMiddlewareReader, type MiddlewareReader, type PluginMiddleware } from "./middleware-reads.ts"
import { globalMiddleware } from "./modules/middleware.ts"
import { searchCodecFile } from "./modules/search-codec.ts"
import { clearEntries, entriesOf, resolveEntries } from "./page-entries.ts"
import { chainOf, isDynamicPage, lazyRoutes } from "./prerender.ts"
import { ruleLayouts } from "./typegen-pages.ts"

interface FileReads {
  /** The page's meta object in dev, including runtime keys such as head. */
  meta?: string
  reads?: ScannedReads
  entries?: ScannedEntries
  /** Read only when some file of the app has reads. */
  facts?: ReadFacts
}

interface ReadsScan {
  /** Every page, layout and folder config file. */
  files: Map<string, FileReads>
  /** The files of `files` that are folder configs. */
  folders: Set<string>
  /** The files of `files` that are pages, which may export `entries`. */
  pages: Set<string>
  /** The plugins the browser runs, and the route middleware each may add; read when `any` is set. */
  plugins: Map<string, PluginMiddleware>
  middleware: MiddlewareReader
  any: boolean
  /** The app has an `app/search.ts`. */
  codec: boolean
}

const scans = new WeakMap<HamurContext, ReadsScan>()

interface HandlerRef {
  file: string
  exported: string
}

/** What the record of a read leaves out: how the file writes it, and its handler. */
interface ReadSourceInfo {
  read: ScannedRead
  /** `posts.ts#getPost`, or the name of a function of `app/`. */
  label: string
  handler?: HandlerRef
}

const infos = new WeakMap<RouteRecord | Layout, Map<string, ReadSourceInfo>>()

/** The handlers the reads of a page or a layout call, by the name of the read. */
export function readHandlersOf(owner: RouteRecord | Layout): Array<[string, HandlerRef]> {
  return [...(infos.get(owner) ?? [])].flatMap(([name, { handler }]): Array<[string, HandlerRef]> =>
    handler ? [[name, handler]] : [],
  )
}

const slotRecords = (route: RouteRecord): RouteRecord[] =>
  Object.values(route.slots ?? {}).flatMap((slot) => [...slot.routes, ...slot.intercepts])

const withSlots = (routes: RouteRecord[]): RouteRecord[] =>
  routes.flatMap((route) => [route, ...withSlots(route.children), ...withSlots(slotRecords(route))])

/** The chain of each record, below that of the page for the records of a slot. */
const everyChain = (routes: RouteRecord[], above: RouteRecord[] = []): RouteRecord[][] =>
  routes.flatMap((route) => {
    const chain = [...above, route]
    return [chain, ...everyChain(route.children, chain), ...everyChain(slotRecords(route), chain)]
  })

const withChildren = (routes: RouteRecord[]): RouteRecord[] =>
  routes.flatMap((route) => [route, ...withChildren(route.children)])

const folderFiles = (route: RouteRecord): string[] => [...(route.folderConfig ?? []), route.file]

const shownOf = (hamur: HamurContext, file: string) => slashPath(relative(hamur.options.rootDir, file))

// A component update alone does not run the navigator again. Compare only the declaration
// so a change in the body below it still takes the adapter's in-place update.
function metaDeclaration(file: string, source: string): string | undefined {
  if (!source.includes("meta")) return
  for (const code of transpiledScripts(file, source)) {
    const start = literalStart(code, "meta")
    if (start === undefined) continue
    const object = objectMembers(code, start)
    if (object) return code.slice(start - 1, object.end)
  }
  return undefined
}

async function readFileReads(
  hamur: HamurContext,
  file: string,
  { folders, pages }: Pick<ReadsScan, "folders" | "pages">,
): Promise<FileReads> {
  if (folders.has(file) || !(await Bun.file(file).exists())) return {}
  const source = await Bun.file(file).text()
  const reads = pageReadsOf(file, source, shownOf(hamur, file))
  const entries = pages.has(file) ? pageEntriesOf(file, source, shownOf(hamur, file)) : undefined
  const meta = hamur.options.dev && pages.has(file) ? metaDeclaration(file, source) : undefined
  return {
    ...(meta ? { meta } : {}),
    ...(reads && Object.keys(reads).length ? { reads } : {}),
    ...(entries ? { entries } : {}),
  }
}

async function readFacts(hamur: HamurContext, file: string, reader: MiddlewareReader): Promise<ReadFacts> {
  const source = Bun.file(file)
  if (!(await source.exists())) return unknownFacts()
  const declared =
    SCRIPT_FILE.test(file) || SFC.test(file) ? (code: string, at: number) => reader.meta(file, code, at) : undefined
  return readFactsOf(file, await source.text(), shownOf(hamur, file), declared)
}

/** The params of a page path as `param()` writes them. */
const pathParams = (path: string): string[] =>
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

const bareName = (name: string) => name.replace(/^\.\.\.|\?$/g, "")

/** The `readParams` of the records of `chain`, without those whose name the path of the last one has. */
export function readParamsOf(chain: RouteRecord[]): Record<string, string> {
  const names = pathParams(chain.at(-1)!.path).map(bareName)
  return Object.fromEntries(
    chain.flatMap(({ readParams }) => Object.entries(readParams ?? {})).filter(([name]) => !names.includes(name)),
  )
}

/** The params of the page at the end of `chain` as `param()` writes them, those its records set last. */
const paramNames = (chain: RouteRecord[]): string[] => [
  ...pathParams(chain.at(-1)!.path),
  ...Object.keys(readParamsOf(chain)),
]

function checkParams(reads: ScannedReads, chain: RouteRecord[]): void {
  const { path } = chain.at(-1)!
  const own = paramNames(chain)
  for (const [name, { params, at }] of Object.entries(reads)) {
    const param = params.find((candidate) => !own.includes(candidate))
    if (param !== undefined)
      throw new ScanError(
        "HAMUR_E1500",
        diagnostic("HAMUR_E1500", {
          file: at,
          name,
          param,
          path,
          params: own.length ? `only ${own.map((other) => JSON.stringify(other)).join(", ")}` : "no params",
        }),
      )
  }
}

/** The door export an import of `file` reaches; none for a function of `app/`. */
function doorExportOf(table: DoorTable, file: string, from: NonNullable<ScannedRead["from"]>): DoorExport | undefined {
  const root =
    from.specifier === "#server"
      ? doorOf(table.roots, file)
      : table.roots.find(({ specifier }) => specifier === from.specifier)
  return root && table.doors.get(root.door)?.find(({ name }) => name === from.imported)
}

function resolveRead(
  hamur: HamurContext,
  table: DoorTable,
  file: string,
  name: string,
  read: ScannedRead,
): { record: ReadRecord; info: ReadSourceInfo } {
  const input = read.input === undefined ? {} : { i: read.input }
  const lazy = read.lazy ? { lazy: true as const } : {}
  const found = read.from && doorExportOf(table, file, read.from)
  // The bundler refuses an import of a raw handler itself.
  if (!found || found.handler.raw) return { record: { ...input, ...lazy, code: true }, info: { read, label: read.fn } }
  const { handler } = found
  if (handler.live) throw new ScanError("HAMUR_E1503", diagnostic("HAMUR_E1503", { file: read.at, name, fn: read.fn }))
  if (handler.method !== "GET") {
    const method = handler.verb ?? handler.method
    throw new ScanError(
      "HAMUR_E1502",
      diagnostic("HAMUR_E1502", {
        file: read.at,
        name,
        fn: read.fn,
        method: `${/^[AEIOU]/.test(method) ? "an" : "a"} ${method}`,
        handler: shownPath(hamur.options.rootDir, found.file),
      }),
    )
  }
  return {
    record: {
      h: handler.id,
      ...input,
      ...lazy,
      ...(handler.middleware !== undefined || handler.chain ? { code: true } : {}),
      ...(handler.prerender ? { prerender: true } : {}),
    },
    info: { read, label: handler.label, handler: { file: found.file, exported: found.exported } },
  }
}

function resolveOwner(hamur: HamurContext, table: DoorTable, owner: RouteRecord | Layout, reads: ScannedReads): void {
  const records: Record<string, ReadRecord> = {}
  const found = new Map<string, ReadSourceInfo>()
  for (const [name, read] of Object.entries(reads)) {
    const { record, info } = resolveRead(hamur, table, owner.file, name, read)
    records[name] = record
    found.set(name, info)
  }
  owner.reads = records
  infos.set(owner, found)
}

const WAITS = ["search", "params", "validate", "middleware"] as const

/** The files whose middleware may run on every route; with `waits` only those a read waits for. */
const everywhereFiles = (hamur: HamurContext, scan: ReadsScan, waits = false): string[] => [
  ...hamur.middleware.flatMap(({ path, readsWait }) => (waits && readsWait === false ? [] : [path])),
  ...[...scan.plugins].flatMap(([file, plugin]) => (plugin[waits ? "waits" : "adds"] ? [file] : [])),
  ...globalMiddleware(hamur).flatMap(({ file, meta }) => (meta && hasMiddleware(scan, file, waits) ? [file] : [])),
]

/** Whether the `meta` of `file` has middleware; with `waits` only one a read waits for. */
function hasMiddleware(scan: ReadsScan, file: string, waits = false): boolean {
  const facts = scan.files.get(file)?.facts
  return waits ? facts?.waits.includes("middleware") === true : facts?.middleware === true
}

/** Gives every record that may be on screen with a read what a read has to know of it; `everywhere`: middleware they wait for may run on every route. */
function markFacts(scan: ReadsScan, routes: RouteRecord[], inherited: boolean, everywhere: boolean): void {
  for (const route of routes) {
    const slots = slotRecords(route)
    const here = inherited || route.reads !== undefined || withSlots(slots).some(({ reads }) => reads)
    if (here || withSlots(route.children).some(({ reads }) => reads)) {
      const facts = folderFiles(route).flatMap((file) => scan.files.get(file)?.facts ?? [])
      const waits: ReadWait[] = WAITS.filter(
        (wait) => (everywhere && wait === "middleware") || facts.some((one) => one.waits.includes(wait)),
      )
      if (waits.length) route.waits = waits
      const known: KnownMeta = {}
      for (const { meta } of facts) Object.assign(known, meta)
      if (facts.some(({ middleware }) => middleware)) known.middleware = true
      const literal = Object.entries(known).filter(([key, value]) => value !== null || key === "layout")
      if (literal.length) route.known = Object.fromEntries(literal) as KnownMeta
    }
    markFacts(scan, route.children, here, everywhere)
    markFacts(scan, slots, here, everywhere)
  }
}

/** Every layout a page may render in: the one it certainly has, or none, or those only a run can tell apart. */
function layoutsOf(
  hamur: HamurContext,
  scan: ReadsScan,
  chain: RouteRecord[],
): { layouts: Layout[]; certain: boolean } {
  const set = chain
    .flatMap(folderFiles)
    .map((file) => scan.files.get(file)?.facts?.meta.layout)
    .findLast((layout) => layout !== undefined)
  if (set === null) return { layouts: hamur.layouts, certain: false }
  const candidates =
    set === undefined ? ruleLayouts(appRules(hamur.routeRules), chain.at(-1)!, hamur.options.app.caseSensitive) : [set]
  const names = candidates.map((name) => name ?? "default")
  return { layouts: hamur.layouts.filter(({ name }) => names.includes(name)), certain: candidates.length === 1 }
}

/** The layout a page certainly renders in; `undefined` for none, and for one only a run can tell. */
function layoutOf(hamur: HamurContext, scan: ReadsScan, chain: RouteRecord[]): Layout | undefined {
  const { layouts, certain } = layoutsOf(hamur, scan, chain)
  return certain ? layouts[0] : undefined
}

/** Every layout the page at the end of `chain` may render in, with those route middleware may choose. */
function anyLayoutOf(hamur: HamurContext, scan: ReadsScan, chain: RouteRecord[]): Layout[] {
  const chosen =
    everywhereFiles(hamur, scan).length > 0 || chain.flatMap(folderFiles).some((file) => hasMiddleware(scan, file))
  return chosen ? hamur.layouts : layoutsOf(hamur, scan, chain).layouts
}

/** Whether a layout the page at the end of `chain` may render in has reads. */
export function layoutReadsOf(hamur: HamurContext, chain: RouteRecord[]): boolean {
  const scan = scans.get(hamur)
  if (!scan?.any || !chain.length) return false
  return anyLayoutOf(hamur, scan, chain).some(({ reads }) => reads !== undefined)
}

function queryNamesOf(hamur: HamurContext, scan: ReadsScan, route: RouteRecord): Map<string, string> {
  const chain = chainOf(hamur.routes, route) ?? [route]
  const owners = [...(scan.any ? anyLayoutOf(hamur, scan, chain) : []), ...chain]
  const files = new Map<string, string>()
  for (const owner of owners) for (const name of searchNames(owner.reads)) files.set(name, owner.file)
  return files
}

/**
 * The query keys an entry of a page that exports `entries` may list: the `searchParam()` names of its chain and of a layout it may
 * render in.
 */
export function entryQueryNames(hamur: HamurContext, route: RouteRecord): string[] {
  const scan = scans.get(hamur)
  return scan ? [...queryNamesOf(hamur, scan, route).keys()] : []
}

/** Every chain a URL renders, outermost first; the pages of a slot are none, as they have no layout. */
function chainsOf(routes: RouteRecord[], above: RouteRecord[] = []): RouteRecord[][] {
  return routes.flatMap((route) => {
    const chain = [...above, route]
    return [
      ...(route.pathless || answeredByChild(route) || route.redirect ? [] : [chain]),
      ...chainsOf(route.children, chain),
    ]
  })
}

interface SlotPage {
  /** The page with the slot, below the records around it. */
  owner: RouteRecord[]
  chain: RouteRecord[]
  intercept: boolean
}

/** Every page of a slot, and every page an intercepting folder shows in one. */
function slotPages(routes: RouteRecord[], above: RouteRecord[] = []): SlotPage[] {
  return routes.flatMap((route) => {
    const owner = [...above, route]
    return [
      ...Object.values(route.slots ?? {}).flatMap((slot) => [
        ...chainsOf(slot.routes).map((chain) => ({ owner, chain, intercept: false })),
        ...chainsOf(slot.intercepts).map((chain) => ({ owner, chain, intercept: true })),
      ]),
      ...slotPages(route.children, owner),
    ]
  })
}

/** Whether one URL may match both page paths. */
const meet = (one: string, other: string): boolean =>
  expandOptional(one).some((a) =>
    expandOptional(other).some((b) => {
      const left = a.toLowerCase().split("/")
      const right = b.toLowerCase().split("/")
      for (let i = 0; ; i++) {
        const [x, y] = [left[i], right[i]]
        if ([x, y].some((segment) => segment?.startsWith("**") || segment?.endsWith("?"))) return true
        if (x === undefined || y === undefined) return x === y
        if (x !== y && !isDynamicPage(x) && !isDynamicPage(y)) return false
      }
    }),
  )

/** The slot pages a visit to the page at the end of `chain` may show; one with the very path of a static page is the only one of its slot. */
function slotPagesOf(hamur: HamurContext, chain: RouteRecord[]): SlotPage[] {
  const { path } = chain.at(-1)!
  const shown = slotPages(hamur.routes).filter(
    (page) => (page.intercept || chain.includes(page.owner.at(-1)!)) && meet(page.chain.at(-1)!.path, path),
  )
  if (isDynamicPage(path)) return shown
  const slotOf = ({ owner, chain: [first] }: SlotPage) =>
    Object.values(owner.at(-1)!.slots!).find(({ routes, intercepts }) => [...routes, ...intercepts].includes(first!))
  const exact = shown.filter((page) => page.chain.at(-1)!.path === path)
  return shown.filter(
    (page) =>
      exact.includes(page) ||
      !exact.some((other) => other.intercept === page.intercept && slotOf(other) === slotOf(page)),
  )
}

/** How a page with the params `names` stands to a param of a layout it does not have under that name. */
function spelled(param: string, names: string[]): string {
  const own = names.find((name) => bareName(name) === bareName(param))
  return own === undefined ? "has no such param" : `spells it param(${JSON.stringify(own)})`
}

function checkLayoutParams(hamur: HamurContext, scan: ReadsScan): void {
  if (!hamur.layouts.some(({ reads }) => reads)) return
  for (const chain of chainsOf(hamur.routes)) {
    const { path } = chain.at(-1)!
    const layout = layoutOf(hamur, scan, chain)
    for (const [name, { read }] of (layout && infos.get(layout)) ?? []) {
      const own = paramNames(chain)
      const param = read.params.find((candidate) => !own.includes(candidate))
      if (param !== undefined)
        throw new ScanError(
          "HAMUR_E1501",
          diagnostic("HAMUR_E1501", { file: read.at, name, param, path, found: spelled(param, own) }),
        )
    }
  }
}

/**
 * Reads the `reads` of every page and layout into its record, with the handler each one calls looked up in the doors, and what of
 * the pages around it a read waits for. It runs after the hooks that change routes and doors; an app without reads gets no field.
 */
export async function readPageReads(hamur: HamurContext): Promise<void> {
  // A scan that fails leaves none, so the next edit scans again.
  scans.delete(hamur)
  const records = withSlots(hamur.routes)
  clearEntries(records)
  for (const owner of [...records, ...hamur.layouts]) {
    delete owner.reads
    infos.delete(owner)
  }
  for (const route of records) {
    delete route.waits
    delete route.known
  }
  for (const entry of hamur.middleware) delete entry.readsWait
  const folders = new Set([
    ...records.flatMap((route) => route.folderConfig ?? []),
    ...globalMiddleware(hamur).flatMap(({ file, meta }) => (meta ? [file] : [])),
  ])
  const pages = new Set(records.map(({ file }) => file))
  const paths = [...new Set([...pages, ...hamur.layouts.map(({ file }) => file), ...folders])]
  const files = new Map(
    await Promise.all(paths.map(async (file) => [file, await readFileReads(hamur, file, { folders, pages })] as const)),
  )
  const any = [...files.values()].some(({ reads }) => reads)
  const middleware = createMiddlewareReader((file) => shownOf(hamur, file))
  const plugins = new Map(
    any ? pluginsFor(hamur.plugins, "client").map(({ src }) => [src, middleware.plugin(src)] as const) : [],
  )
  const codec = any && (await searchCodecFile(hamur)) !== undefined
  const scan: ReadsScan = { files, folders, pages, plugins, middleware, any, codec }
  const calls = any || [...files.values()].some(({ entries }) => entries?.fn !== undefined)
  const table = calls ? doorTable(hamur) : undefined
  if (any && table) {
    for (const entry of hamur.middleware)
      if (middleware.exported(pathFile(entry.path) ?? entry.path, "default")) entry.readsWait = false
    await Promise.all(
      [...files].map(async ([file, found]) => {
        found.facts = await readFacts(hamur, file, middleware)
      }),
    )
    for (const chain of everyChain(hamur.routes)) {
      const route = chain.at(-1)!
      const reads = files.get(route.file)?.reads
      if (!reads) continue
      checkParams(reads, chain)
      resolveOwner(hamur, table, route, reads)
    }
    for (const layout of hamur.layouts) {
      const reads = files.get(layout.file)?.reads
      if (reads) resolveOwner(hamur, table, layout, reads)
    }
    checkLayoutParams(hamur, scan)
    markFacts(
      scan,
      hamur.routes,
      hamur.layouts.some(({ reads }) => reads),
      everywhereFiles(hamur, scan, true).length > 0,
    )
  }
  await resolveEntries(hamur, {
    records,
    pages: new Set(withChildren(hamur.routes)),
    entries: (file) => files.get(file)?.entries,
    handlerOf: (file, from) => table && doorExportOf(table, file, from),
    listingOf: async (handler) =>
      table &&
      (await listingOf(
        hamur,
        table,
        handler,
        (file) => shownOf(hamur, file),
        (file, from) => doorExportOf(table, file, from),
      )),
    queryNames: (route) => queryNamesOf(hamur, scan, route),
    shown: (file) => shownOf(hamur, file),
  })
  scans.set(hamur, scan)
}

const withoutLines = ({ reads, entries }: FileReads) => [
  Object.entries(reads ?? {}).map(([name, { at: _, ...read }]) => [name, read]),
  entries && { ...entries, at: "" },
]

/** Stamp the dev client module with the same declaration the route scan compares, independent of line numbers. */
export function readsHotStep(hamur: HamurContext): ChainStep {
  return {
    name: "hamur:reads-hot",
    files: /\.(?:[cm]?[jt]sx?|vue|svelte)$/,
    sees: (file, namespace) => namespace === "file" && scans.get(hamur)?.files.has(file) === true,
    code: /\breads\b/,
    async transform(code, { path, source, inlineMap }) {
      // A second save can overtake a component compiler. Use the source of this compilation.
      const original = source ?? (inlineMap ? decodeInlineMap(inlineMap)?.sourcesContent?.[0] : undefined)
      const reads = pageReadsOf(path, original ?? (await Bun.file(path).text()), shownOf(hamur, path))
      if (!reads) return
      const stamp = Bun.hash(canonical([path, withoutLines({ reads })])).toString(16)
      // Reading hot.data accepts the module in Bun. React needs that for a mixed component/reads
      // export. Other adapters own their boundaries, including Angular's reload for TypeScript edits.
      const owner = hamur.adapter.name === "react" ? "import.meta.hot.data" : "import.meta"
      return code + `\nif (import.meta.hot) ${owner}.__hamurReads = "hamur:reads:${stamp}";\n`
    },
  }
}

/** Dev: whether one of the saved `files` declares other reads or `entries` than the last scan found, or says something else a read waits for. */
export async function pageReadsChanged(hamur: HamurContext, files: string[]): Promise<boolean> {
  const scan = scans.get(hamur)
  if (!scan) return true
  const middleware = createMiddlewareReader((file) => shownOf(hamur, file))
  const changed = await Promise.all(
    files.map(async (file) => {
      const known = scan.files.get(file)
      try {
        const plugin = scan.plugins.get(file)
        if (plugin && !Bun.deepEquals(middleware.plugin(file), plugin)) return true
        for (const [name, free] of scan.middleware.answers.get(file) ?? [])
          if (middleware.exported(file, name) !== free) return true
        if (!known) return false
        const found = await readFileReads(hamur, file, scan)
        return (
          found.meta !== known.meta ||
          !Bun.deepEquals(withoutLines(found), withoutLines(known)) ||
          (scan.any && !Bun.deepEquals(await readFacts(hamur, file, middleware), known.facts))
        )
      } catch {
        return true
      }
    }),
  )
  return changed.includes(true)
}

/** Dev: the files the last scan read a middleware's `readsWait` in, those of packages too. */
export const middlewareFiles = (hamur: HamurContext): string[] => [
  ...(scans.get(hamur)?.middleware.answers.keys() ?? []),
]

/** Dev: the reads and the `entries` as the route table holds them, which an edit of a door may change with no edit of a page. */
export const resolvedReads = (hamur: HamurContext): string => {
  const records = withSlots(hamur.routes)
  return JSON.stringify([
    ...[...records, ...hamur.layouts].flatMap(({ name, reads }) => (reads ? [[name, reads]] : [])),
    ...records.flatMap((route) => (entriesOf(route) ? [[route.name, entriesOf(route)]] : [])),
    ...entriesHandlers(hamur),
  ])
}

/** One read of a page as `hamur routes` and `.hamur/routes.json` list it. */
export interface PageRead {
  /** The name of the route that declares it, or `layout:<name>`: the key of its values in the payload's `reads`. */
  level: string
  name: string
  /** The page or layout that declares it, relative to the root. */
  file: string
  /** `posts.ts#getPost`, or the name of a function of `app/`. */
  handler: string
  /** A param is `{ "~p": name }` and a query key `{ "~s": name }`. */
  input?: unknown
  lazy?: true
  /** `"click"`: beside the page's chunk. `"page"`: once the page's code is there. */
  start: "click" | "page"
  /** Why it does not start at the click. */
  reason?: string
}

/** Why a read waits; `around`: the pages it is shown with, whose code runs first. */
function waitReason(
  hamur: HamurContext,
  scan: ReadsScan,
  around: RouteRecord[],
  record: ReadRecord,
  { read }: ReadSourceInfo,
): string | undefined {
  const waits = new Set(around.flatMap((route) => route.waits ?? []))
  if (record.code)
    return record.h === undefined ? `${read.fn} is a function of app/` : `${read.fn} has middleware the browser runs`
  if (read.search && waits.has("search")) return "a search schema of the page reads the query first"
  if (read.search && scan.codec) return "app/search.ts reads the query first"
  if (read.params.length && waits.has("params")) return "meta.params of the page reads the param first"
  if (waits.has("middleware")) {
    const [file] = [
      ...everywhereFiles(hamur, scan, true),
      ...around.flatMap(folderFiles).filter((each) => hasMiddleware(scan, each, true)),
    ]
    return `route middleware of ${shownOf(hamur, file!)} runs first`
  }
  if (waits.has("validate")) return "meta.validate of the page runs first"
  return undefined
}

/**
 * The reads a visit to the page at the end of `chain` runs: its layout's, those of each page of the chain, outermost first, then those
 * of the slot pages that may show beside it or in its place. A layout only a run can tell is listed with every other it may be.
 */
export function pageReads(hamur: HamurContext, chain: RouteRecord[]): PageRead[] {
  const scan = scans.get(hamur)
  if (!scan?.any) return []
  const { layouts, certain } = layoutsOf(hamur, scan, chain)
  const layoutSet = new Set<RouteRecord | Layout>(layouts)
  const owners = new Map<RouteRecord | Layout, RouteRecord[]>([...layouts, ...chain].map((owner) => [owner, chain]))
  for (const page of slotPagesOf(hamur, chain))
    for (const owner of page.chain) owners.set(owner, [...(owners.get(owner) ?? chain), ...page.owner, ...page.chain])
  return [...owners].flatMap(([owner, around]) =>
    [...(infos.get(owner) ?? [])].map(([name, info]): PageRead => {
      const record = owner.reads![name]!
      const reason =
        !certain && layouts.includes(owner as Layout)
          ? "the page may render in another layout"
          : waitReason(hamur, scan, around, record, info)
      return {
        level: layoutSet.has(owner) ? `layout:${owner.name}` : owner.name,
        name,
        file: shownOf(hamur, owner.file),
        handler: info.label,
        ...(record.i === undefined ? {} : { input: record.i }),
        ...(record.lazy ? { lazy: true } : {}),
        start: reason === undefined ? "click" : "page",
        ...(reason === undefined ? {} : { reason }),
      }
    }),
  )
}

/** Fails when a site without a server has a read of a handler on a page none of the `prerendered` paths belongs to: only the prerender and its crawl know which pages those are. */
export function checkStaticReads(hamur: HamurContext, preset: string, prerendered: string[]): void {
  const scan = scans.get(hamur)
  if (!scan?.any) return
  const check = (routes: RouteRecord[], layoutFor: (chain: RouteRecord[]) => Layout | undefined) => {
    const table = createRouteTable(lazyRoutes(routes))
    const written = new Set(
      prerendered.map((path) => {
        try {
          return table.match(path)?.chain.at(-1)?.name
        } catch {
          return undefined
        }
      }),
    )
    for (const chain of chainsOf(routes)) {
      const page = chain.at(-1)!
      if (written.has(page.name)) continue
      const layout = layoutFor(chain)
      for (const owner of [...(layout ? [layout] : []), ...chain])
        for (const [name, { read, handler }] of infos.get(owner) ?? [])
          if (handler && !owner.reads![name]!.prerender)
            throw new ScanError(
              "HAMUR_E1504",
              diagnostic("HAMUR_E1504", { file: read.at, name, fn: read.fn, preset, path: page.path }),
            )
    }
  }
  check(hamur.routes, (chain) => layoutOf(hamur, scan, chain))
  for (const { slots } of withSlots(hamur.routes))
    for (const { routes, intercepts } of Object.values(slots ?? {}))
      for (const list of [routes, intercepts]) check(list, () => undefined)
}
