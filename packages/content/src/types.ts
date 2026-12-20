import type { MarkdownDocument, MdHeading, MdRoot, TocLink } from "hamur/markdown"
import type { QueryCondition } from "./runtime/query.ts"
import type { Logger, StandardSchemaV1 } from "hamur/server"

/** Globs relative to `cwd`, which is relative to `<rootDir>/content`. */
export interface SourceOptions {
  include: string
  repository?: never
  exclude?: string[]
  /** The path prefix of a page collection; default `/`. */
  prefix?: string
  cwd?: string
}

/** Files of a GitHub or GitLab repository, downloaded at build; the globs are relative to the repository's root. */
export interface RemoteSourceOptions {
  /** `https://github.com/<org>/<repo>` or `https://gitlab.com/<group>/<project>`. */
  repository: string
  /** Default the repository's default branch; set `branch` or `tag`, not both. */
  branch?: string
  tag?: string
  include: string
  exclude?: string[]
  /** The path prefix of a page collection; default `/`. */
  prefix?: string
  cwd?: never
  /** Sent as a header only (`Authorization: Bearer` on GitHub, `PRIVATE-TOKEN` on GitLab); never logged or cached. */
  auth?: { token: string }
}

export type CollectionSource =
  string | SourceOptions | RemoteSourceOptions | Array<string | SourceOptions | RemoteSourceOptions>

/** One entry a loader puts in the store. */
export interface LoaderEntry {
  id: string
  /** The entry's fields; validated through the collection's schema unless it is the output of `parseData`. */
  data: Record<string, unknown>
  /** Markdown source, frontmatter included; a page collection parses it into the page fields. */
  body?: string
  /** The entry's file: its extension is the entry's `extension`, and errors name it. */
  file?: string
  /** The same digest as in the last build skips the entry's parse and reuses its index entry. */
  digest?: string
  /** Default `id`. */
  stem?: string
  /** A page's path; default `/<id>`. */
  path?: string
  /** The `.navigation.yml` data of the directories above a page, by directory stem; the glob loader sets it. */
  navigationDirs?: Record<string, Record<string, unknown>>
}

export interface LoaderContext {
  collection: string
  type: "page" | "data"
  rootDir: string
  store: {
    set(entry: LoaderEntry): void
    delete(id: string): void
    keys(): string[]
    clear(): void
  }
  /** Strings kept per collection between builds, in the content index. */
  meta: { get(key: string): string | undefined; set(key: string, value: string): void }
  /** Validates through the collection's schema and returns the output, or throws the validation message. */
  parseData(entry: { id: string; data: unknown; file?: string }): Promise<Record<string, unknown>>
  parseMarkdown(source: string, options?: { file?: string }): Promise<MarkdownDocument>
  digest(value: string | Uint8Array): string
  /** `content.csv` with its defaults: how the file and glob loaders read `.csv`. */
  csv: { delimiter: string; header: boolean }
  logger: Logger
  /** The config's transformers; a loader reads a file whose extension one of their `parse` lists through it. */
  transformers: readonly Transformer[]
  /** Runs the `content:file:beforeParse` hooks, then returns the file's body, which a hook may have changed. */
  beforeParse(file: ContentFile): Promise<string>
}

/** The file a transformer's `parse` and the `content:file:*` hooks read. */
export interface ContentFile {
  /** The entry id the file gives. */
  id: string
  /** From the root, with `/`: `content/notes/a.txt`. */
  path: string
  /** Without the dot. */
  extension: string
  /** The file's text. */
  body: string
}

/** `defineTransformer`'s argument. */
export interface Transformer {
  name: string
  /** With the dot: `[".adoc"]`. With `parse`, the extensions are read from every collection's sources. */
  extensions: string[]
  /** Reads a file of one of `extensions` into the entry's fields; a string `body` field is the Markdown a page collection parses. */
  parse?(file: ContentFile): Record<string, unknown> | Promise<Record<string, unknown>>
  /** Runs on every parsed entry after the schema, in list order, and returns the entry. */
  transform?(entry: ContentEntry): Record<string, unknown> | Promise<Record<string, unknown>>
}

export interface ContentLoader {
  name: string
  load(ctx: LoaderContext): Promise<void>
}

/** Who may read the published entries of a collection: every visitor, who is signed in, or whom the policy action `Cms::view` allows. */
export type CollectionRead = "everyone" | "signedIn" | "policy"

interface CollectionBase {
  type: "page" | "data"
  /** Validates each entry's frontmatter or data at build; its output replaces the input. */
  schema?: StandardSchemaV1
  /** `false` keeps the collection server-only; default `true`. */
  expose?: boolean
  /** Who may read the published entries, wherever they show; default `"everyone"`. */
  read?: CollectionRead
  /** The collection's default order; default the source order. */
  order?: [field: string, direction: "ASC" | "DESC"]
  /** `"db"`: the entries are rows the store of `@hamur/cms` holds, read and written at run time. */
  store?: "db"
}

export type CollectionDefinition = CollectionBase &
  (
    | { source: CollectionSource; loader?: never }
    | { loader: ContentLoader; source?: never; store?: never }
    | { store: "db"; source?: never; loader?: never }
  )

/** How long a live result may be reused, and what it depends on. */
export interface CacheHint {
  tags?: string[]
  /** Seconds; with it, `getLiveCollection` and `getLiveEntry` keep the result in the `cache` storage mount that long. */
  maxAge?: number
  lastModified?: Date
}

/** One entry a live loader returns. */
export interface LiveLoaderEntry<D extends object = Record<string, unknown>> {
  id: string
  /** Validated through the collection's schema when it has one. */
  data: D
  /** Markdown source (parsed on the bun preset only) or a Markdown AST. */
  body?: string | MdRoot
  cacheHint?: CacheHint
}

/** Fetches a live collection at request time. */
export interface LiveLoader<CollectionFilter = any, EntryFilter = any, D extends object = object> {
  name?: string
  loadCollection(
    filter: CollectionFilter,
  ):
    | { entries: LiveLoaderEntry<D>[]; cacheHint?: CacheHint }
    | Promise<{ entries: LiveLoaderEntry<D>[]; cacheHint?: CacheHint }>
  loadEntry(filter: EntryFilter): LiveLoaderEntry<D> | undefined | Promise<LiveLoaderEntry<D> | undefined>
}

/** What `defineLiveCollection` returns; never written into the content index. */
export interface LiveCollectionDefinition<
  L extends LiveLoader = LiveLoader,
  S extends StandardSchemaV1 | undefined = StandardSchemaV1 | undefined,
> {
  live: true
  loader: L
  schema?: S
}

export interface ContentConfig<
  C extends Record<string, CollectionDefinition | LiveCollectionDefinition> = Record<string, CollectionDefinition>,
> {
  collections: C
  /** Code that reads more file types or reshapes every entry. */
  transformers?: Transformer[]
}

/** `content.config.ts` as the build reads it: the live collections apart from the others. */
export interface LoadedContentConfig extends ContentConfig {
  live: Record<string, LiveCollectionDefinition>
}

/** What `content()` takes. */
export interface ContentOptions {
  /** How `queryCollection` runs in the browser: `"api"` posts to `/_hamur/content/query`, `"local"` fetches the collection once. Default `"api"`, `"local"` on a static preset. */
  clientQuery?: "api" | "local"
  /** The page collections that get a search index at build; each must be exposed. Default `false`. */
  search?: { collections: string[] } | false
  /** Entries per chunk of a collection in the server bundle: a positive integer. Default `1000`. */
  chunkSize?: number
  /** How `.csv` files are read: `delimiter` one character, default `","`; `header` whether the first row names the columns, default `true`. */
  csv?: { delimiter?: string; header?: boolean }
  /** Adds the `path` of every page entry to the prerender routes. Default `true` on a static preset, else `false`. */
  prerender?: boolean
  /** Serves each page entry's source at `<path>.md`: `true` the file on disk, `"body"` the Markdown its loader gave. Default `false`. */
  raw?: boolean | "body"
  /** Serves `/llms.txt` and `/llms-full.txt` from page collections. */
  llms?: LlmsOptions
  /** `rest` serves `GET /api/_content/<collection>` for every exposed collection; `graphql` adds them to the app's GraphQL schema. Both default `false`. */
  api?: { rest?: boolean; graphql?: boolean }
}

/** The `llms.txt` of the site. */
export interface LlmsOptions {
  title: string
  description?: string
  sections: Array<{
    title: string
    /** A page collection. */
    collection: string
    /** A condition or conditions joined by `AND`; default every page of the collection. */
    where?: QueryCondition | QueryCondition[]
  }>
}

/** The fields every entry has, without the index signature that lets an untyped entry carry any other field. */
export interface DataFields {
  /** The name of the collection the entry belongs to. */
  collection: string
  /** The stem, or `<stem>/<index>` for an item of an array file. */
  id: string
  /** The file's path below the source's `cwd` without its extension, number prefixes kept. */
  stem: string
  extension: string
}

export interface PageFields extends DataFields {
  path: string
  title: string | undefined
  description: string | undefined
  seo: { title?: string; description?: string; [field: string]: unknown }
  navigation: boolean | { title?: string; icon?: string }
  draft: boolean
  navigationDirs?: Record<string, Record<string, unknown>>
  body: MdRoot
  excerpt: MdRoot | undefined
  headings: MdHeading[]
  toc: TocLink[]
  readingTime: number
}

export interface DataEntry extends DataFields {
  [field: string]: unknown
}

export interface PageEntry extends DataEntry, PageFields {}

/** A schema output as the index stores it: JSON, so a `Date` is its ISO string. */
export type Serialized<T> = T extends Date
  ? string
  : T extends (...args: never[]) => unknown
    ? T
    : T extends object
      ? { [K in keyof T]: Serialized<T[K]> }
      : T

/** The item type of a collection definition: its page or data fields and the schema's output; `Record<string, unknown>` without a schema. */
export type CollectionItemOf<D> = (D extends { type: "page" } ? PageFields : DataFields) &
  (D extends { schema: infer S extends StandardSchemaV1 }
    ? Serialized<StandardSchemaV1.InferOutput<S>>
    : Record<string, unknown>)

export type ContentEntry = PageEntry | DataEntry

type LiveSchemaOf<D> = D extends { schema?: infer S } ? Exclude<S, undefined> : never
type LiveLoaderDataOf<D> = D extends { loader: { loadEntry(filter: any): infer R } }
  ? NonNullable<Awaited<R>> extends { data: infer T }
    ? T
    : Record<string, unknown>
  : Record<string, unknown>

/** The `data` of a live collection's entry: the schema's output, else the loader's `data`, with `Date` written as `string`. */
export type LiveCollectionItemOf<D> = [LiveSchemaOf<D>] extends [never]
  ? Serialized<LiveLoaderDataOf<D>>
  : LiveSchemaOf<D> extends StandardSchemaV1
    ? Serialized<StandardSchemaV1.InferOutput<LiveSchemaOf<D>>>
    : Serialized<LiveLoaderDataOf<D>>

/** An entry `getLiveCollection` and `getLiveEntry` give. */
export interface LiveEntry<T = Record<string, unknown>> {
  id: string
  data: T
  /** The loader's Markdown AST, or its Markdown source parsed. */
  body?: MdRoot
  cacheHint?: CacheHint
}

export type LiveCollectionResult<T = Record<string, unknown>> =
  | { entries: LiveEntry<T>[]; error: undefined; cacheHint: CacheHint }
  | { entries: undefined; error: Error; cacheHint: CacheHint }

export type LiveEntryResult<T = Record<string, unknown>> =
  | { entry: LiveEntry<T> | undefined; error: undefined; cacheHint: CacheHint }
  | { entry: undefined; error: Error; cacheHint: CacheHint }
