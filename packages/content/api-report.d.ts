// Written by scripts/api-report.ts from the declarations tsc emits for each entry point; run bun run api-report after a change.

// @hamur/content
declare module "@hamur/content" {
  export interface CacheHint {
    tags?: string[]
    maxAge?: number
    lastModified?: Date
  }
  interface CollectionBase {
    type: "page" | "data"
    schema?: StandardSchemaV1
    expose?: boolean
    read?: CollectionRead
    order?: [field: string, direction: "ASC" | "DESC"]
    store?: "db"
  }
  export type CollectionDefinition = CollectionBase &
    (
      | {
          source: CollectionSource
          loader?: never
        }
      | {
          loader: ContentLoader
          source?: never
          store?: never
        }
      | {
          store: "db"
          source?: never
          loader?: never
        }
    )
  export type CollectionField<N extends string> = keyof CollectionItem<N> & string
  export type CollectionItem<N extends string> = N extends keyof HamurContentCollections
    ? HamurContentCollections[N]
    : N extends keyof HamurRunTimeCollections
      ? HamurRunTimeCollections[N]
      : ContentEntry
  export type CollectionItemOf<D> = (D extends {
    type: "page"
  }
    ? PageFields
    : DataFields) &
    (D extends {
      schema: infer S extends StandardSchemaV1
    }
      ? Serialized<StandardSchemaV1.InferOutput<S>>
      : Record<string, unknown>)
  export type CollectionName = keyof HamurContentCollections extends never
    ? string
    : keyof HamurContentCollections & string
  type CollectionRead = "everyone" | "signedIn" | "policy"
  export type CollectionSource =
    string | SourceOptions | RemoteSourceOptions | Array<string | SourceOptions | RemoteSourceOptions>
  export interface ContentConfig<
    C extends Record<string, CollectionDefinition | LiveCollectionDefinition> = Record<string, CollectionDefinition>,
  > {
    collections: C
    transformers?: Transformer[]
  }
  export type ContentEntry = PageEntry | DataEntry
  interface ContentFailure {
    collection: string
    file: string
    message: string
  }
  export interface ContentFile {
    id: string
    path: string
    extension: string
    body: string
  }
  interface ContentFixed {
    collection: string
    file: string
  }
  export interface ContentImage {
    src: string
    width: number
    height: number
    format: ImageMeta["format"]
  }
  export interface ContentLoader {
    name: string
    load(ctx: LoaderContext): Promise<void>
  }
  export interface ContentOptions {
    clientQuery?: "api" | "local"
    search?:
      | {
          collections: string[]
        }
      | false
    chunkSize?: number
    csv?: {
      delimiter?: string
      header?: boolean
    }
    prerender?: boolean
    raw?: boolean | "body"
    llms?: LlmsOptions
    api?: {
      rest?: boolean
      graphql?: boolean
    }
  }
  interface ContentUpdate {
    collection: string
    id: string
  }
  export interface DataEntry extends DataFields {
    [field: string]: unknown
  }
  export interface DataFields {
    collection: string
    id: string
    stem: string
    extension: string
  }
  export interface GlobOptions {
    pattern: string
    base?: string
    exclude?: string[]
    prefix?: string
  }
  export interface HamurContentCollections {}
  export interface HamurLiveCollections {}
  export interface HamurRunTimeCollections {}
  export interface LiveCollectionDefinition<
    L extends LiveLoader = LiveLoader,
    S extends StandardSchemaV1 | undefined = StandardSchemaV1 | undefined,
  > {
    live: true
    loader: L
    schema?: S
  }
  export type LiveCollectionFilter<N extends string> =
    LiveDefinitionOf<N> extends {
      loader: {
        loadCollection(filter: infer F): unknown
      }
    }
      ? F
      : unknown
  export type LiveCollectionItem<N extends string> = N extends keyof HamurLiveCollections
    ? LiveCollectionItemOf<HamurLiveCollections[N]>
    : Record<string, unknown>
  export type LiveCollectionItemOf<D> = [LiveSchemaOf<D>] extends [never]
    ? Serialized<LiveLoaderDataOf<D>>
    : LiveSchemaOf<D> extends StandardSchemaV1
      ? Serialized<StandardSchemaV1.InferOutput<LiveSchemaOf<D>>>
      : Serialized<LiveLoaderDataOf<D>>
  export type LiveCollectionName = keyof HamurLiveCollections extends never
    ? string
    : keyof HamurLiveCollections & string
  type LiveDefinitionOf<N extends string> = N extends keyof HamurLiveCollections
    ? HamurLiveCollections[N]
    : LiveCollectionDefinition
  export type LiveEntryFilter<N extends string> =
    LiveDefinitionOf<N> extends {
      loader: {
        loadEntry(filter: infer F): unknown
      }
    }
      ? F
      : unknown
  export interface LiveLoader<CollectionFilter = any, EntryFilter = any, D extends object = object> {
    name?: string
    loadCollection(filter: CollectionFilter):
      | {
          entries: LiveLoaderEntry<D>[]
          cacheHint?: CacheHint
        }
      | Promise<{
          entries: LiveLoaderEntry<D>[]
          cacheHint?: CacheHint
        }>
    loadEntry(filter: EntryFilter): LiveLoaderEntry<D> | undefined | Promise<LiveLoaderEntry<D> | undefined>
  }
  type LiveLoaderDataOf<D> = D extends {
    loader: {
      loadEntry(filter: any): infer R
    }
  }
    ? NonNullable<Awaited<R>> extends {
        data: infer T
      }
      ? T
      : Record<string, unknown>
    : Record<string, unknown>
  export interface LiveLoaderEntry<D extends object = Record<string, unknown>> {
    id: string
    data: D
    body?: string | MdRoot
    cacheHint?: CacheHint
  }
  type LiveSchemaOf<D> = D extends {
    schema?: infer S
  }
    ? Exclude<S, undefined>
    : never
  export interface LlmsOptions {
    title: string
    description?: string
    sections: Array<{
      title: string
      collection: string
      where?: QueryCondition | QueryCondition[]
    }>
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
    meta: {
      get(key: string): string | undefined
      set(key: string, value: string): void
    }
    parseData(entry: { id: string; data: unknown; file?: string }): Promise<Record<string, unknown>>
    parseMarkdown(
      source: string,
      options?: {
        file?: string
      },
    ): Promise<MarkdownDocument>
    digest(value: string | Uint8Array): string
    csv: {
      delimiter: string
      header: boolean
    }
    logger: Logger
    transformers: readonly Transformer[]
    beforeParse(file: ContentFile): Promise<string>
  }
  export interface LoaderEntry {
    id: string
    data: Record<string, unknown>
    body?: string
    file?: string
    digest?: string
    stem?: string
    path?: string
    navigationDirs?: Record<string, Record<string, unknown>>
  }
  export interface PageEntry extends DataEntry, PageFields {}
  export interface PageFields extends DataFields {
    path: string
    title: string | undefined
    description: string | undefined
    seo: {
      title?: string
      description?: string
      [field: string]: unknown
    }
    navigation:
      | boolean
      | {
          title?: string
          icon?: string
        }
    draft: boolean
    navigationDirs?: Record<string, Record<string, unknown>>
    body: MdRoot
    excerpt: MdRoot | undefined
    headings: MdHeading[]
    toc: TocLink[]
    readingTime: number
  }
  export type PropsSchemaOf<M> = M extends {
    propsSchema: infer S extends StandardSchemaV1
  }
    ? S
    : StandardSchemaV1
  interface QueryCondition {
    field: string
    operator: QueryOperator
    value?: unknown
  }
  type QueryOperator =
    | "="
    | "<>"
    | ">"
    | ">="
    | "<"
    | "<="
    | "IN"
    | "NOT IN"
    | "BETWEEN"
    | "NOT BETWEEN"
    | "IS NULL"
    | "IS NOT NULL"
    | "LIKE"
    | "NOT LIKE"
  export interface RemoteSourceOptions {
    repository: string
    branch?: string
    tag?: string
    include: string
    exclude?: string[]
    prefix?: string
    cwd?: never
    auth?: {
      token: string
    }
  }
  export type Serialized<T> = T extends Date
    ? string
    : T extends (...args: never[]) => unknown
      ? T
      : T extends object
        ? {
            [K in keyof T]: Serialized<T[K]>
          }
        : T
  export interface SourceOptions {
    include: string
    repository?: never
    exclude?: string[]
    prefix?: string
    cwd?: string
  }
  export interface Transformer {
    name: string
    extensions: string[]
    parse?(file: ContentFile): Record<string, unknown> | Promise<Record<string, unknown>>
    transform?(entry: ContentEntry): Record<string, unknown> | Promise<Record<string, unknown>>
  }
  interface ZodElement {
    version: any
    def: any
    deferred: any
    run: any
    parse: any
    traits: Set<string>
    pattern: any
    constr: any
    bag: any
    isst: any
    input: string
    output: ContentImage
  }
  const _default: import("hamur/kit").HamurModule<ContentOptions, ContentOptions>
  export { _default as default }
  export function defineCollection<T extends CollectionDefinition>(collection: T): T
  export function defineContentConfig<C extends Record<string, CollectionDefinition | LiveCollectionDefinition>>(
    config: ContentConfig<C>,
  ): ContentConfig<C>
  export function defineLiveCollection<L extends LiveLoader, S extends StandardSchemaV1>(collection: {
    loader: L
    schema: S
  }): LiveCollectionDefinition<L, S>
  export function defineLiveCollection<L extends LiveLoader>(collection: {
    loader: L
    schema?: undefined
  }): LiveCollectionDefinition<L, undefined>
  export function defineTransformer<T extends Transformer>(transformer: T): T
  export function file(path: string): ContentLoader
  export function fromComponent<M = unknown>(path: string): PropsSchemaOf<M>
  export function glob({ pattern, base, exclude, prefix }: GlobOptions): ContentLoader
  export function image(): StandardSchemaV1<unknown, ContentImage> & {
    _zod: ZodElement
  }
}
declare module "hamur" {
  interface HamurDevEvents {
    "content:update": import("./src/build/dev.ts").ContentUpdate
    "content:error": import("./src/build/dev.ts").ContentFailure
    "content:fixed": import("./src/build/dev.ts").ContentFixed
  }
  interface HamurHooks {
    "content:file:beforeParse": (context: {
      file: import("./src/types.ts").ContentFile
      collection: string
    }) => void | Promise<void>
    "content:file:afterParse": (context: {
      file: import("./src/types.ts").ContentFile
      entry: import("./src/types.ts").ContentEntry
      collection: string
    }) => void | Promise<void>
  }
}

// @hamur/content/render
declare module "@hamur/content/render" {
  interface DataFields {
    collection: string
    id: string
    stem: string
    extension: string
  }
  interface PageFields extends DataFields {
    path: string
    title: string | undefined
    description: string | undefined
    seo: {
      title?: string
      description?: string
      [field: string]: unknown
    }
    navigation:
      | boolean
      | {
          title?: string
          icon?: string
        }
    draft: boolean
    navigationDirs?: Record<string, Record<string, unknown>>
    body: MdRoot
    excerpt: MdRoot | undefined
    headings: MdHeading[]
    toc: TocLink[]
    readingTime: number
  }
  export interface RenderedEntry {
    html: string
    headings: MdHeading[]
    ast: MdRoot
  }
  export function renderEntry(entry: DataFields | PageFields): Promise<RenderedEntry>
}

// @hamur/content/query
declare module "@hamur/content/query" {
  type Chained<B, K extends string> = {
    (field: FieldPath<K>, operator: QueryOperator, value?: unknown): B
    (group: (query: QueryGroupBuilder<K>) => unknown): B
  }
  type CollectionField<N extends string> = keyof CollectionItem<N> & string
  type CollectionItem<N extends string> = N extends keyof HamurContentCollections
    ? HamurContentCollections[N]
    : N extends keyof HamurRunTimeCollections
      ? HamurRunTimeCollections[N]
      : ContentEntry
  type CollectionName = keyof HamurContentCollections extends never ? string : keyof HamurContentCollections & string
  export interface CollectionQuery {
    where?: QueryClause[]
    select?: string[]
    order?: Array<[field: string, direction: QueryDirection]>
    limit?: number
    skip?: number
    locale?: string
    count?: boolean
  }
  export interface CollectionQueryBuilder<T = ContentEntry, S extends string = never, K extends string = string> {
    where: Chained<CollectionQueryBuilder<T, S, K>, K>
    andWhere: Chained<CollectionQueryBuilder<T, S, K>, K>
    orWhere: Chained<CollectionQueryBuilder<T, S, K>, K>
    path(path: string): CollectionQueryBuilder<T, S, K>
    select<F extends FieldPath<K>>(...fields: F[]): CollectionQueryBuilder<T, S | FieldHead<F>, K>
    order(field: FieldPath<K>, direction: QueryDirection): CollectionQueryBuilder<T, S, K>
    locale(code: string): CollectionQueryBuilder<T, S, K>
    limit(limit: number): CollectionQueryBuilder<T, S, K>
    skip(skip: number): CollectionQueryBuilder<T, S, K>
    all(): Promise<QueryResult<T, S>[]>
    first(): Promise<QueryResult<T, S> | undefined>
    count(): Promise<number>
  }
  type ContentEntry = PageEntry | DataEntry
  interface DataEntry extends DataFields {
    [field: string]: unknown
  }
  interface DataFields {
    collection: string
    id: string
    stem: string
    extension: string
  }
  export type FieldHead<F extends string> = F extends `${infer Head}.${string}` ? Head : F
  export type FieldPath<K extends string = string> = K | `${K}.${string}`
  interface HamurContentCollections {}
  interface HamurRunTimeCollections {}
  export type HeadingTag = "h1" | "h2" | "h3" | "h4" | "h5" | "h6"
  export interface NavigationItem {
    title: string
    path: string
    stem: string
    icon?: string
    children?: NavigationItem[]
    [field: string]: unknown
  }
  interface PageEntry extends DataEntry, PageFields {}
  interface PageFields extends DataFields {
    path: string
    title: string | undefined
    description: string | undefined
    seo: {
      title?: string
      description?: string
      [field: string]: unknown
    }
    navigation:
      | boolean
      | {
          title?: string
          icon?: string
        }
    draft: boolean
    navigationDirs?: Record<string, Record<string, unknown>>
    body: MdRoot
    excerpt: MdRoot | undefined
    headings: MdHeading[]
    toc: TocLink[]
    readingTime: number
  }
  export type QueryClause = {
    join: "AND" | "OR"
  } & (QueryCondition | QueryGroup)
  export interface QueryCondition {
    field: string
    operator: QueryOperator
    value?: unknown
  }
  export type QueryDirection = "ASC" | "DESC"
  export interface QueryGroup {
    where: QueryClause[]
  }
  export interface QueryGroupBuilder<K extends string = string> {
    where: Where<K>
    andWhere: Where<K>
    orWhere: Where<K>
  }
  export type QueryOperator =
    | "="
    | "<>"
    | ">"
    | ">="
    | "<"
    | "<="
    | "IN"
    | "NOT IN"
    | "BETWEEN"
    | "NOT BETWEEN"
    | "IS NULL"
    | "IS NOT NULL"
    | "LIKE"
    | "NOT LIKE"
  export type QueryResult<T, S extends string> = [S] extends [never]
    ? T
    : {
        id: string
      } & {
        [K in Exclude<S, "id">]: K extends keyof T ? T[K] : unknown
      }
  export interface SearchSection {
    id: string
    title: string
    titles: string[]
    content: string
    level: number
  }
  export interface SearchSectionsOptions {
    ignoredTags?: string[]
    minHeading?: HeadingTag
    maxHeading?: HeadingTag
  }
  export interface SurroundingsOptions<F extends string = never> {
    before?: number
    after?: number
    fields?: F[]
  }
  type Where<K extends string> = {
    (field: FieldPath<K>, operator: QueryOperator, value?: unknown): QueryGroupBuilder<K>
    (group: (query: QueryGroupBuilder<K>) => unknown): QueryGroupBuilder<K>
  }
  export function findPageBreadcrumb(tree: readonly NavigationItem[], path: string): NavigationItem[]
  export function findPageChildren(tree: readonly NavigationItem[], path: string): NavigationItem[]
  export function findPageHeadline(tree: readonly NavigationItem[], path: string): string | undefined
  export function findPageSiblings(tree: readonly NavigationItem[], path: string): NavigationItem[]
  export function queryCollection<N extends CollectionName>(
    name: N,
  ): CollectionQueryBuilder<CollectionItem<N>, never, CollectionField<N>>
  export function queryCollection<T = ContentEntry>(name: CollectionName): CollectionQueryBuilder<T>
  export function queryCollectionItemSurroundings<N extends CollectionName, F extends string = never>(
    name: N,
    path: string,
    options?: SurroundingsOptions<F>,
  ): Promise<(import("./src/query.ts").QueryResult<CollectionItem<N>, "path" | F> | null)[]>
  export function queryCollectionNavigation(name: CollectionName, extraFields?: string[]): Promise<NavigationItem[]>
  export function queryCollectionSearchSections(
    name: CollectionName,
    options?: SearchSectionsOptions,
  ): Promise<SearchSection[]>
}

// @hamur/content/server
declare module "@hamur/content/server" {
  interface CacheHint {
    tags?: string[]
    maxAge?: number
    lastModified?: Date
  }
  type Chained<B, K extends string> = {
    (field: FieldPath<K>, operator: QueryOperator, value?: unknown): B
    (group: (query: QueryGroupBuilder<K>) => unknown): B
  }
  type CollectionField<N extends string> = keyof CollectionItem<N> & string
  type CollectionItem<N extends string> = N extends keyof HamurContentCollections
    ? HamurContentCollections[N]
    : N extends keyof HamurRunTimeCollections
      ? HamurRunTimeCollections[N]
      : ContentEntry
  type CollectionName = keyof HamurContentCollections extends never ? string : keyof HamurContentCollections & string
  interface CollectionQueryBuilder<T = ContentEntry, S extends string = never, K extends string = string> {
    where: Chained<CollectionQueryBuilder<T, S, K>, K>
    andWhere: Chained<CollectionQueryBuilder<T, S, K>, K>
    orWhere: Chained<CollectionQueryBuilder<T, S, K>, K>
    path(path: string): CollectionQueryBuilder<T, S, K>
    select<F extends FieldPath<K>>(...fields: F[]): CollectionQueryBuilder<T, S | FieldHead<F>, K>
    order(field: FieldPath<K>, direction: QueryDirection): CollectionQueryBuilder<T, S, K>
    locale(code: string): CollectionQueryBuilder<T, S, K>
    limit(limit: number): CollectionQueryBuilder<T, S, K>
    skip(skip: number): CollectionQueryBuilder<T, S, K>
    all(): Promise<QueryResult<T, S>[]>
    first(): Promise<QueryResult<T, S> | undefined>
    count(): Promise<number>
  }
  type Collections = keyof HamurContentCollections | keyof HamurRunTimeCollections
  type ContentEntry = PageEntry | DataEntry
  interface DataEntry extends DataFields {
    [field: string]: unknown
  }
  interface DataFields {
    collection: string
    id: string
    stem: string
    extension: string
  }
  type FieldHead<F extends string> = F extends `${infer Head}.${string}` ? Head : F
  type FieldPath<K extends string = string> = K | `${K}.${string}`
  interface HamurContentCollections {}
  interface HamurLiveCollections {}
  interface HamurRunTimeCollections {}
  export type HeadingTag = "h1" | "h2" | "h3" | "h4" | "h5" | "h6"
  interface LiveCollectionDefinition<
    L extends LiveLoader = LiveLoader,
    S extends StandardSchemaV1 | undefined = StandardSchemaV1 | undefined,
  > {
    live: true
    loader: L
    schema?: S
  }
  type LiveCollectionFilter<N extends string> =
    LiveDefinitionOf<N> extends {
      loader: {
        loadCollection(filter: infer F): unknown
      }
    }
      ? F
      : unknown
  type LiveCollectionItem<N extends string> = N extends keyof HamurLiveCollections
    ? LiveCollectionItemOf<HamurLiveCollections[N]>
    : Record<string, unknown>
  type LiveCollectionItemOf<D> = [LiveSchemaOf<D>] extends [never]
    ? Serialized<LiveLoaderDataOf<D>>
    : LiveSchemaOf<D> extends StandardSchemaV1
      ? Serialized<StandardSchemaV1.InferOutput<LiveSchemaOf<D>>>
      : Serialized<LiveLoaderDataOf<D>>
  type LiveCollectionName = keyof HamurLiveCollections extends never ? string : keyof HamurLiveCollections & string
  export type LiveCollectionResult<T = Record<string, unknown>> =
    | {
        entries: LiveEntry<T>[]
        error: undefined
        cacheHint: CacheHint
      }
    | {
        entries: undefined
        error: Error
        cacheHint: CacheHint
      }
  type LiveDefinitionOf<N extends string> = N extends keyof HamurLiveCollections
    ? HamurLiveCollections[N]
    : LiveCollectionDefinition
  export interface LiveEntry<T = Record<string, unknown>> {
    id: string
    data: T
    body?: MdRoot
    cacheHint?: CacheHint
  }
  type LiveEntryFilter<N extends string> =
    LiveDefinitionOf<N> extends {
      loader: {
        loadEntry(filter: infer F): unknown
      }
    }
      ? F
      : unknown
  export type LiveEntryResult<T = Record<string, unknown>> =
    | {
        entry: LiveEntry<T> | undefined
        error: undefined
        cacheHint: CacheHint
      }
    | {
        entry: undefined
        error: Error
        cacheHint: CacheHint
      }
  interface LiveLoader<CollectionFilter = any, EntryFilter = any, D extends object = object> {
    name?: string
    loadCollection(filter: CollectionFilter):
      | {
          entries: LiveLoaderEntry<D>[]
          cacheHint?: CacheHint
        }
      | Promise<{
          entries: LiveLoaderEntry<D>[]
          cacheHint?: CacheHint
        }>
    loadEntry(filter: EntryFilter): LiveLoaderEntry<D> | undefined | Promise<LiveLoaderEntry<D> | undefined>
  }
  type LiveLoaderDataOf<D> = D extends {
    loader: {
      loadEntry(filter: any): infer R
    }
  }
    ? NonNullable<Awaited<R>> extends {
        data: infer T
      }
      ? T
      : Record<string, unknown>
    : Record<string, unknown>
  interface LiveLoaderEntry<D extends object = Record<string, unknown>> {
    id: string
    data: D
    body?: string | MdRoot
    cacheHint?: CacheHint
  }
  type LiveSchemaOf<D> = D extends {
    schema?: infer S
  }
    ? Exclude<S, undefined>
    : never
  export interface NavigationItem {
    title: string
    path: string
    stem: string
    icon?: string
    children?: NavigationItem[]
    [field: string]: unknown
  }
  interface PageEntry extends DataEntry, PageFields {}
  interface PageFields extends DataFields {
    path: string
    title: string | undefined
    description: string | undefined
    seo: {
      title?: string
      description?: string
      [field: string]: unknown
    }
    navigation:
      | boolean
      | {
          title?: string
          icon?: string
        }
    draft: boolean
    navigationDirs?: Record<string, Record<string, unknown>>
    body: MdRoot
    excerpt: MdRoot | undefined
    headings: MdHeading[]
    toc: TocLink[]
    readingTime: number
  }
  type QueriedName = [Collections] extends [never] ? string : Collections & string
  export interface QueryCollectionOptions {
    asApp?: boolean
  }
  type QueryDirection = "ASC" | "DESC"
  interface QueryGroupBuilder<K extends string = string> {
    where: Where<K>
    andWhere: Where<K>
    orWhere: Where<K>
  }
  type QueryOperator =
    | "="
    | "<>"
    | ">"
    | ">="
    | "<"
    | "<="
    | "IN"
    | "NOT IN"
    | "BETWEEN"
    | "NOT BETWEEN"
    | "IS NULL"
    | "IS NOT NULL"
    | "LIKE"
    | "NOT LIKE"
  type QueryResult<T, S extends string> = [S] extends [never]
    ? T
    : {
        id: string
      } & {
        [K in Exclude<S, "id">]: K extends keyof T ? T[K] : unknown
      }
  export interface SearchHit {
    id: string
    title: string
    titles: string[]
    level: number
    score: number
  }
  export interface SearchOptions {
    limit?: number
  }
  export interface SearchSection {
    id: string
    title: string
    titles: string[]
    content: string
    level: number
  }
  export interface SearchSectionsOptions {
    ignoredTags?: string[]
    minHeading?: HeadingTag
    maxHeading?: HeadingTag
  }
  type Serialized<T> = T extends Date
    ? string
    : T extends (...args: never[]) => unknown
      ? T
      : T extends object
        ? {
            [K in keyof T]: Serialized<T[K]>
          }
        : T
  export interface SurroundingsOptions<F extends string = never> {
    before?: number
    after?: number
    fields?: F[]
  }
  type Where<K extends string> = {
    (field: FieldPath<K>, operator: QueryOperator, value?: unknown): QueryGroupBuilder<K>
    (group: (query: QueryGroupBuilder<K>) => unknown): QueryGroupBuilder<K>
  }
  export const canReadCollection: (event: HamurEvent, name: string) => Promise<boolean>
  export function findPageBreadcrumb(tree: readonly NavigationItem[], path: string): NavigationItem[]
  export function findPageChildren(tree: readonly NavigationItem[], path: string): NavigationItem[]
  export function findPageHeadline(tree: readonly NavigationItem[], path: string): string | undefined
  export function findPageSiblings(tree: readonly NavigationItem[], path: string): NavigationItem[]
  export function getLiveCollection<N extends LiveCollectionName>(
    name: N,
    filter?: LiveCollectionFilter<N>,
  ): Promise<LiveCollectionResult<LiveCollectionItem<N>>>
  export function getLiveEntry<N extends LiveCollectionName>(
    name: N,
    filter: LiveEntryFilter<N>,
  ): Promise<LiveEntryResult<LiveCollectionItem<N>>>
  export function queryCollection<N extends QueriedName>(
    event: HamurEvent | undefined,
    name: N,
    options?: QueryCollectionOptions,
  ): CollectionQueryBuilder<CollectionItem<N>, never, CollectionField<N>>
  export function queryCollection<T = ContentEntry>(
    event: HamurEvent | undefined,
    name: QueriedName,
    options?: QueryCollectionOptions,
  ): CollectionQueryBuilder<T>
  export function queryCollectionItemSurroundings<N extends CollectionName, F extends string = never>(
    event: HamurEvent,
    name: N,
    path: string,
    options?: SurroundingsOptions<F>,
  ): Promise<(import("./src/query.ts").QueryResult<CollectionItem<N>, "path" | F> | null)[]>
  export function queryCollectionNavigation(
    event: HamurEvent,
    name: CollectionName,
    extraFields?: string[],
  ): Promise<NavigationItem[]>
  export function queryCollectionSearchSections(
    event: HamurEvent,
    name: CollectionName,
    options?: SearchSectionsOptions,
  ): Promise<SearchSection[]>
  export function refreshContent(options?: { collections?: string[] }): Promise<void>
  export function searchCollection(
    event: HamurEvent,
    name: string,
    query: string,
    { limit }?: SearchOptions,
  ): Promise<SearchHit[]>
}

// @hamur/content/db
declare module "@hamur/content/db" {
  interface CollectionBase {
    type: "page" | "data"
    schema?: StandardSchemaV1
    expose?: boolean
    read?: CollectionRead
    order?: [field: string, direction: "ASC" | "DESC"]
    store?: "db"
  }
  type CollectionDefinition = CollectionBase &
    (
      | {
          source: CollectionSource
          loader?: never
        }
      | {
          loader: ContentLoader
          source?: never
          store?: never
        }
      | {
          store: "db"
          source?: never
          loader?: never
        }
    )
  interface CollectionQuery {
    where?: QueryClause[]
    select?: string[]
    order?: Array<[field: string, direction: QueryDirection]>
    limit?: number
    skip?: number
    locale?: string
    count?: boolean
  }
  type CollectionRead = "everyone" | "signedIn" | "policy"
  type CollectionSource =
    string | SourceOptions | RemoteSourceOptions | Array<string | SourceOptions | RemoteSourceOptions>
  type ContentEntry = PageEntry | DataEntry
  interface ContentFile {
    id: string
    path: string
    extension: string
    body: string
  }
  interface ContentLoader {
    name: string
    load(ctx: LoaderContext): Promise<void>
  }
  interface ContentStore {
    readonly collections: Readonly<Record<string, Omit<StoredCollection, "load">>>
    entries(grant: ReadGrant): Promise<ContentEntry[]>
  }
  interface DataEntry extends DataFields {
    [field: string]: unknown
  }
  interface DataFields {
    collection: string
    id: string
    stem: string
    extension: string
  }
  export interface DbStore {
    query(grant: ReadGrant, query: CollectionQuery, event?: HamurEvent): Promise<ContentEntry[] | number>
    merge(
      grant: ReadGrant,
      files: readonly ContentEntry[],
      event?: HamurEvent,
      locale?: string,
    ): Promise<ContentEntry[]>
    collection?(name: string, event: HamurEvent): Promise<QueriedCollection | undefined>
    previewed?(event: HamurEvent, collection: string): string | undefined
    mayView?(event: HamurEvent, collection: string): Promise<boolean>
    searchIndex?(grant: ReadGrant): ((event: HamurEvent) => Promise<SearchIndex>) | undefined
  }
  type Dialect = "sqlite" | "postgres" | "mysql"
  type GeneratedField = "title" | "description" | "seo.title" | "seo.description"
  export interface LlmsEntry {
    path: string
    title?: string | undefined
    description?: string | undefined
  }
  export interface LlmsSection {
    title: string
    entries: readonly LlmsEntry[]
  }
  interface LoadedChunk {
    default: ContentEntry[]
    generated?: ReadonlyArray<readonly GeneratedField[]>
  }
  interface LoaderContext {
    collection: string
    type: "page" | "data"
    rootDir: string
    store: {
      set(entry: LoaderEntry): void
      delete(id: string): void
      keys(): string[]
      clear(): void
    }
    meta: {
      get(key: string): string | undefined
      set(key: string, value: string): void
    }
    parseData(entry: { id: string; data: unknown; file?: string }): Promise<Record<string, unknown>>
    parseMarkdown(
      source: string,
      options?: {
        file?: string
      },
    ): Promise<MarkdownDocument>
    digest(value: string | Uint8Array): string
    csv: {
      delimiter: string
      header: boolean
    }
    logger: Logger
    transformers: readonly Transformer[]
    beforeParse(file: ContentFile): Promise<string>
  }
  interface LoaderEntry {
    id: string
    data: Record<string, unknown>
    body?: string
    file?: string
    digest?: string
    stem?: string
    path?: string
    navigationDirs?: Record<string, Record<string, unknown>>
  }
  interface PageEntry extends DataEntry, PageFields {}
  interface PageFields extends DataFields {
    path: string
    title: string | undefined
    description: string | undefined
    seo: {
      title?: string
      description?: string
      [field: string]: unknown
    }
    navigation:
      | boolean
      | {
          title?: string
          icon?: string
        }
    draft: boolean
    navigationDirs?: Record<string, Record<string, unknown>>
    body: MdRoot
    excerpt: MdRoot | undefined
    headings: MdHeading[]
    toc: TocLink[]
    readingTime: number
  }
  export interface QueriedCollection {
    type: CollectionDefinition["type"]
    order?: CollectionDefinition["order"]
    store?: CollectionDefinition["store"]
    read?: CollectionDefinition["read"]
  }
  type QueryClause = {
    join: "AND" | "OR"
  } & (QueryCondition | QueryGroup)
  interface QueryCondition {
    field: string
    operator: QueryOperator
    value?: unknown
  }
  type QueryDirection = "ASC" | "DESC"
  export class QueryError extends Error {}
  interface QueryGroup {
    where: QueryClause[]
  }
  type QueryOperator =
    | "="
    | "<>"
    | ">"
    | ">="
    | "<"
    | "<="
    | "IN"
    | "NOT IN"
    | "BETWEEN"
    | "NOT BETWEEN"
    | "IS NULL"
    | "IS NOT NULL"
    | "LIKE"
    | "NOT LIKE"
  export type ReadFor = "reader" | "anyone" | "app"
  export interface ReadGrant {
    readonly collection: string
    readonly only?: string
    readonly [granted]: true
  }
  export type ReadRefusal = "signedOut" | "refused"
  interface RemoteSourceOptions {
    repository: string
    branch?: string
    tag?: string
    include: string
    exclude?: string[]
    prefix?: string
    cwd?: never
    auth?: {
      token: string
    }
  }
  export interface RowFile {
    file: ContentEntry
    row: {
      data: Readonly<Record<string, unknown>>
      body?: unknown
    }
  }
  export const SEARCH_FORMAT: string
  export interface SearchIndex {
    version: 1
    sections: Array<Pick<SearchSection, "id" | "title" | "titles" | "level">>
    titleLengths: number[]
    bodyLengths: number[]
    avgTitleLength: number
    avgBodyLength: number
    terms: string[]
    postings: number[][]
  }
  interface SearchSection {
    id: string
    title: string
    titles: string[]
    content: string
    level: number
  }
  interface SourceOptions {
    include: string
    repository?: never
    exclude?: string[]
    prefix?: string
    cwd?: string
  }
  export interface SqlTable {
    name: string
    dialect: Dialect
    columns: Readonly<Record<string, string>>
    data: string
    pages?: boolean
    conditions: readonly SqlFragment[]
    maxValues?: number
    maxPattern?: number
  }
  interface StoredChunk {
    first: string
    last: string
    load(): Promise<LoadedChunk>
  }
  interface StoredCollection {
    type: CollectionDefinition["type"]
    expose: boolean
    order?: CollectionDefinition["order"]
    read?: CollectionDefinition["read"]
    store?: "db"
    mixed?: true
    load?(): Promise<LoadedChunk>
    chunks?: StoredChunk[]
  }
  interface Transformer {
    name: string
    extensions: string[]
    parse?(file: ContentFile): Record<string, unknown> | Promise<Record<string, unknown>>
    transform?(entry: ContentEntry): Record<string, unknown> | Promise<Record<string, unknown>>
  }
  export function answerExposed(
    store: ContentStore,
    name: string,
    build: () => CollectionQuery,
    event?: HamurEvent,
  ): Promise<unknown>
  export const appGrant: (collection: string) => ReadGrant
  export function checkQuery(
    value: unknown,
    fields: ReadonlySet<string> | undefined,
    collection: string,
  ): CollectionQuery
  const granted: unique symbol
  export const isOpen: ({ read }: { read?: unknown }) => boolean
  export const llmsFullText: (sources: readonly string[]) => string
  export function llmsText(
    llms: {
      title: string
      description?: string | undefined
    },
    sections: readonly LlmsSection[],
    origin: string,
    baseURL: string,
  ): string
  export const rawPath: (path: string) => string
  export function readGrant(event: HamurEvent | undefined, name: string, as?: ReadFor): Promise<ReadGrant | ReadRefusal>
  export function restQuery(input: unknown): CollectionQuery
  export function rowPage(entry: ContentEntry, markdown?: ParseMarkdownOptions, over?: RowFile): ContentEntry
  export function searchIndexOf(
    entries: readonly ContentEntry[],
    failed?: (entry: ContentEntry, error: unknown) => void,
  ): SearchIndex
  export function setDbStore(store: DbStore): void
  export function toSql(query: CollectionQuery, table: SqlTable): SqlFragment
}

// @hamur/content/react
declare module "@hamur/content/react" {
  type CollectionItem<N extends string> = N extends keyof HamurContentCollections
    ? HamurContentCollections[N]
    : N extends keyof HamurRunTimeCollections
      ? HamurRunTimeCollections[N]
      : ContentEntry
  type CollectionName = keyof HamurContentCollections extends never ? string : keyof HamurContentCollections & string
  type ContentEntry = PageEntry | DataEntry
  export type ContentPage<N extends string> = Extract<CollectionItem<N>, PageFields>
  export function ContentRenderer({ value, components, tag, excerpt, unwrap }: ContentRendererProps): ReactNode
  export interface ContentRendererProps {
    value: PageFields | MdRoot
    components?: Record<string, ComponentType<any>> | false
    tag?: string
    excerpt?: boolean
    unwrap?: string
  }
  interface DataEntry extends DataFields {
    [field: string]: unknown
  }
  interface DataFields {
    collection: string
    id: string
    stem: string
    extension: string
  }
  interface EditTarget {
    collection: string
    id: string
  }
  interface HamurContentCollections {}
  interface HamurRunTimeCollections {}
  interface PageEntry extends DataEntry, PageFields {}
  interface PageFields extends DataFields {
    path: string
    title: string | undefined
    description: string | undefined
    seo: {
      title?: string
      description?: string
      [field: string]: unknown
    }
    navigation:
      | boolean
      | {
          title?: string
          icon?: string
        }
    draft: boolean
    navigationDirs?: Record<string, Record<string, unknown>>
    body: MdRoot
    excerpt: MdRoot | undefined
    headings: MdHeading[]
    toc: TocLink[]
    readingTime: number
  }
  export function ProseA({ href, ...rest }: ProseProps): ReactNode
  export const ProseBlockquote: (props: ProseProps) => ReactNode
  export const ProseCode: (props: ProseProps) => ReactNode
  export const ProseEm: (props: ProseProps) => ReactNode
  export const ProseH1: (props: ProseProps) => ReactNode
  export const ProseH2: (props: ProseProps) => ReactNode
  export const ProseH3: (props: ProseProps) => ReactNode
  export const ProseH4: (props: ProseProps) => ReactNode
  export const ProseH5: (props: ProseProps) => ReactNode
  export const ProseH6: (props: ProseProps) => ReactNode
  export const ProseHr: (props: ProseProps) => ReactNode
  export const ProseImg: (props: ProseProps) => ReactNode
  export const ProseLi: (props: ProseProps) => ReactNode
  export const ProseOl: (props: ProseProps) => ReactNode
  export const ProseP: (props: ProseProps) => ReactNode
  export function ProsePre({
    language: _language,
    highlights: _highlights,
    code: _code,
    filename,
    ...rest
  }: ProseProps): ReactNode
  export type ProseProps = Record<string, unknown> & {
    children?: ReactNode
  }
  export const ProseStrong: (props: ProseProps) => ReactNode
  export const ProseTable: (props: ProseProps) => ReactNode
  export const ProseUl: (props: ProseProps) => ReactNode
  export interface SearchHit {
    id: string
    title: string
    titles: string[]
    level: number
    score: number
  }
  export interface SearchOptions {
    limit?: number
  }
  export type SearchStatus = "idle" | "loading" | "ready" | "error"
  export interface UseSearchCollectionOptions {
    immediate?: boolean
  }
  export interface UseSearchCollectionResult {
    status: SearchStatus
    search(query: string, options?: SearchOptions): Promise<SearchHit[]>
    init(): Promise<void>
  }
  export function editAttrs(entry: EditTarget, field: string): Record<string, string>
  export function useContentPage<N extends CollectionName>(collection: N): ContentPage<N>
  export function useSearchCollection(
    name: string,
    { immediate }?: UseSearchCollectionOptions,
  ): UseSearchCollectionResult
}

// @hamur/content/vue
declare module "@hamur/content/vue" {
  type CollectionItem<N extends string> = N extends keyof HamurContentCollections
    ? HamurContentCollections[N]
    : N extends keyof HamurRunTimeCollections
      ? HamurRunTimeCollections[N]
      : ContentEntry
  type CollectionName = keyof HamurContentCollections extends never ? string : keyof HamurContentCollections & string
  type ContentEntry = PageEntry | DataEntry
  export type ContentPage<N extends string> = Extract<CollectionItem<N>, PageFields>
  export const ContentRenderer: import("vue").DefineComponent<
    import("vue").ExtractPropTypes<{
      value: {
        type: PropType<PageFields | MdRoot>
        default: undefined
      }
      components: {
        type: PropType<Record<string, Component> | false>
        default: undefined
      }
      tag: {
        type: StringConstructor
        default: string
      }
      excerpt: {
        type: BooleanConstructor
        default: boolean
      }
      unwrap: {
        type: StringConstructor
        default: undefined
      }
    }>,
    () =>
      | import("vue").VNode<
          import("vue").RendererNode,
          import("vue").RendererElement,
          {
            [key: string]: any
          }
        >
      | null,
    {},
    {},
    {},
    import("vue").ComponentOptionsMixin,
    import("vue").ComponentOptionsMixin,
    {},
    string,
    import("vue").PublicProps,
    Readonly<
      import("vue").ExtractPropTypes<{
        value: {
          type: PropType<PageFields | MdRoot>
          default: undefined
        }
        components: {
          type: PropType<Record<string, Component> | false>
          default: undefined
        }
        tag: {
          type: StringConstructor
          default: string
        }
        excerpt: {
          type: BooleanConstructor
          default: boolean
        }
        unwrap: {
          type: StringConstructor
          default: undefined
        }
      }>
    > &
      Readonly<{}>,
    {
      value: MdRoot | PageFields
      components: false | Record<string, Component>
      tag: string
      excerpt: boolean
      unwrap: string
    },
    {},
    {},
    {},
    string,
    import("vue").ComponentProvideOptions,
    true,
    {},
    any
  >
  export interface ContentRendererProps {
    value: PageFields | MdRoot
    components?: Record<string, Component> | false
    tag?: string
    excerpt?: boolean
    unwrap?: string
  }
  interface DataEntry extends DataFields {
    [field: string]: unknown
  }
  interface DataFields {
    collection: string
    id: string
    stem: string
    extension: string
  }
  interface EditTarget {
    collection: string
    id: string
  }
  interface HamurContentCollections {}
  interface HamurRunTimeCollections {}
  interface PageEntry extends DataEntry, PageFields {}
  interface PageFields extends DataFields {
    path: string
    title: string | undefined
    description: string | undefined
    seo: {
      title?: string
      description?: string
      [field: string]: unknown
    }
    navigation:
      | boolean
      | {
          title?: string
          icon?: string
        }
    draft: boolean
    navigationDirs?: Record<string, Record<string, unknown>>
    body: MdRoot
    excerpt: MdRoot | undefined
    headings: MdHeading[]
    toc: TocLink[]
    readingTime: number
  }
  export const ProseA: import("vue").DefineComponent<
    import("vue").ExtractPropTypes<{
      href: {
        type: StringConstructor
        default: undefined
      }
    }>,
    () => import("vue").VNode<
      import("vue").RendererNode,
      import("vue").RendererElement,
      {
        [key: string]: any
      }
    >,
    {},
    {},
    {},
    import("vue").ComponentOptionsMixin,
    import("vue").ComponentOptionsMixin,
    {},
    string,
    import("vue").PublicProps,
    Readonly<
      import("vue").ExtractPropTypes<{
        href: {
          type: StringConstructor
          default: undefined
        }
      }>
    > &
      Readonly<{}>,
    {
      href: string
    },
    {},
    {},
    {},
    string,
    import("vue").ComponentProvideOptions,
    true,
    {},
    any
  >
  export const ProseBlockquote: import("vue").DefineComponent<
    {},
    () => import("vue").VNode<
      import("vue").RendererNode,
      import("vue").RendererElement,
      {
        [key: string]: any
      }
    >,
    {},
    {},
    {},
    import("vue").ComponentOptionsMixin,
    import("vue").ComponentOptionsMixin,
    {},
    string,
    import("vue").PublicProps,
    Readonly<{}> & Readonly<{}>,
    {},
    {},
    {},
    {},
    string,
    import("vue").ComponentProvideOptions,
    true,
    {},
    any
  >
  export const ProseCode: import("vue").DefineComponent<
    {},
    () => import("vue").VNode<
      import("vue").RendererNode,
      import("vue").RendererElement,
      {
        [key: string]: any
      }
    >,
    {},
    {},
    {},
    import("vue").ComponentOptionsMixin,
    import("vue").ComponentOptionsMixin,
    {},
    string,
    import("vue").PublicProps,
    Readonly<{}> & Readonly<{}>,
    {},
    {},
    {},
    {},
    string,
    import("vue").ComponentProvideOptions,
    true,
    {},
    any
  >
  export const ProseEm: import("vue").DefineComponent<
    {},
    () => import("vue").VNode<
      import("vue").RendererNode,
      import("vue").RendererElement,
      {
        [key: string]: any
      }
    >,
    {},
    {},
    {},
    import("vue").ComponentOptionsMixin,
    import("vue").ComponentOptionsMixin,
    {},
    string,
    import("vue").PublicProps,
    Readonly<{}> & Readonly<{}>,
    {},
    {},
    {},
    {},
    string,
    import("vue").ComponentProvideOptions,
    true,
    {},
    any
  >
  export const ProseH1: import("vue").DefineComponent<
    {},
    () => import("vue").VNode<
      import("vue").RendererNode,
      import("vue").RendererElement,
      {
        [key: string]: any
      }
    >,
    {},
    {},
    {},
    import("vue").ComponentOptionsMixin,
    import("vue").ComponentOptionsMixin,
    {},
    string,
    import("vue").PublicProps,
    Readonly<{}> & Readonly<{}>,
    {},
    {},
    {},
    {},
    string,
    import("vue").ComponentProvideOptions,
    true,
    {},
    any
  >
  export const ProseH2: import("vue").DefineComponent<
    {},
    () => import("vue").VNode<
      import("vue").RendererNode,
      import("vue").RendererElement,
      {
        [key: string]: any
      }
    >,
    {},
    {},
    {},
    import("vue").ComponentOptionsMixin,
    import("vue").ComponentOptionsMixin,
    {},
    string,
    import("vue").PublicProps,
    Readonly<{}> & Readonly<{}>,
    {},
    {},
    {},
    {},
    string,
    import("vue").ComponentProvideOptions,
    true,
    {},
    any
  >
  export const ProseH3: import("vue").DefineComponent<
    {},
    () => import("vue").VNode<
      import("vue").RendererNode,
      import("vue").RendererElement,
      {
        [key: string]: any
      }
    >,
    {},
    {},
    {},
    import("vue").ComponentOptionsMixin,
    import("vue").ComponentOptionsMixin,
    {},
    string,
    import("vue").PublicProps,
    Readonly<{}> & Readonly<{}>,
    {},
    {},
    {},
    {},
    string,
    import("vue").ComponentProvideOptions,
    true,
    {},
    any
  >
  export const ProseH4: import("vue").DefineComponent<
    {},
    () => import("vue").VNode<
      import("vue").RendererNode,
      import("vue").RendererElement,
      {
        [key: string]: any
      }
    >,
    {},
    {},
    {},
    import("vue").ComponentOptionsMixin,
    import("vue").ComponentOptionsMixin,
    {},
    string,
    import("vue").PublicProps,
    Readonly<{}> & Readonly<{}>,
    {},
    {},
    {},
    {},
    string,
    import("vue").ComponentProvideOptions,
    true,
    {},
    any
  >
  export const ProseH5: import("vue").DefineComponent<
    {},
    () => import("vue").VNode<
      import("vue").RendererNode,
      import("vue").RendererElement,
      {
        [key: string]: any
      }
    >,
    {},
    {},
    {},
    import("vue").ComponentOptionsMixin,
    import("vue").ComponentOptionsMixin,
    {},
    string,
    import("vue").PublicProps,
    Readonly<{}> & Readonly<{}>,
    {},
    {},
    {},
    {},
    string,
    import("vue").ComponentProvideOptions,
    true,
    {},
    any
  >
  export const ProseH6: import("vue").DefineComponent<
    {},
    () => import("vue").VNode<
      import("vue").RendererNode,
      import("vue").RendererElement,
      {
        [key: string]: any
      }
    >,
    {},
    {},
    {},
    import("vue").ComponentOptionsMixin,
    import("vue").ComponentOptionsMixin,
    {},
    string,
    import("vue").PublicProps,
    Readonly<{}> & Readonly<{}>,
    {},
    {},
    {},
    {},
    string,
    import("vue").ComponentProvideOptions,
    true,
    {},
    any
  >
  export const ProseHr: import("vue").DefineComponent<
    {},
    () => import("vue").VNode<
      import("vue").RendererNode,
      import("vue").RendererElement,
      {
        [key: string]: any
      }
    >,
    {},
    {},
    {},
    import("vue").ComponentOptionsMixin,
    import("vue").ComponentOptionsMixin,
    {},
    string,
    import("vue").PublicProps,
    Readonly<{}> & Readonly<{}>,
    {},
    {},
    {},
    {},
    string,
    import("vue").ComponentProvideOptions,
    true,
    {},
    any
  >
  export const ProseImg: import("vue").DefineComponent<
    {},
    () => import("vue").VNode<
      import("vue").RendererNode,
      import("vue").RendererElement,
      {
        [key: string]: any
      }
    >,
    {},
    {},
    {},
    import("vue").ComponentOptionsMixin,
    import("vue").ComponentOptionsMixin,
    {},
    string,
    import("vue").PublicProps,
    Readonly<{}> & Readonly<{}>,
    {},
    {},
    {},
    {},
    string,
    import("vue").ComponentProvideOptions,
    true,
    {},
    any
  >
  export const ProseLi: import("vue").DefineComponent<
    {},
    () => import("vue").VNode<
      import("vue").RendererNode,
      import("vue").RendererElement,
      {
        [key: string]: any
      }
    >,
    {},
    {},
    {},
    import("vue").ComponentOptionsMixin,
    import("vue").ComponentOptionsMixin,
    {},
    string,
    import("vue").PublicProps,
    Readonly<{}> & Readonly<{}>,
    {},
    {},
    {},
    {},
    string,
    import("vue").ComponentProvideOptions,
    true,
    {},
    any
  >
  export const ProseOl: import("vue").DefineComponent<
    {},
    () => import("vue").VNode<
      import("vue").RendererNode,
      import("vue").RendererElement,
      {
        [key: string]: any
      }
    >,
    {},
    {},
    {},
    import("vue").ComponentOptionsMixin,
    import("vue").ComponentOptionsMixin,
    {},
    string,
    import("vue").PublicProps,
    Readonly<{}> & Readonly<{}>,
    {},
    {},
    {},
    {},
    string,
    import("vue").ComponentProvideOptions,
    true,
    {},
    any
  >
  export const ProseP: import("vue").DefineComponent<
    {},
    () => import("vue").VNode<
      import("vue").RendererNode,
      import("vue").RendererElement,
      {
        [key: string]: any
      }
    >,
    {},
    {},
    {},
    import("vue").ComponentOptionsMixin,
    import("vue").ComponentOptionsMixin,
    {},
    string,
    import("vue").PublicProps,
    Readonly<{}> & Readonly<{}>,
    {},
    {},
    {},
    {},
    string,
    import("vue").ComponentProvideOptions,
    true,
    {},
    any
  >
  export const ProsePre: import("vue").DefineComponent<
    import("vue").ExtractPropTypes<{
      language: {
        type: StringConstructor
        default: undefined
      }
      filename: {
        type: StringConstructor
        default: undefined
      }
      highlights: {
        type: PropType<number[]>
        default: undefined
      }
      code: {
        type: StringConstructor
        default: undefined
      }
    }>,
    () => import("vue").VNode<
      import("vue").RendererNode,
      import("vue").RendererElement,
      {
        [key: string]: any
      }
    >,
    {},
    {},
    {},
    import("vue").ComponentOptionsMixin,
    import("vue").ComponentOptionsMixin,
    {},
    string,
    import("vue").PublicProps,
    Readonly<
      import("vue").ExtractPropTypes<{
        language: {
          type: StringConstructor
          default: undefined
        }
        filename: {
          type: StringConstructor
          default: undefined
        }
        highlights: {
          type: PropType<number[]>
          default: undefined
        }
        code: {
          type: StringConstructor
          default: undefined
        }
      }>
    > &
      Readonly<{}>,
    {
      language: string
      filename: string
      highlights: number[]
      code: string
    },
    {},
    {},
    {},
    string,
    import("vue").ComponentProvideOptions,
    true,
    {},
    any
  >
  export const ProseStrong: import("vue").DefineComponent<
    {},
    () => import("vue").VNode<
      import("vue").RendererNode,
      import("vue").RendererElement,
      {
        [key: string]: any
      }
    >,
    {},
    {},
    {},
    import("vue").ComponentOptionsMixin,
    import("vue").ComponentOptionsMixin,
    {},
    string,
    import("vue").PublicProps,
    Readonly<{}> & Readonly<{}>,
    {},
    {},
    {},
    {},
    string,
    import("vue").ComponentProvideOptions,
    true,
    {},
    any
  >
  export const ProseTable: import("vue").DefineComponent<
    {},
    () => import("vue").VNode<
      import("vue").RendererNode,
      import("vue").RendererElement,
      {
        [key: string]: any
      }
    >,
    {},
    {},
    {},
    import("vue").ComponentOptionsMixin,
    import("vue").ComponentOptionsMixin,
    {},
    string,
    import("vue").PublicProps,
    Readonly<{}> & Readonly<{}>,
    {},
    {},
    {},
    {},
    string,
    import("vue").ComponentProvideOptions,
    true,
    {},
    any
  >
  export const ProseUl: import("vue").DefineComponent<
    {},
    () => import("vue").VNode<
      import("vue").RendererNode,
      import("vue").RendererElement,
      {
        [key: string]: any
      }
    >,
    {},
    {},
    {},
    import("vue").ComponentOptionsMixin,
    import("vue").ComponentOptionsMixin,
    {},
    string,
    import("vue").PublicProps,
    Readonly<{}> & Readonly<{}>,
    {},
    {},
    {},
    {},
    string,
    import("vue").ComponentProvideOptions,
    true,
    {},
    any
  >
  export interface SearchHit {
    id: string
    title: string
    titles: string[]
    level: number
    score: number
  }
  export interface SearchOptions {
    limit?: number
  }
  export type SearchStatus = "idle" | "loading" | "ready" | "error"
  export interface UseSearchCollectionOptions {
    immediate?: boolean
  }
  export interface UseSearchCollectionResult {
    status: ComputedRef<SearchStatus>
    search(query: string, options?: SearchOptions): Promise<SearchHit[]>
    init(): Promise<void>
  }
  export function editAttrs(entry: EditTarget, field: string): Record<string, string>
  export function useContentPage<N extends CollectionName>(collection: N): Promise<ComputedRef<ContentPage<N>>>
  export function useSearchCollection(
    name: string,
    { immediate }?: UseSearchCollectionOptions,
  ): UseSearchCollectionResult
}

// @hamur/content/preact
declare module "@hamur/content/preact" {
  type CollectionItem<N extends string> = N extends keyof HamurContentCollections
    ? HamurContentCollections[N]
    : N extends keyof HamurRunTimeCollections
      ? HamurRunTimeCollections[N]
      : ContentEntry
  type CollectionName = keyof HamurContentCollections extends never ? string : keyof HamurContentCollections & string
  type ContentEntry = PageEntry | DataEntry
  export type ContentPage<N extends string> = Extract<CollectionItem<N>, PageFields>
  export function ContentRenderer({ value, components, tag, excerpt, unwrap }: ContentRendererProps): VNode | null
  export interface ContentRendererProps {
    value: PageFields | MdRoot
    components?: Record<string, ComponentType<any>> | false
    tag?: string
    excerpt?: boolean
    unwrap?: string
  }
  interface DataEntry extends DataFields {
    [field: string]: unknown
  }
  interface DataFields {
    collection: string
    id: string
    stem: string
    extension: string
  }
  interface EditTarget {
    collection: string
    id: string
  }
  interface HamurContentCollections {}
  interface HamurRunTimeCollections {}
  interface PageEntry extends DataEntry, PageFields {}
  interface PageFields extends DataFields {
    path: string
    title: string | undefined
    description: string | undefined
    seo: {
      title?: string
      description?: string
      [field: string]: unknown
    }
    navigation:
      | boolean
      | {
          title?: string
          icon?: string
        }
    draft: boolean
    navigationDirs?: Record<string, Record<string, unknown>>
    body: MdRoot
    excerpt: MdRoot | undefined
    headings: MdHeading[]
    toc: TocLink[]
    readingTime: number
  }
  export function ProseA({ href, ...rest }: ProseProps): VNode
  export const ProseBlockquote: (props: ProseProps) => VNode
  export const ProseCode: (props: ProseProps) => VNode
  export const ProseEm: (props: ProseProps) => VNode
  export const ProseH1: (props: ProseProps) => VNode
  export const ProseH2: (props: ProseProps) => VNode
  export const ProseH3: (props: ProseProps) => VNode
  export const ProseH4: (props: ProseProps) => VNode
  export const ProseH5: (props: ProseProps) => VNode
  export const ProseH6: (props: ProseProps) => VNode
  export const ProseHr: (props: ProseProps) => VNode
  export const ProseImg: (props: ProseProps) => VNode
  export const ProseLi: (props: ProseProps) => VNode
  export const ProseOl: (props: ProseProps) => VNode
  export const ProseP: (props: ProseProps) => VNode
  export function ProsePre({
    language: _language,
    highlights: _highlights,
    code: _code,
    filename,
    ...rest
  }: ProseProps): VNode
  export type ProseProps = Record<string, unknown> & {
    children?: ComponentChildren
  }
  export const ProseStrong: (props: ProseProps) => VNode
  export const ProseTable: (props: ProseProps) => VNode
  export const ProseUl: (props: ProseProps) => VNode
  export interface SearchHit {
    id: string
    title: string
    titles: string[]
    level: number
    score: number
  }
  export interface SearchOptions {
    limit?: number
  }
  export type SearchStatus = "idle" | "loading" | "ready" | "error"
  export interface UseSearchCollectionOptions {
    immediate?: boolean
  }
  export interface UseSearchCollectionResult {
    status: SearchStatus
    search(query: string, options?: SearchOptions): Promise<SearchHit[]>
    init(): Promise<void>
  }
  export function editAttrs(entry: EditTarget, field: string): Record<string, string>
  export function useContentPage<N extends CollectionName>(collection: N): ContentPage<N> | undefined
  export function useSearchCollection(
    name: string,
    { immediate }?: UseSearchCollectionOptions,
  ): UseSearchCollectionResult
}

// @hamur/content/svelte
declare module "@hamur/content/svelte" {
  type CollectionItem<N extends string> = N extends keyof HamurContentCollections
    ? HamurContentCollections[N]
    : N extends keyof HamurRunTimeCollections
      ? HamurRunTimeCollections[N]
      : ContentEntry
  type CollectionName = keyof HamurContentCollections extends never ? string : keyof HamurContentCollections & string
  type ContentEntry = PageEntry | DataEntry
  export type ContentPage<N extends string> = Extract<CollectionItem<N>, PageFields>
  export { default as ContentRenderer } from "./src/adapters/ContentRenderer.svelte"
  interface DataEntry extends DataFields {
    [field: string]: unknown
  }
  interface DataFields {
    collection: string
    id: string
    stem: string
    extension: string
  }
  interface EditTarget {
    collection: string
    id: string
  }
  interface HamurContentCollections {}
  interface HamurRunTimeCollections {}
  interface PageEntry extends DataEntry, PageFields {}
  interface PageFields extends DataFields {
    path: string
    title: string | undefined
    description: string | undefined
    seo: {
      title?: string
      description?: string
      [field: string]: unknown
    }
    navigation:
      | boolean
      | {
          title?: string
          icon?: string
        }
    draft: boolean
    navigationDirs?: Record<string, Record<string, unknown>>
    body: MdRoot
    excerpt: MdRoot | undefined
    headings: MdHeading[]
    toc: TocLink[]
    readingTime: number
  }
  export { default as ProseA } from "./src/adapters/ProseA.svelte"
  export { default as ProseBlockquote } from "./src/adapters/ProseBlockquote.svelte"
  export { default as ProseCode } from "./src/adapters/ProseCode.svelte"
  export { default as ProseEm } from "./src/adapters/ProseEm.svelte"
  export { default as ProseH1 } from "./src/adapters/ProseH1.svelte"
  export { default as ProseH2 } from "./src/adapters/ProseH2.svelte"
  export { default as ProseH3 } from "./src/adapters/ProseH3.svelte"
  export { default as ProseH4 } from "./src/adapters/ProseH4.svelte"
  export { default as ProseH5 } from "./src/adapters/ProseH5.svelte"
  export { default as ProseH6 } from "./src/adapters/ProseH6.svelte"
  export { default as ProseHr } from "./src/adapters/ProseHr.svelte"
  export { default as ProseImg } from "./src/adapters/ProseImg.svelte"
  export { default as ProseLi } from "./src/adapters/ProseLi.svelte"
  export { default as ProseOl } from "./src/adapters/ProseOl.svelte"
  export { default as ProseP } from "./src/adapters/ProseP.svelte"
  export { default as ProsePre } from "./src/adapters/ProsePre.svelte"
  export { default as ProseStrong } from "./src/adapters/ProseStrong.svelte"
  export { default as ProseTable } from "./src/adapters/ProseTable.svelte"
  export { default as ProseUl } from "./src/adapters/ProseUl.svelte"
  export interface SearchHit {
    id: string
    title: string
    titles: string[]
    level: number
    score: number
  }
  export interface SearchOptions {
    limit?: number
  }
  export type SearchStatus = "idle" | "loading" | "ready" | "error"
  export interface UseContentPageResult<N extends string> {
    readonly page: ContentPage<N> | undefined
  }
  export interface UseSearchCollectionOptions {
    immediate?: boolean
  }
  export interface UseSearchCollectionResult {
    readonly status: SearchStatus
    search(query: string, options?: SearchOptions): Promise<SearchHit[]>
    init(): Promise<void>
  }
  export function editAttrs(entry: EditTarget, field: string): Record<string, string>
  export function useContentPage<N extends CollectionName>(collection: N): UseContentPageResult<N>
  export function useSearchCollection(
    name: string,
    { immediate }?: UseSearchCollectionOptions,
  ): UseSearchCollectionResult
}

// @hamur/content/solid
declare module "@hamur/content/solid" {
  type CollectionItem<N extends string> = N extends keyof HamurContentCollections
    ? HamurContentCollections[N]
    : N extends keyof HamurRunTimeCollections
      ? HamurRunTimeCollections[N]
      : ContentEntry
  type CollectionName = keyof HamurContentCollections extends never ? string : keyof HamurContentCollections & string
  type ContentEntry = PageEntry | DataEntry
  export type ContentPage<N extends string> = Extract<CollectionItem<N>, PageFields>
  export function ContentRenderer(props: ContentRendererProps): JSX.Element
  export interface ContentRendererProps {
    value: PageFields | MdRoot
    components?: Record<string, Component<any>> | false
    tag?: string
    excerpt?: boolean
    unwrap?: string
  }
  interface DataEntry extends DataFields {
    [field: string]: unknown
  }
  interface DataFields {
    collection: string
    id: string
    stem: string
    extension: string
  }
  interface EditTarget {
    collection: string
    id: string
  }
  interface HamurContentCollections {}
  interface HamurRunTimeCollections {}
  interface PageEntry extends DataEntry, PageFields {}
  interface PageFields extends DataFields {
    path: string
    title: string | undefined
    description: string | undefined
    seo: {
      title?: string
      description?: string
      [field: string]: unknown
    }
    navigation:
      | boolean
      | {
          title?: string
          icon?: string
        }
    draft: boolean
    navigationDirs?: Record<string, Record<string, unknown>>
    body: MdRoot
    excerpt: MdRoot | undefined
    headings: MdHeading[]
    toc: TocLink[]
    readingTime: number
  }
  export function ProseA(props: ProseProps): JSX.Element
  export const ProseBlockquote: (props: ProseProps) => JSX.Element
  export const ProseCode: (props: ProseProps) => JSX.Element
  export const ProseEm: (props: ProseProps) => JSX.Element
  export const ProseH1: (props: ProseProps) => JSX.Element
  export const ProseH2: (props: ProseProps) => JSX.Element
  export const ProseH3: (props: ProseProps) => JSX.Element
  export const ProseH4: (props: ProseProps) => JSX.Element
  export const ProseH5: (props: ProseProps) => JSX.Element
  export const ProseH6: (props: ProseProps) => JSX.Element
  export const ProseHr: (props: ProseProps) => JSX.Element
  export const ProseImg: (props: ProseProps) => JSX.Element
  export const ProseLi: (props: ProseProps) => JSX.Element
  export const ProseOl: (props: ProseProps) => JSX.Element
  export const ProseP: (props: ProseProps) => JSX.Element
  export function ProsePre(props: ProseProps): JSX.Element
  export type ProseProps = Record<string, unknown> & {
    children?: JSX.Element
  }
  export const ProseStrong: (props: ProseProps) => JSX.Element
  export const ProseTable: (props: ProseProps) => JSX.Element
  export const ProseUl: (props: ProseProps) => JSX.Element
  export interface SearchHit {
    id: string
    title: string
    titles: string[]
    level: number
    score: number
  }
  export interface SearchOptions {
    limit?: number
  }
  export type SearchStatus = "idle" | "loading" | "ready" | "error"
  export interface UseSearchCollectionOptions {
    immediate?: boolean
  }
  export interface UseSearchCollectionResult {
    status: Accessor<SearchStatus>
    search(query: string, options?: SearchOptions): Promise<SearchHit[]>
    init(): Promise<void>
  }
  export function editAttrs(entry: EditTarget, field: string): Record<string, string>
  export function useContentPage<N extends CollectionName>(collection: N): Accessor<ContentPage<N> | undefined>
  export function useSearchCollection(
    name: string,
    { immediate }?: UseSearchCollectionOptions,
  ): UseSearchCollectionResult
}

// @hamur/content/html
declare module "@hamur/content/html" {
  type CollectionItem<N extends string> = N extends keyof HamurContentCollections
    ? HamurContentCollections[N]
    : N extends keyof HamurRunTimeCollections
      ? HamurRunTimeCollections[N]
      : ContentEntry
  type CollectionName = keyof HamurContentCollections extends never ? string : keyof HamurContentCollections & string
  type ContentEntry = PageEntry | DataEntry
  export type ContentPage<N extends string> = Extract<CollectionItem<N>, PageFields>
  export function ContentRenderer({ value, components, tag, excerpt, unwrap }: ContentRendererProps): string
  export interface ContentRendererProps {
    value: PageFields | MdRoot
    components?: Record<string, (props: ProseProps) => string> | false
    tag?: string
    excerpt?: boolean
    unwrap?: string
  }
  interface DataEntry extends DataFields {
    [field: string]: unknown
  }
  interface DataFields {
    collection: string
    id: string
    stem: string
    extension: string
  }
  interface EditTarget {
    collection: string
    id: string
  }
  interface HamurContentCollections {}
  interface HamurRunTimeCollections {}
  interface PageEntry extends DataEntry, PageFields {}
  interface PageFields extends DataFields {
    path: string
    title: string | undefined
    description: string | undefined
    seo: {
      title?: string
      description?: string
      [field: string]: unknown
    }
    navigation:
      | boolean
      | {
          title?: string
          icon?: string
        }
    draft: boolean
    navigationDirs?: Record<string, Record<string, unknown>>
    body: MdRoot
    excerpt: MdRoot | undefined
    headings: MdHeading[]
    toc: TocLink[]
    readingTime: number
  }
  export function ProseA({ href, ...rest }: ProseProps): string
  export const ProseBlockquote: (props: ProseProps) => string
  export const ProseCode: (props: ProseProps) => string
  export const ProseEm: (props: ProseProps) => string
  export const ProseH1: (props: ProseProps) => string
  export const ProseH2: (props: ProseProps) => string
  export const ProseH3: (props: ProseProps) => string
  export const ProseH4: (props: ProseProps) => string
  export const ProseH5: (props: ProseProps) => string
  export const ProseH6: (props: ProseProps) => string
  export const ProseHr: (props: ProseProps) => string
  export const ProseImg: (props: ProseProps) => string
  export const ProseLi: (props: ProseProps) => string
  export const ProseOl: (props: ProseProps) => string
  export const ProseP: (props: ProseProps) => string
  export function ProsePre({
    language: _language,
    highlights: _highlights,
    code: _code,
    filename,
    ...rest
  }: ProseProps): string
  export type ProseProps = Record<string, unknown> & {
    children?: string
  }
  export const ProseStrong: (props: ProseProps) => string
  export const ProseTable: (props: ProseProps) => string
  export const ProseUl: (props: ProseProps) => string
  export interface SearchHit {
    id: string
    title: string
    titles: string[]
    level: number
    score: number
  }
  export interface SearchOptions {
    limit?: number
  }
  export type SearchStatus = "idle" | "loading" | "ready" | "error"
  export interface UseSearchCollectionOptions {
    immediate?: boolean
  }
  export interface UseSearchCollectionResult {
    readonly status: SearchStatus
    onStatus(listener: (status: SearchStatus) => void): () => void
    search(query: string, options?: SearchOptions): Promise<SearchHit[]>
    init(): Promise<void>
  }
  export function editAttrs(entry: EditTarget, field: string): Record<string, string>
  export function useContentPage<N extends CollectionName>(collection: N): ContentPage<N> | undefined
  export function useSearchCollection(
    name: string,
    { immediate }?: UseSearchCollectionOptions,
  ): UseSearchCollectionResult
}

// @hamur/content/qwik
declare module "@hamur/content/qwik" {
  type CollectionItem<N extends string> = N extends keyof HamurContentCollections
    ? HamurContentCollections[N]
    : N extends keyof HamurRunTimeCollections
      ? HamurRunTimeCollections[N]
      : ContentEntry
  type CollectionName = keyof HamurContentCollections extends never ? string : keyof HamurContentCollections & string
  type ContentEntry = PageEntry | DataEntry
  export type ContentPage<N extends string> = Extract<CollectionItem<N>, PageFields>
  export const ContentRenderer: Component<ContentRendererProps>
  export interface ContentRendererProps {
    value: PageFields | MdRoot
    components?: Record<string, Component<any>> | false
    tag?: string
    excerpt?: boolean
    unwrap?: string
  }
  interface DataEntry extends DataFields {
    [field: string]: unknown
  }
  interface DataFields {
    collection: string
    id: string
    stem: string
    extension: string
  }
  interface EditTarget {
    collection: string
    id: string
  }
  interface HamurContentCollections {}
  interface HamurRunTimeCollections {}
  interface PageEntry extends DataEntry, PageFields {}
  interface PageFields extends DataFields {
    path: string
    title: string | undefined
    description: string | undefined
    seo: {
      title?: string
      description?: string
      [field: string]: unknown
    }
    navigation:
      | boolean
      | {
          title?: string
          icon?: string
        }
    draft: boolean
    navigationDirs?: Record<string, Record<string, unknown>>
    body: MdRoot
    excerpt: MdRoot | undefined
    headings: MdHeading[]
    toc: TocLink[]
    readingTime: number
  }
  export const ProseA: import("@qwik.dev/core/public.js").Component<ProseProps>
  export const ProseBlockquote: import("@qwik.dev/core/public.js").Component<ProseProps>
  export const ProseCode: import("@qwik.dev/core/public.js").Component<ProseProps>
  export const ProseEm: import("@qwik.dev/core/public.js").Component<ProseProps>
  export const ProseH1: import("@qwik.dev/core/public.js").Component<ProseProps>
  export const ProseH2: import("@qwik.dev/core/public.js").Component<ProseProps>
  export const ProseH3: import("@qwik.dev/core/public.js").Component<ProseProps>
  export const ProseH4: import("@qwik.dev/core/public.js").Component<ProseProps>
  export const ProseH5: import("@qwik.dev/core/public.js").Component<ProseProps>
  export const ProseH6: import("@qwik.dev/core/public.js").Component<ProseProps>
  export const ProseHr: import("@qwik.dev/core/public.js").Component<ProseProps>
  export const ProseImg: import("@qwik.dev/core/public.js").Component<ProseProps>
  export const ProseLi: import("@qwik.dev/core/public.js").Component<ProseProps>
  export const ProseOl: import("@qwik.dev/core/public.js").Component<ProseProps>
  export const ProseP: import("@qwik.dev/core/public.js").Component<ProseProps>
  export const ProsePre: import("@qwik.dev/core/public.js").Component<ProseProps>
  export type ProseProps = Record<string, unknown>
  export const ProseStrong: import("@qwik.dev/core/public.js").Component<ProseProps>
  export const ProseTable: import("@qwik.dev/core/public.js").Component<ProseProps>
  export const ProseUl: import("@qwik.dev/core/public.js").Component<ProseProps>
  export interface SearchHit {
    id: string
    title: string
    titles: string[]
    level: number
    score: number
  }
  export interface SearchOptions {
    limit?: number
  }
  export type SearchStatus = "idle" | "loading" | "ready" | "error"
  export interface UseSearchCollectionOptions {
    immediate?: boolean
  }
  export interface UseSearchCollectionResult {
    status: Readonly<Signal<SearchStatus>>
    search: QRL<(query: string, options?: SearchOptions) => Promise<SearchHit[]>>
    init: QRL<() => Promise<void>>
  }
  export function editAttrs(entry: EditTarget, field: string): Record<string, string>
  export function useContentPage<N extends CollectionName>(collection: N): Readonly<Signal<ContentPage<N> | undefined>>
  export function useSearchCollection(
    name: string,
    { immediate }?: UseSearchCollectionOptions,
  ): UseSearchCollectionResult
}

// @hamur/content/angular
declare module "@hamur/content/angular" {
  type CollectionItem<N extends string> = N extends keyof HamurContentCollections
    ? HamurContentCollections[N]
    : N extends keyof HamurRunTimeCollections
      ? HamurRunTimeCollections[N]
      : ContentEntry
  type CollectionName = keyof HamurContentCollections extends never ? string : keyof HamurContentCollections & string
  type ContentEntry = PageEntry | DataEntry
  export type ContentPage<N extends string> = Extract<CollectionItem<N>, PageFields>
  export class ContentRenderer {
    readonly value: import("@angular/core/types/core.js").InputSignal<MdRoot | PageFields | undefined>
    readonly components: import("@angular/core/types/core.js").InputSignal<
      false | Record<string, Type<unknown>> | undefined
    >
    readonly tag: import("@angular/core/types/core.js").InputSignal<string>
    readonly excerpt: import("@angular/core/types/core.js").InputSignalWithTransform<boolean, unknown>
    readonly unwrap: import("@angular/core/types/core.js").InputSignal<string | undefined>
    private readonly host
    private readonly renderer
    private readonly injector
    private readonly environment
    private readonly appRef
    private readonly app
    constructor()
  }
  interface DataEntry extends DataFields {
    [field: string]: unknown
  }
  interface DataFields {
    collection: string
    id: string
    stem: string
    extension: string
  }
  interface EditTarget {
    collection: string
    id: string
  }
  interface HamurContentCollections {}
  interface HamurRunTimeCollections {}
  export interface InjectSearchCollectionResult {
    status: Signal<SearchStatus>
    search(query: string, options?: SearchOptions): Promise<SearchHit[]>
    init(): Promise<void>
  }
  interface PageEntry extends DataEntry, PageFields {}
  interface PageFields extends DataFields {
    path: string
    title: string | undefined
    description: string | undefined
    seo: {
      title?: string
      description?: string
      [field: string]: unknown
    }
    navigation:
      | boolean
      | {
          title?: string
          icon?: string
        }
    draft: boolean
    navigationDirs?: Record<string, Record<string, unknown>>
    body: MdRoot
    excerpt: MdRoot | undefined
    headings: MdHeading[]
    toc: TocLink[]
    readingTime: number
  }
  export class ProseA {
    readonly href: import("@angular/core/types/core.js").InputSignal<string | undefined>
    constructor()
  }
  export class ProseBlockquote {}
  export class ProseCode {}
  export class ProseEm {}
  export class ProseH1 {}
  export class ProseH2 {}
  export class ProseH3 {}
  export class ProseH4 {}
  export class ProseH5 {}
  export class ProseH6 {}
  export class ProseHr {}
  export class ProseImg {}
  export class ProseLi {}
  export class ProseOl {}
  export class ProseP {}
  export class ProsePre {
    readonly language: import("@angular/core/types/core.js").InputSignal<string | undefined>
    readonly highlights: import("@angular/core/types/core.js").InputSignal<number[] | undefined>
    readonly code: import("@angular/core/types/core.js").InputSignal<string | undefined>
    readonly filename: import("@angular/core/types/core.js").InputSignal<string | undefined>
  }
  export class ProseStrong {}
  export class ProseTable {}
  export class ProseUl {}
  export interface SearchHit {
    id: string
    title: string
    titles: string[]
    level: number
    score: number
  }
  export interface SearchOptions {
    limit?: number
  }
  export type SearchStatus = "idle" | "loading" | "ready" | "error"
  export interface UseSearchCollectionOptions {
    immediate?: boolean
  }
  export function editAttrs(entry: EditTarget, field: string): Record<string, string>
  export function injectContentPage<N extends CollectionName>(collection: N): Signal<ContentPage<N> | undefined>
  export function injectSearchCollection(
    name: string,
    { immediate }?: UseSearchCollectionOptions,
  ): InjectSearchCollectionResult
}
