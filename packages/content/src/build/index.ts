import { rename } from "node:fs/promises"
import { join, relative, sep } from "node:path"
import {
  DiagnosticError,
  addTemplate,
  createResolver,
  useLogger,
  useMarkdownParser,
  type HamurContext,
} from "hamur/kit"
import { parseMarkdown, type MarkdownDocument, type MarkdownOptions, type ParseMarkdownOptions } from "hamur/markdown"
import type { Logger, StandardSchemaV1 } from "hamur/server"
import { ContentError } from "../error.ts"
import { DEFAULT_CSV, resolveCsv, type CsvOptions } from "../loaders/data.ts"
import { sourceLoader } from "../loaders/glob.ts"
import { generatedIn, setGenerated, type GeneratedField, type LoadedChunk } from "../runtime/generated.ts"
import { descriptionOf, draftOf, navigationFieldOf, seoOf, titleOf } from "../runtime/page-fields.ts"
import { dataModule } from "./data-module.ts"
import { isMixed, mixedAtBuild, rowEntryIds, rowsAtBuild, rowsOnly, runTimeMixed, runTimeRows } from "./db.ts"
import { entryImages, setupImages, withImages, type ImageOutput } from "./image.ts"
import type {
  CollectionDefinition,
  ContentConfig,
  ContentEntry,
  ContentFile,
  ContentOptions,
  DataEntry,
  LoaderContext,
  LoaderEntry,
  PageEntry,
  Transformer,
} from "../types.ts"
import { HAMUR_E5338 } from "../diagnostics/HAMUR_E5338.ts"
import { HAMUR_E5343 } from "../diagnostics/HAMUR_E5343.ts"
import { HAMUR_E5344 } from "../diagnostics/HAMUR_E5344.ts"
import { HAMUR_E5345 } from "../diagnostics/HAMUR_E5345.ts"
import { HAMUR_E5346 } from "../diagnostics/HAMUR_E5346.ts"
import { HAMUR_E5347 } from "../diagnostics/HAMUR_E5347.ts"
import { HAMUR_E5348 } from "../diagnostics/HAMUR_E5348.ts"
import { HAMUR_E5349 } from "../diagnostics/HAMUR_E5349.ts"
import { HAMUR_E5350 } from "../diagnostics/HAMUR_E5350.ts"
import { HAMUR_E5351 } from "../diagnostics/HAMUR_E5351.ts"
import { HAMUR_E5352 } from "../diagnostics/HAMUR_E5352.ts"
import { HAMUR_E5353 } from "../diagnostics/HAMUR_E5353.ts"
import { HAMUR_E5354 } from "../diagnostics/HAMUR_E5354.ts"

const RESERVED = ["collection", "id", "stem", "extension", "body", "excerpt", "headings", "toc"]
const ENTRY_FIELDS = new Set(RESERVED)
const PAGE_FIELDS = new Set([
  ...RESERVED,
  "readingTime",
  "title",
  "description",
  "seo",
  "navigation",
  "draft",
  "path",
  "navigationDirs",
])

export interface IndexContext {
  rootDir: string
  markdown: MarkdownOptions
  siteUrl?: string
  buildDir: string
  /** `<cacheDir>`, where remote sources are cached; default `<rootDir>/node_modules/.cache/hamur`. */
  cacheDir?: string
  /** Hash of everything but an entry that changes how every entry parses; a different one drops the last build's index. */
  digest: string
  /** Where `image()` writes the files it resolves; without it `image()` fails. */
  images?: ImageOutput
  /** `hamur dev` keeps drafts; every build leaves them out. */
  dev: boolean
  /** `content.csv` with its defaults. */
  csv?: CsvOptions
  log(message: string): void
  logger?: Logger
  /** Replaces `hamur/markdown`'s `parseMarkdown`. */
  parseMarkdown?: typeof parseMarkdown
  /** `content.config.ts`'s `transformers`. */
  transformers?: readonly Transformer[]
  /** Filled with each entry's file, by `<collection>\0<id>`, for `content.raw` and `content.llms`. */
  files?: Map<string, string>
  /** Filled with each entry's loader body, by `<collection>\0<id>`, for `content.raw: "body"`. */
  bodies?: Map<string, string>
  /** The `content:file:*` hooks. */
  hooks?: {
    beforeParse(file: ContentFile, collection: string): Promise<void>
    afterParse(file: ContentFile, entry: ContentEntry, collection: string): Promise<void>
  }
}

type Fields = Record<string, unknown>

const isObject = (value: unknown): value is Fields =>
  value !== null && typeof value === "object" && !Array.isArray(value)

const pathOf = (path: StandardSchemaV1.Issue["path"]): string =>
  (path ?? []).map((segment) => String(typeof segment === "object" ? segment.key : segment)).join(".")

const at = (shown: string, path: string): string => (path ? `${shown}: ${path}: ` : `${shown}: `)

/** A value of the index is JSON; a `Date` becomes its ISO string. */
export function toJson(value: unknown, shown: string, path: string[] = []): unknown {
  if (value === null || typeof value === "string" || typeof value === "boolean" || typeof value === "number")
    return value
  if (value instanceof Date) return value.toISOString()
  if (Array.isArray(value))
    return value.map((item, index) => (item === undefined ? null : toJson(item, shown, [...path, String(index)])))
  if (typeof value === "object") {
    const proto = Object.getPrototypeOf(value)
    if (proto === Object.prototype || proto === null) {
      const out: Fields = {}
      for (const [key, item] of Object.entries(value))
        if (item !== undefined) out[key] = toJson(item, shown, [...path, key])
      return out
    }
  }
  const kind = typeof value === "object" ? ((value as object).constructor?.name ?? "object") : typeof value
  throw new ContentError(HAMUR_E5343, { at: at(shown, path.join(".")), kind })
}

async function validate(
  schema: StandardSchemaV1 | undefined,
  data: Fields,
  shown: string,
  item: string | undefined,
  images: ReturnType<typeof entryImages>,
): Promise<Fields> {
  let output: unknown = data
  if (schema) {
    const result = await withImages(images, async () => schema["~standard"].validate(data))
    if (result.issues) {
      throw new ContentError(HAMUR_E5344, {
        issues: result.issues
          .map((issue) => `${at(shown, [item, pathOf(issue.path)].filter(Boolean).join("."))}${issue.message}`)
          .join("\n"),
      })
    }
    output = result.value
  }
  if (!isObject(output)) throw new ContentError(HAMUR_E5345, { at: at(shown, item ?? "") })
  return toJson(output, shown, item === undefined ? [] : [item]) as Fields
}

function checkReserved(data: Fields, shown: string, kind: string): void {
  for (const field of RESERVED)
    if (Object.hasOwn(data, field)) throw new ContentError(HAMUR_E5346, { shown, kind, field })
}

const without = (data: Fields, keys: Set<string>): Fields =>
  Object.fromEntries(Object.entries(data).filter(([key]) => !keys.has(key)))

const extensionOf = (file: string): string => {
  const dot = file.lastIndexOf(".")
  return dot > file.lastIndexOf("/") ? file.slice(dot + 1) : ""
}

const shownOf = (ctx: IndexContext, loader: string, id: string, file: string | undefined): string =>
  file ? relative(ctx.rootDir, file).split(sep).join("/") : `content: loader "${loader}", entry "${id}"`

const digestOf = (value: string | Uint8Array): string => Bun.hash(value).toString(36)

/** Outputs of `parseData`, which `store.set` does not validate again. */
const validated = new WeakSet<object>()

/** The text of the fields the build may make, as `entry` has it. */
const textFields = (entry: ContentEntry): Record<GeneratedField, unknown> => {
  const { title, description, seo } = entry as Fields
  const own: Fields = isObject(seo) ? seo : {}
  return { title, description, "seo.title": own.title, "seo.description": own.description }
}

/** The fields of a page its file does not write: neither its front matter nor the `data` its schema gives. */
function unwrittenFields(data: Fields, frontmatter: Fields): GeneratedField[] {
  const seo = isObject(data.seo) ? data.seo : {}
  return (["title", "description"] as const).flatMap((field) => [
    ...(typeof data[field] === "string" || typeof frontmatter[field] === "string" ? [] : [field]),
    ...(Object.hasOwn(seo, field) ? [] : [`seo.${field}` as const]),
  ])
}

async function buildEntry(
  input: LoaderEntry,
  loader: string,
  collection: CollectionDefinition,
  ctx: IndexContext,
  withImage: Set<string>,
): Promise<ContentEntry> {
  const shown = shownOf(ctx, loader, input.id, input.file)
  const extension = input.file ? extensionOf(input.file) : ""
  const stem = input.stem ?? input.id
  const label = input.file && input.id.startsWith(`${stem}/`) ? input.id.slice(stem.length + 1) : undefined
  const page = collection.type === "page"
  const done = validated.has(input.data)
  let parsed: MarkdownDocument | undefined
  let fields = input.data
  if (page || input.body !== undefined) {
    const options: ParseMarkdownOptions = {
      ...(page ? { ...ctx.markdown, ...(ctx.siteUrl === undefined ? {} : { siteUrl: ctx.siteUrl }) } : {}),
      ...(input.file ? { file: shown } : {}),
    }
    parsed = await (ctx.parseMarkdown ?? parseMarkdown)(input.body ?? "", options)
    if (!done) fields = { ...parsed.frontmatter, ...input.data }
  }
  if (!done) checkReserved(fields, shown, extension === "md" ? "frontmatter" : "data")
  const images = entryImages(input.file, ctx.images)
  const data = done ? fields : await validate(collection.schema, fields, shown, label, images)
  if (images.used) withImage.add(input.id)
  if (!page || !parsed)
    return { collection: "", id: input.id, stem, extension, ...without(data, ENTRY_FIELDS) } as DataEntry
  const title = titleOf(data, parsed)
  const description = descriptionOf(data, parsed)
  const entry = {
    collection: "",
    id: input.id,
    stem,
    extension,
    path: typeof data.path === "string" && data.path.startsWith("/") ? data.path : (input.path ?? `/${input.id}`),
    title,
    description,
    seo: seoOf(data.seo, { title, description }),
    navigation: navigationFieldOf(data),
    draft: draftOf(data),
    ...(input.navigationDirs ? { navigationDirs: input.navigationDirs } : {}),
    ...without(data, PAGE_FIELDS),
    body: parsed.ast,
    excerpt: parsed.excerpt,
    headings: parsed.headings,
    toc: parsed.toc,
    readingTime: parsed.readingTime,
  } as PageEntry
  setGenerated(entry, unwrittenFields(data, parsed.frontmatter))
  return entry
}

/**
 * The transformers' `transform` in list order, then the `content:file:afterParse` hooks; the result is JSON again. A field one of them
 * changed is no longer one the build made.
 */
async function finishEntry(
  built: ContentEntry,
  input: LoaderEntry,
  name: string,
  shown: string,
  ctx: IndexContext,
): Promise<ContentEntry> {
  let entry = { ...built, collection: name } as ContentEntry
  const before = textFields(built)
  const withRecord = (finished: ContentEntry): ContentEntry => {
    const after = textFields(finished)
    const isKept = (field: GeneratedField) => after[field] === before[field]
    setGenerated(
      finished,
      generatedIn(built).filter((field) => isKept(field) && isKept(field.replace("seo.", "") as GeneratedField)),
    )
    return finished
  }
  const transformers = (ctx.transformers ?? []).filter((item) => item.transform !== undefined)
  if (!transformers.length && !ctx.hooks) return withRecord(entry)
  for (const transformer of transformers) {
    let result: unknown
    try {
      result = await transformer.transform!(entry)
    } catch (error) {
      throw new ContentError(HAMUR_E5347, {
        shown,
        transformer: transformer.name,
        error: error instanceof Error ? error.message : String(error),
      })
    }
    if (!isObject(result))
      throw new ContentError(HAMUR_E5348, { shown, transformer: transformer.name, hook: "transform" })
    entry = result as ContentEntry
  }
  if (ctx.hooks) {
    try {
      await ctx.hooks.afterParse(
        { id: input.id, path: shown, extension: extensionOf(input.file ?? ""), body: input.body ?? "" },
        entry,
        name,
      )
    } catch (error) {
      throw new ContentError(HAMUR_E5349, { shown, error: error instanceof Error ? error.message : String(error) })
    }
  }
  return withRecord(toJson(entry, shown) as ContentEntry)
}

interface IndexFile {
  version: 2
  digest: string
  meta: Record<string, string>
  entries: Array<{ digest: string | null; entry: ContentEntry; generated?: readonly GeneratedField[]; images?: true }>
}

export const fileKey = (collection: string, id: string): string => `${collection}\0${id}`

const indexPath = (ctx: IndexContext, name: string): string => join(ctx.buildDir, "content", `${name}.json`)

async function readIndexFile(ctx: IndexContext, name: string): Promise<IndexFile | undefined> {
  try {
    const file = JSON.parse(await Bun.file(indexPath(ctx, name)).text()) as Partial<IndexFile>
    return file.version === 2 && file.digest === ctx.digest && Array.isArray(file.entries) && isObject(file.meta)
      ? (file as IndexFile)
      : undefined
  } catch {
    return undefined
  }
}

/** One collection's entries in loader order, drafts left out of a build; an entry whose digest equals the last build's is not parsed again. */
export async function collectionEntries(
  name: string,
  collection: CollectionDefinition,
  ctx: IndexContext,
): Promise<ContentEntry[]> {
  const { loader: custom, source } = collection
  const loader = custom ?? sourceLoader(source!, ctx.cacheDir)
  const last = await readIndexFile(ctx, name)
  const lastEntries = new Map((last?.entries ?? []).map((item) => [item.entry.id, item]))
  const inputs = new Map<string, LoaderEntry>()
  const withImage = new Set<string>()
  const meta = new Map(Object.entries(last?.meta ?? {}))
  const loaderContext: LoaderContext = {
    collection: name,
    type: collection.type,
    rootDir: ctx.rootDir,
    store: {
      set: (entry) => void inputs.set(entry.id, entry),
      delete: (id) => void inputs.delete(id),
      keys: () => [...inputs.keys()],
      clear: () => inputs.clear(),
    },
    meta: { get: (key) => meta.get(key), set: (key, value) => void meta.set(key, value) },
    async parseData({ id, data, file }) {
      const shown = shownOf(ctx, loader.name, id, file)
      if (!isObject(data)) throw new ContentError(HAMUR_E5350, { place: shown })
      checkReserved(data, shown, "data")
      const images = entryImages(file, ctx.images)
      const output = await validate(collection.schema, data, shown, undefined, images)
      if (images.used) withImage.add(id)
      validated.add(output)
      return output
    },
    parseMarkdown: (text, options) =>
      (ctx.parseMarkdown ?? parseMarkdown)(text, {
        ...ctx.markdown,
        ...(ctx.siteUrl === undefined ? {} : { siteUrl: ctx.siteUrl }),
        ...options,
      }),
    digest: digestOf,
    csv: ctx.csv ?? DEFAULT_CSV,
    logger: ctx.logger ?? useLogger("content"),
    transformers: ctx.transformers ?? [],
    async beforeParse(file) {
      if (!ctx.hooks) return file.body
      try {
        await ctx.hooks.beforeParse(file, name)
      } catch (error) {
        throw new ContentError(HAMUR_E5351, {
          file: file.path,
          error: error instanceof Error ? error.message : String(error),
        })
      }
      if (typeof file.body !== "string") throw new ContentError(HAMUR_E5352, { file: file.path })
      return file.body
    },
  }
  try {
    await loader.load(loaderContext)
  } catch (error) {
    if (error instanceof ContentError) throw error
    throw new ContentError(HAMUR_E5353, { loader: loader.name, error: (error as Error).message })
  }
  const built: Array<{ input: LoaderEntry; entry: ContentEntry; shown: string }> = []
  for (const input of inputs.values()) {
    const cached = input.digest === undefined ? undefined : lastEntries.get(input.id)
    const reuse = cached !== undefined && cached.images !== true && cached.digest === input.digest
    const shown = shownOf(ctx, loader.name, input.id, input.file)
    const entry = reuse
      ? ({ ...cached.entry, collection: name } as ContentEntry)
      : await finishEntry(await buildEntry(input, loader.name, collection, ctx, withImage), input, name, shown, ctx)
    if (reuse) setGenerated(entry, cached.generated ?? [])
    built.push({ input, entry, shown })
  }
  if (ctx.files) for (const { input } of built) if (input.file) ctx.files.set(fileKey(name, input.id), input.file)
  if (ctx.bodies)
    for (const { input } of built) if (input.body !== undefined) ctx.bodies.set(fileKey(name, input.id), input.body)
  const file: IndexFile = {
    version: 2,
    digest: ctx.digest,
    meta: Object.fromEntries(meta),
    entries: built.map(({ input, entry }) => ({
      digest: input.digest ?? null,
      entry,
      ...(generatedIn(entry).length ? { generated: generatedIn(entry) } : {}),
      ...(withImage.has(input.id) ? { images: true as const } : {}),
    })),
  }
  await Bun.write(indexPath(ctx, name), JSON.stringify(file))
  if (collection.type === "data") return built.map(({ entry }) => entry)
  const kept = ctx.dev ? built : built.filter(({ entry }) => !(entry as PageEntry).draft)
  const drafts = built.length - kept.length
  if (drafts) ctx.log(`${name}: ${drafts} ${drafts === 1 ? "draft" : "drafts"} left out`)
  const paths = new Map<string, string>()
  for (const { entry, shown } of kept) {
    const path = (entry as PageEntry).path
    const other = paths.get(path)
    if (other !== undefined) throw new ContentError(HAMUR_E5354, { other, shown, path })
    paths.set(path, shown)
  }
  return kept.map(({ entry }) => entry)
}

/** Every collection's entries read from files or a loader, built once per build context; a collection of rows only is not in it. */
export async function buildIndex(config: ContentConfig, ctx: IndexContext): Promise<Record<string, ContentEntry[]>> {
  const index: Record<string, ContentEntry[]> = {}
  for (const [name, collection] of Object.entries(config.collections))
    if (!rowsOnly(collection)) index[name] = await collectionEntries(name, collection, ctx)
  return index
}

export interface ContentIndex {
  /** Every collection's entries, read once per build and kept for the process in `hamur dev`. */
  read(): Promise<Record<string, ContentEntry[]>>
  /** The file an entry was read from, when its loader gave one. */
  file(collection: string, id: string): string | undefined
  /** The Markdown the entry's loader gave as `body`, frontmatter included. */
  body(collection: string, id: string): string | undefined
  /** The entry of a mixed collection that a static build merged is a row's, or a file entry a row changed. */
  fromRow(collection: string, id: string): boolean
  /** `hamur dev`: runs the collection's loader again, parses the entries whose digest changed and keeps the result. */
  rebuild(name: string): Promise<ContentEntry[]>
  /** `hamur dev`: forgets a failed `read`, so the next one starts again. */
  reset(): void
}

/** `hamur dev`: the file `#hamur/content/store` reads a collection from, written whole and renamed into place. */
export const devChunkPath = (buildDir: string, name: string): string => join(buildDir, "content", "dev", `${name}.json`)

async function writeDevChunk(buildDir: string, name: string, entries: ContentEntry[]): Promise<void> {
  const path = devChunkPath(buildDir, name)
  const chunk: LoadedChunk = { default: entries, generated: entries.map(generatedIn) }
  await Bun.write(`${path}.tmp`, JSON.stringify(chunk))
  await rename(`${path}.tmp`, path)
}

/** Everything of the transformers the index can key on: names, extensions and the source of `parse` and `transform`; what they import is not hashed. */
export function transformersKey(transformers: readonly Transformer[]): string {
  return JSON.stringify(
    transformers.map(({ name, extensions, parse, transform }) => [
      name,
      extensions,
      parse?.toString() ?? null,
      transform?.toString() ?? null,
    ]),
  )
}

const CONTENT_HOOKS = ["content:file:beforeParse", "content:file:afterParse"]

/** The `content:file:*` hooks registered so far, from the config's `hooks` and, as modules install after this one, by watching `hamur.hooks`; hook code itself cannot be hashed. */
function watchContentHooks(hamur: HamurContext): Set<string> {
  const registered = new Set(Object.keys(hamur.options.hooks ?? {}).filter((name) => CONTENT_HOOKS.includes(name)))
  for (const method of ["hook", "hookOnce"] as const) {
    const original = hamur.hooks[method].bind(hamur.hooks)
    hamur.hooks[method] = ((name: string, fn: never) => {
      if (CONTENT_HOOKS.includes(name)) registered.add(name)
      return original(name as never, fn)
    }) as typeof original
  }
  return registered
}

const DEFAULT_CHUNK_SIZE = 1000

/** `content.chunkSize`, a positive integer, 1000 by default. */
export function resolveChunkSize(value: unknown): number {
  if (value === undefined) return DEFAULT_CHUNK_SIZE
  if (typeof value !== "number" || !Number.isInteger(value) || value < 1)
    throw new DiagnosticError(HAMUR_E5338, { value: JSON.stringify(value) })
  return value
}

export interface ChunkRange {
  first: string
  last: string
}

/** Splits entries into chunks of `size` in source order; an empty collection has no chunk. */
export function splitChunks(entries: ContentEntry[], size: number): ContentEntry[][] {
  const chunks: ContentEntry[][] = []
  for (let at = 0; at < entries.length; at += size) chunks.push(entries.slice(at, at + size))
  return chunks
}

export const chunkRangesOf = (chunks: ContentEntry[][]): ChunkRange[] =>
  chunks.map((chunk) => ({ first: chunk[0]!.id, last: chunk.at(-1)!.id }))

/** `#hamur/content/chunks/<name>.json` is the whole collection (the client's chunk); the server imports `<name>.<n>`, chunks of `content.chunkSize` entries, on the collection's first read. */
export function setupIndex(hamur: HamurContext, config: ContentConfig, options: ContentOptions = {}): ContentIndex {
  const { rootDir, buildDir, cacheDir, markdown, site, dev } = hamur.options
  const chunkSize = resolveChunkSize(options.chunkSize)
  const logger = useLogger("content")
  const csv = resolveCsv(options.csv)
  const parse = useMarkdownParser()
  const transformers = config.transformers ?? []
  const registered = watchContentHooks(hamur)
  const hooks: NonNullable<IndexContext["hooks"]> = {
    beforeParse: (file, collection) => hamur.hooks.callHook("content:file:beforeParse", { file, collection }),
    afterParse: (file, entry, collection) =>
      hamur.hooks.callHook("content:file:afterParse", { file, entry, collection }),
  }
  const files = new Map<string, string>()
  const bodies = new Map<string, string>()
  const images = setupImages(hamur)
  let context: Promise<IndexContext> | undefined
  const contextOf = () =>
    (context ??= (async () => {
      const text = await Bun.file(join(rootDir, "content.config.ts")).text()
      const digest = digestOf(
        `${text}\0${JSON.stringify(markdown)}\0${site?.url ?? ""}\0${transformersKey(transformers)}\0${[...registered].sort().join(",")}`,
      )
      return {
        rootDir,
        buildDir,
        cacheDir,
        digest,
        csv,
        files,
        bodies,
        images,
        transformers,
        hooks,
        markdown,
        ...(site?.url === undefined ? {} : { siteUrl: site.url }),
        dev,
        log: (message: string) => logger.info(message),
        logger,
        parseMarkdown: parse,
      }
    })())
  const rowNames = runTimeRows(config, hamur)
  const mixedNames = runTimeMixed(config, hamur)
  const mergedAtBuild = (name: string) => isMixed(config.collections[name]!) && !mixedNames.has(name)
  let index: Promise<Record<string, ContentEntry[]>> | undefined
  const readFiles = () =>
    (index ??= (async () => {
      const entries = await buildIndex(config, await contextOf())
      if (dev) for (const [name, list] of Object.entries(entries)) await writeDevChunk(buildDir, name, list)
      return entries
    })())
  let withRows: Promise<Record<string, ContentEntry[]>> | undefined
  const changed = new Set<string>()
  const read = () =>
    (withRows ??= (async () => {
      const entries = { ...(await readFiles()) }
      for (const [name, collection] of Object.entries(config.collections)) {
        if (rowsOnly(collection) && !rowNames.has(name)) entries[name] = await rowsAtBuild(name, collection)
        else if (mergedAtBuild(name)) {
          const merged = await mixedAtBuild(name, entries[name]!)
          for (const id of rowEntryIds(entries[name]!, merged)) changed.add(fileKey(name, id))
          entries[name] = merged
        }
      }
      return entries
    })())
  const rebuild = async (name: string): Promise<ContentEntry[]> => {
    const current = await read()
    const entries = await collectionEntries(name, config.collections[name]!, await contextOf())
    current[name] = entries
    if (dev) await writeDevChunk(buildDir, name, entries)
    return entries
  }
  hamur.hooks.hook("build:before", async () => {
    await read()
  })
  if (dev) read().catch(() => {})
  for (const name of Object.keys(config.collections)) {
    if (rowNames.has(name)) continue
    addTemplate({
      filename: `content/chunks/${name}.json`,
      getContents: async () => JSON.stringify((await read())[name]),
    })
  }
  const ranges: Record<string, ChunkRange[]> = {}
  if (!dev) {
    hamur.hooks.hook("templates:extend", async () => {
      for (const [name, entries] of Object.entries(await readFiles())) {
        if (mergedAtBuild(name)) continue
        const chunks = splitChunks(entries, chunkSize)
        ranges[name] = chunkRangesOf(chunks)
        chunks.forEach((chunk, at) =>
          addTemplate({
            filename: `content/chunks/${name}.${at}`,
            getContents: () => dataModule(chunk, mixedNames.has(name) ? { generated: chunk.map(generatedIn) } : {}),
          }),
        )
      }
    })
  }
  const resolver = createResolver(import.meta.url)
  const store = resolver.resolve("../runtime/store.ts")
  const devStore = resolver.resolve("../runtime/dev-store.ts")
  addTemplate({
    filename: "content/store",
    getContents: async (_hamur, module) => {
      if (!dev) return storeModule(config, module.importPath(store), undefined, ranges, rowNames, mixedNames)
      await read()
      return storeModule(config, store, { module: devStore, buildDir }, undefined, rowNames, mixedNames)
    },
  })
  return {
    read,
    rebuild,
    file: (collection, id) => files.get(fileKey(collection, id)),
    body: (collection, id) => bodies.get(fileKey(collection, id)),
    fromRow: (collection, id) => changed.has(fileKey(collection, id)),
    reset: () => void (index = withRows = undefined),
  }
}

/**
 * `#hamur/content/store`; in `hamur dev` each collection is read from its dev file on every query. A collection of `rows` has no
 * chunk: its queries go to the db store. One of `mixed` has its file chunks and is marked `mixed`: the db store merges its rows.
 */
export function storeModule(
  config: ContentConfig,
  store: string,
  dev?: { module: string; buildDir: string },
  chunks?: Record<string, ChunkRange[]>,
  rows: ReadonlySet<string> = new Set(),
  mixed: ReadonlySet<string> = new Set(),
): string {
  const collections = Object.entries(config.collections).map(([name, { type, expose = true, order }]) => {
    if (rows.has(name))
      return `  ${JSON.stringify(name)}: ${JSON.stringify({ type, expose, ...(order ? { order } : {}), store: "db" })},`
    const meta = JSON.stringify({
      type,
      expose,
      ...(order ? { order } : {}),
      ...(mixed.has(name) ? { mixed: true } : {}),
    }).slice(0, -1)
    const ranges = chunks?.[name]
    if (ranges) {
      const list = ranges.map(
        ({ first, last }, at) =>
          `{ first: ${JSON.stringify(first)}, last: ${JSON.stringify(last)}, load: () => import(${JSON.stringify(`#hamur/content/chunks/${name}.${at}`)}) }`,
      )
      return `  ${JSON.stringify(name)}: ${meta}, chunks: [${list.join(", ")}] },`
    }
    const load = dev
      ? `devChunk(${JSON.stringify(devChunkPath(dev.buildDir, name))})`
      : `() => import(${JSON.stringify(`#hamur/content/chunks/${name}.json`)})`
    return `  ${JSON.stringify(name)}: ${meta}, load: ${load} },`
  })
  return [
    `import { createStore } from ${JSON.stringify(store)};`,
    ...(dev ? [`import { devChunk } from ${JSON.stringify(dev.module)};`] : []),
    "",
    "export default createStore({",
    ...collections,
    dev ? "}, { cache: false });" : "});",
    "",
  ].join("\n")
}
