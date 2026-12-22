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
    format: string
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
  export function image(): StandardSchemaV1<unknown, ContentImage>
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
  export interface RenderedEntry {
    html: string
    headings: MdHeading[]
    ast: MdRoot
  }
  export function renderEntry(entry: ContentEntry): Promise<RenderedEntry>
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

// @hamur/content/diagnostics
declare module "@hamur/content/diagnostics" {
  export const DIAGNOSTICS: {
    readonly HAMUR_E5301: {
      readonly title: "content.config.ts is missing"
      readonly message: "@hamur/content needs content.config.ts in {rootDir}"
      readonly cause: "`content()` is in `use` and the app has no `content.config.ts`."
      readonly fix: "Create `content.config.ts` in the root of the app."
    }
    readonly HAMUR_E5302: {
      readonly title: "content.config.ts has no default export of defineContentConfig"
      readonly message: "content.config.ts must default-export defineContentConfig({{ collections: {{ … }} }})"
      readonly cause: "`content.config.ts` has no default export made by `defineContentConfig`."
      readonly fix: "Write `export default defineContentConfig({ collections: { … } })`."
    }
    readonly HAMUR_E5303: {
      readonly title: "A collection name is not a valid name"
      readonly message: 'content.config.ts: collection name "{name}" must match [a-z][A-Za-z0-9]*'
      readonly cause: "A collection name does not start with a lowercase letter or has a character other than letters and digits."
      readonly fix: "Rename it to match `[a-z][A-Za-z0-9]*`."
    }
    readonly HAMUR_E5304: {
      readonly title: "A collection sets both source and loader"
      readonly message: 'content.config.ts: collection "{name}" sets source and loader; set one'
      readonly cause: "`source` reads files through the built-in loaders and `loader` replaces them, so a collection takes one way of reading its entries."
      readonly fix: "Set one."
    }
    readonly HAMUR_E5305: {
      readonly title: "A collection sets neither source nor loader"
      readonly message: 'content.config.ts: collection "{name}" sets neither source nor loader'
      readonly cause: "A collection needs `source` (files to read) or `loader` (a custom loader) to have any entries."
      readonly fix: "Set one."
    }
    readonly HAMUR_E5306: {
      readonly title: "A collection loader has the wrong shape"
      readonly message: 'content.config.ts: collection "{name}": loader must be {{ name: string, load(ctx) }}'
      readonly cause: "A collection's `loader` is not `{ name: string, load(ctx) }`."
      readonly fix: "Write the loader in that shape."
    }
    readonly HAMUR_E5307: {
      readonly title: "A collection type is neither page nor data"
      readonly message: 'content.config.ts: collection "{name}": type must be "page" or "data" (got {type})'
      readonly cause: 'A collection\'s `type` is neither `"page"` nor `"data"`.'
      readonly fix: "Use one of the two."
    }
    readonly HAMUR_E5308: {
      readonly title: "A live collection loader has the wrong shape"
      readonly message: 'content.config.ts: live collection "{name}": loader must be {{ name?: string, loadCollection(filter), loadEntry(filter) }}'
      readonly cause: "A live collection's loader is not `{ name?, loadCollection(filter), loadEntry(filter) }`."
      readonly fix: "Write the loader in that shape."
    }
    readonly HAMUR_E5309: {
      readonly title: "A live collection uses fromComponent"
      readonly message: 'content.config.ts: live collection "{name}": fromComponent is build-time only; pass the component\'s propsSchema itself'
      readonly cause: "A live collection's schema comes from `fromComponent`, which reads at build time only."
      readonly fix: "Pass the component's `propsSchema` itself."
    }
    readonly HAMUR_E5310: {
      readonly title: "A live collection schema is not a Standard Schema"
      readonly message: 'content.config.ts: live collection "{name}": schema must be a Standard Schema'
      readonly cause: "A live collection's `schema` is not a Standard Schema."
      readonly fix: "Use a schema library that implements Standard Schema."
    }
    readonly HAMUR_E5311: {
      readonly title: "content transformers is not an array"
      readonly message: "content.config.ts: transformers must be an array of defineTransformer({{ … }})"
      readonly cause: "`transformers` in the content config is not an array."
      readonly fix: "Write an array of `defineTransformer({ … })`."
    }
    readonly HAMUR_E5312: {
      readonly title: "A transformer name is not a non-empty string"
      readonly message: "{at}: name must be a non-empty string"
      readonly cause: "A transformer's `name` is not a non-empty string."
      readonly fix: "Give the transformer a name."
    }
    readonly HAMUR_E5313: {
      readonly title: "Two transformers have one name"
      readonly message: '{at}: name "{name}" is listed twice'
      readonly cause: "Two transformers have the same `name`."
      readonly fix: "Rename one."
    }
    readonly HAMUR_E5314: {
      readonly title: "A transformer extensions is not an array of dotted extensions"
      readonly message: '{at} "{name}": extensions must be an array of extensions with a dot, like [".adoc"]'
      readonly cause: "A transformer's `extensions` is not an array of strings that start with a dot."
      readonly fix: 'Write `extensions: [".adoc"]`.'
    }
    readonly HAMUR_E5315: {
      readonly title: "A transformer hook is not a function"
      readonly message: '{at} "{name}": {key} must be a function'
      readonly cause: "A hook of a transformer (such as `parse` or `transform`) is not a function."
      readonly fix: "Make it a function."
    }
    readonly HAMUR_E5316: {
      readonly title: "A transformer claims a built-in content format"
      readonly message: '{at} "{name}": {extension} is a built-in content format'
      readonly cause: "A transformer lists an extension of a built-in content format (`.md`, `.yml`, `.json`, …)."
      readonly fix: "Remove the extension from the transformer."
    }
    readonly HAMUR_E5317: {
      readonly title: "Two transformers parse one extension"
      readonly message: '{at} "{name}": {extension} is already parsed by transformer "{other}"'
      readonly cause: "Two transformers list the same extension."
      readonly fix: "Keep it in one."
    }
    readonly HAMUR_E5318: {
      readonly title: "fromComponent gets an empty path"
      readonly message: "fromComponent: the component path must be a non-empty string"
      readonly cause: "`fromComponent` got an empty or non-string path."
      readonly fix: "Pass the path of a component file."
    }
    readonly HAMUR_E5319: {
      readonly title: "fromComponent is read outside content.config.ts"
      readonly message: "fromComponent: {path} is read only through content.config.ts"
      readonly cause: "`fromComponent` runs in a file other than `content.config.ts`."
      readonly fix: "Call it in `content.config.ts`."
    }
    readonly HAMUR_E5320: {
      readonly title: "A fromComponent component cannot be imported at build"
      readonly message: "fromComponent: {file} is not importable at build; export propsSchema from {props}.props.ts"
      readonly cause: "The component named in `fromComponent` cannot be imported at build time, as it is a component of a library that needs a compiler."
      readonly fix: "Export `propsSchema` from a `<component>.props.ts` file beside it."
    }
    readonly HAMUR_E5321: {
      readonly title: "A fromComponent component is not found"
      readonly message: "fromComponent: {path} not found"
      readonly cause: "The path given to `fromComponent` does not exist."
      readonly fix: "Fix the path."
    }
    readonly HAMUR_E5322: {
      readonly title: "A fromComponent component exports no propsSchema"
      readonly message: "fromComponent: {path} exports no propsSchema"
      readonly cause: "The component given to `fromComponent` does not export `propsSchema`."
      readonly fix: "Export `propsSchema`."
    }
    readonly HAMUR_E5323: {
      readonly title: "content.search is not false or { collections }"
      readonly message: "content.search must be false or {{ collections: string[] }}"
      readonly cause: "`content.search` is not `false` or `{ collections: string[] }`."
      readonly fix: "Write one of the two."
    }
    readonly HAMUR_E5324: {
      readonly title: "content.search names a collection that does not exist"
      readonly message: "{at} is not a collection of content.config.ts"
      readonly cause: "`content.search.collections` names a collection that is not in `content.config.ts`."
      readonly fix: "Fix the name."
    }
    readonly HAMUR_E5325: {
      readonly title: "content.search names a collection that is not exposed"
      readonly message: "{at} is not exposed to the client (expose: false); the search index is served to the browser"
      readonly cause: "`content.search.collections` names a collection with `expose: false`. The search index is served to the browser."
      readonly fix: "Expose the collection, or remove it from the search."
    }
    readonly HAMUR_E5326: {
      readonly title: "content.search names a data collection"
      readonly message: "{at} is not a page collection; only pages have sections"
      readonly cause: "`content.search.collections` names a data collection. Only page collections have sections."
      readonly fix: "Remove it from the search."
    }
    readonly HAMUR_E5327: {
      readonly title: 'content.raw is not a boolean or "body"'
      readonly message: 'content.raw must be a boolean or "body" (got {value})'
      readonly cause: '`content.raw` turns on serving each page entry\'s source at `<path>.md` and takes only `true`, `false` or `"body"`.'
      readonly fix: 'Use `true`, `false` or `"body"`.'
    }
    readonly HAMUR_E5328: {
      readonly title: "content.llms has the wrong shape"
      readonly message: "{at} must be {shape}"
      readonly cause: "`content.llms` is not `true`, `false` or an object of the shape the module reads. The message names the key."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E5329: {
      readonly title: "content.llms is set without site.url"
      readonly message: "content.llms needs site.url for absolute page URLs"
      readonly cause: "`content.llms` is on and `site.url` is not set, so the page URLs cannot be absolute."
      readonly fix: "Set `site.url`."
    }
    readonly HAMUR_E5330: {
      readonly title: "A content.llms section names a collection that does not exist"
      readonly message: "{at}.collection {collection} is not a collection of content.config.ts"
      readonly cause: "A section of `content.llms` names a collection that is not in `content.config.ts`."
      readonly fix: "Fix the name."
    }
    readonly HAMUR_E5331: {
      readonly title: "A content.llms section names a data collection"
      readonly message: "{at}.collection {collection} is not a page collection"
      readonly cause: "A section of `content.llms` names a data collection."
      readonly fix: "Name a page collection."
    }
    readonly HAMUR_E5332: {
      readonly title: "content.clientQuery is neither api nor local"
      readonly message: 'content.clientQuery must be "api" or "local" (got {value})'
      readonly cause: '`content.clientQuery` chooses how `queryCollection` runs in the browser: `"api"` posts to the server, `"local"` fetches the collection once; nothing else is read.'
      readonly fix: "Use one of the two."
    }
    readonly HAMUR_E5333: {
      readonly title: "content.clientQuery api is set with a static preset"
      readonly message: 'content.clientQuery "api" needs a server; a static preset uses "local"'
      readonly cause: '`content.clientQuery` is `"api"` and the preset is a static one, which has no server.'
      readonly fix: 'Use `"local"`.'
    }
    readonly HAMUR_E5334: {
      readonly title: "content.prerender is not a boolean"
      readonly message: "content.prerender must be a boolean (got {value})"
      readonly cause: "`content.prerender` adds the path of every page entry to the prerendered routes and takes only `true` or `false`."
      readonly fix: "Use `true` or `false`."
    }
    readonly HAMUR_E5335: {
      readonly title: "A content.api option has an invalid value"
      readonly message: "content.api{field} must be {shape} (got {shown})"
      readonly cause: "`content.api` is not `{ rest?, graphql? }` of booleans."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E5336: {
      readonly title: "content.api.rest is on with a static preset"
      readonly message: "content.api.rest needs a server; a static preset serves no route"
      readonly cause: "`content.api.rest` is on and the preset is a static one, which has no server route."
      readonly fix: "Turn it off, or use a server preset."
    }
    readonly HAMUR_E5337: {
      readonly title: "content.api.graphql is on without server.graphql"
      readonly message: "content.api.graphql needs server.graphql on"
      readonly cause: "`content.api.graphql` is on and `server.graphql` is off."
      readonly fix: "Turn `server.graphql` on."
    }
    readonly HAMUR_E5338: {
      readonly title: "content.chunkSize is not a positive integer"
      readonly message: "content.chunkSize must be a positive integer (got {value})"
      readonly cause: "`content.chunkSize` is the number of entries per chunk of a collection in the server bundle, so it must be a whole number of 1 or more."
      readonly fix: "Use a positive integer."
    }
    readonly HAMUR_E5339: {
      readonly title: "Two generated GraphQL types have one name"
      readonly message: 'content.api.graphql: two generated types are named "{name}"; rename a collection or a field'
      readonly cause: "Two types generated for the GraphQL API of the content have one name."
      readonly fix: "Rename a collection or a field."
    }
    readonly HAMUR_E5340: {
      readonly title: "Two collections have one GraphQL Query field"
      readonly message: 'content.api.graphql: Query.{field} of collection "{name}" is also Query.{field} of collection "{other}"; rename one'
      readonly cause: "Two collections give the same `Query` field in the generated GraphQL schema."
      readonly fix: "Rename one of the collections."
    }
    readonly HAMUR_E5341: {
      readonly title: "A generated GraphQL type has the name of a collection's type"
      readonly message: 'content.api.graphql: the generated type "{shared}" has the name of a collection\'s type; rename the collection'
      readonly cause: "A type the content module generates has the name of a type of one of your collections."
      readonly fix: "Rename the collection."
    }
    readonly HAMUR_E5342: {
      readonly title: "A content.csv option has an invalid value"
      readonly message: "content.csv{field} must be {shape} (got {shown})"
      readonly cause: "`content.csv` sets how the loaders read `.csv` files; its delimiter must be one character and its header a boolean."
      readonly fix: "Use `{ delimiter?: string, header?: boolean }` with a one-character delimiter that is not a quote or a line break."
    }
    readonly HAMUR_E5343: {
      readonly title: "A schema output is not JSON"
      readonly message: "{at}a schema output must be JSON (got {kind})"
      readonly cause: "The output of a collection schema is not JSON."
      readonly fix: "Make the schema output plain JSON values."
    }
    readonly HAMUR_E5344: {
      readonly title: "A content entry fails its collection schema"
      readonly message: "The entry fails its collection schema:\n{issues}"
      readonly cause: "A content entry does not pass its collection's schema. The message gives the schema's issues."
      readonly fix: "Fix the entry, or the schema."
    }
    readonly HAMUR_E5345: {
      readonly title: "A schema output is not an object"
      readonly message: "{at}a schema output must be an object"
      readonly cause: "The output of a collection schema is not an object."
      readonly fix: "Make the schema output an object."
    }
    readonly HAMUR_E5346: {
      readonly title: "A content field name is reserved"
      readonly message: '{shown}: {kind} field "{field}" is reserved'
      readonly cause: "A content entry has a field with a name Hamur reserves for its own."
      readonly fix: "Rename the field."
    }
    readonly HAMUR_E5347: {
      readonly title: "A content transformer fails"
      readonly message: '{shown}: transformer "{transformer}" failed: {error}'
      readonly cause: "A content transformer threw. The message names the file and the transformer."
      readonly fix: "Fix the transformer, or the file it failed on."
    }
    readonly HAMUR_E5348: {
      readonly title: "A content transformer returns no object"
      readonly message: '{shown}: transformer "{transformer}" must return an object from {hook}'
      readonly cause: "A transformer's `transform` or `parse` returned something that is not an object."
      readonly fix: "Return an object."
    }
    readonly HAMUR_E5349: {
      readonly title: "A content:file:afterParse hook fails"
      readonly message: "{shown}: content:file:afterParse failed: {error}"
      readonly cause: "A `content:file:afterParse` hook threw."
      readonly fix: "Fix the hook, or the file it failed on."
    }
    readonly HAMUR_E5350: {
      readonly title: "A data entry is not an object"
      readonly message: "{place}: a data entry is an object"
      readonly cause: "A file in a data collection holds a value that is not an object."
      readonly fix: "Write each entry as an object."
    }
    readonly HAMUR_E5351: {
      readonly title: "A content:file:beforeParse hook fails"
      readonly message: "{file}: content:file:beforeParse failed: {error}"
      readonly cause: "A `content:file:beforeParse` hook threw."
      readonly fix: "Fix the hook, or the file it failed on."
    }
    readonly HAMUR_E5352: {
      readonly title: "A content:file:beforeParse hook leaves a body that is not a string"
      readonly message: "{file}: content:file:beforeParse must leave file.body a string"
      readonly cause: "A `content:file:beforeParse` hook left `file.body` as a value that is not a string."
      readonly fix: "Leave a string."
    }
    readonly HAMUR_E5353: {
      readonly title: "A content loader fails"
      readonly message: 'content: loader "{loader}" failed: {error}'
      readonly cause: "A collection loader threw. The message names the loader and the error."
      readonly fix: "Fix the loader."
    }
    readonly HAMUR_E5354: {
      readonly title: "Two content files have one path"
      readonly message: "content: {other} and {shown} both have path {path}"
      readonly cause: "Two content files give one `path`."
      readonly fix: "Rename one, or give one another path."
    }
    readonly HAMUR_E5355: {
      readonly title: "A content file has a format that is not supported"
      readonly message: "{shown}: .{extension} is not {kind} ({formats})"
      readonly cause: "A content file has an extension that the collection does not read."
      readonly fix: "Use `md`, `yml`, `yaml`, `json`, `json5`, `toml` or `csv`, or add a transformer."
    }
    readonly HAMUR_E5356: {
      readonly title: "A page collection file holds several documents"
      readonly message: "{shown}: a page collection entry is one document; move the file to a data collection"
      readonly cause: "A file in a page collection holds more than one document. A page entry is one document."
      readonly fix: "Move the file to a data collection."
    }
    readonly HAMUR_E5357: {
      readonly title: "A content file holds the wrong kind of value"
      readonly message: "{shown}: a {kind} file holds an object"
      readonly cause: "A file holds a kind of value that its collection does not take, for example an array in a page file."
      readonly fix: "Write the value the message names."
    }
    readonly HAMUR_E5358: {
      readonly title: "A data file is not found"
      readonly message: "{shown}: file not found"
      readonly cause: "A data file named in a collection does not exist."
      readonly fix: "Fix the path."
    }
    readonly HAMUR_E5359: {
      readonly title: "A content data file has a syntax error"
      readonly message: "The data file has a syntax error: {cause}"
      readonly cause: "A content data file (YAML, JSON, TOML, CSV) has a syntax error; the message is the parser's. In YAML an alias that points at itself and aliases that stand for too much text are errors too."
      readonly fix: "Fix the file."
    }
    readonly HAMUR_E5360: {
      readonly title: "A csv row has another field count than its header"
      readonly message: "row has {count} {noun}, the header has {header}"
      readonly cause: "A row of a CSV file has a number of fields other than its header."
      readonly fix: "Give every row as many fields as the header."
    }
    readonly HAMUR_E5361: {
      readonly title: "A content source repository is not a GitHub or GitLab URL"
      readonly message: "content: {repository} is not a GitHub or GitLab repository URL"
      readonly cause: "A git source's repository is not a GitHub or GitLab URL."
      readonly fix: "Use the URL of a repository on one of them."
    }
    readonly HAMUR_E5362: {
      readonly title: "A repository archive is larger than its limit once unpacked"
      readonly message: "content: cannot read the archive of {shown} (larger than {maxUnpacked} bytes unpacked)"
      readonly cause: "A repository archive is larger than the limit once unpacked."
      readonly fix: "Use a smaller repository, or a subfolder of it."
    }
    readonly HAMUR_E5363: {
      readonly title: "A repository archive cannot be read"
      readonly message: "content: cannot read the archive of {shown} ({error})"
      readonly cause: "The archive of a repository could not be read. The message ends with the reason."
      readonly fix: "Check the repository and the network, then build again."
    }
    readonly HAMUR_E5364: {
      readonly title: "A repository archive entry leaves the repository"
      readonly message: 'content: {shown}: archive entry "{name}" leaves the repository'
      readonly cause: "An entry of the repository archive has a path that leaves the repository. The archive is refused."
      readonly fix: "Use another source."
    }
    readonly HAMUR_E5365: {
      readonly title: "A git source sets both branch and tag"
      readonly message: "content: {shown}: set branch or tag, not both"
      readonly cause: "A branch and a tag each name a commit to download, so a git source with both has two refs to choose from."
      readonly fix: "Set one."
    }
    readonly HAMUR_E5366: {
      readonly title: "A repository cannot be fetched and has no cached copy"
      readonly message: "content: cannot fetch {shown} and no cached copy exists ({reason})"
      readonly cause: "A repository cannot be fetched, and there is no cached copy."
      readonly fix: "Check the network and the repository's access, then build again."
    }
    readonly HAMUR_E5367: {
      readonly title: "A repository archive cannot be fetched"
      readonly message: "content: cannot fetch {shown} ({status})"
      readonly cause: "The repository archive could not be fetched. The message ends with the reason."
      readonly fix: "Check the URL, the branch or tag, and the token."
    }
    readonly HAMUR_E5368: {
      readonly title: "The cached copy of a repository is missing"
      readonly message: "content: the cached copy of {repository} at {cwd} is missing"
      readonly cause: "The cached copy of a repository is missing from its cache folder."
      readonly fix: "Build again so the repository is fetched."
    }
    readonly HAMUR_W5369: {
      readonly title: "A collection schema has no JSON Schema for the editor"
      readonly message: "{name}: schema has no JSON Schema{reason}; no editor schema written"
      readonly cause: "A collection's schema gives no JSON Schema, so no editor schema is written for the collection."
      readonly fix: "Use a schema library that supports `~standard.jsonSchema`, if you want editor support."
    }
    readonly HAMUR_E5370: {
      readonly title: "A collection matches an .mdx file"
      readonly message: 'content.config.ts: collection "{collection}" matched {file}; MDX is code, not data: make it a page or import it'
      readonly cause: "A collection's `source` matches an `.mdx` file. Collections hold Markdown and data files; MDX is compiled to code."
      readonly fix: "Move the file under `app/pages/` or import it from a component, or narrow the collection's `include` so it no longer matches."
    }
    readonly HAMUR_E5371: {
      readonly title: "content.api has a key that is not an option"
      readonly message: "content.api has no key {key}; it takes rest and graphql"
      readonly cause: "`content.api` has a key other than `rest` and `graphql`."
      readonly fix: "Remove the key, or use `rest` or `graphql`."
    }
    readonly HAMUR_E5372: {
      readonly title: "A data file holds neither an array nor an object"
      readonly message: "{shown}: expected an array or an object of entries"
      readonly cause: "A file of a `file` loader holds a value that is neither an array nor an object, such as a string or a number."
      readonly fix: "Write the file as an array of entries or an object with one entry for each key."
    }
    readonly HAMUR_E5373: {
      readonly title: "A repository archive is larger than its limit when downloaded"
      readonly message: "content: cannot fetch {shown} (the archive is larger than {maxBytes} bytes)"
      readonly cause: "The repository archive that the server answered is larger than the download limit."
      readonly fix: "Use a smaller repository, or a subfolder of it."
    }
    readonly HAMUR_E5374: {
      readonly title: "useContentPage is called for a data collection"
      readonly message: "useContentPage({collection}): a data collection has no paths"
      readonly cause: "`useContentPage` reads the page of a path, and a data collection has entries without paths."
      readonly fix: "Call it with a page collection."
    }
    readonly HAMUR_E5375: {
      readonly title: "ContentRenderer has no value"
      readonly message: "ContentRenderer: value is required"
      readonly cause: "`ContentRenderer` is rendered without a `value` in dev."
      readonly fix: "Pass the entry, or its body, as `value`."
    }
    readonly HAMUR_E5376: {
      readonly title: "A search collection is not in content.search.collections"
      readonly message: "{call}({name}): add {name} to {option}"
      readonly cause: '`useSearchCollection` or `searchCollection` names a collection that `content.search.collections` does not list, nor, for one with `store: "db"` on a server preset, `cms.search.collections`.'
      readonly fix: 'Add the collection to `content.search.collections`; on a server preset one with `store: "db"` goes in `cms.search.collections`.'
    }
    readonly HAMUR_E5377: {
      readonly title: "renderEntry is called with an entry of a data collection"
      readonly message: 'renderEntry needs a page collection entry (got data collection "{collection}")'
      readonly cause: "`renderEntry` renders a Markdown body, and an entry of a data collection has none."
      readonly fix: "Pass an entry of a page collection."
    }
    readonly HAMUR_E5378: {
      readonly title: "A live collection filter is not plain JSON"
      readonly message: "the filter must be plain JSON ({problem})"
      readonly cause: "The filter of a live collection query holds a value that is not JSON, or refers to itself."
      readonly fix: "Pass strings, finite numbers, booleans, null, arrays and plain objects."
    }
    readonly HAMUR_E5379: {
      readonly title: "A name is not a live collection"
      readonly message: "{call}: {name} is not a live collection of content.config.ts"
      readonly cause: "A live query names a collection that `content.config.ts` does not define as a live collection."
      readonly fix: "Use the name of a live collection of `content.config.ts`."
    }
    readonly HAMUR_E5380: {
      readonly title: "refreshContent collections is not a list of names"
      readonly message: "refreshContent: collections must be an array of collection names"
      readonly cause: "`refreshContent` got `collections` that is not an array of strings."
      readonly fix: "Pass an array of collection names."
    }
    readonly HAMUR_E5381: {
      readonly title: "refreshContent names an unknown collection"
      readonly message: "refreshContent: {name} is not a collection of content.config.ts"
      readonly cause: "`refreshContent` names a collection that `content.config.ts` does not define."
      readonly fix: "Use the name of a collection of `content.config.ts`."
    }
    readonly HAMUR_E5382: {
      readonly title: "useContentPage runs without @hamur/content"
      readonly message: "useContentPage: add content() to use"
      readonly cause: "`useContentPage` is called and `content()` is not in `use`."
      readonly fix: "Add `content()` to `use`."
    }
    readonly HAMUR_E5383: {
      readonly title: "The refresh request body is not valid"
      readonly message: "POST /_hamur/content/refresh: the body must be JSON {{ collections?: string[] }}"
      readonly cause: "A request to the refresh route has a body that is not JSON of that shape."
      readonly fix: "Send JSON with an optional array of collection names."
    }
    readonly HAMUR_E5384: {
      readonly title: "A search query is not a string"
      readonly message: "search: the query is a string (got {shown})"
      readonly cause: "`search` got a query that is not a string."
      readonly fix: "Pass a string."
    }
    readonly HAMUR_E5385: {
      readonly title: "A search limit is not a non-negative integer"
      readonly message: "search: limit must be a non-negative integer"
      readonly cause: "`search` got a `limit` that is not a non-negative integer."
      readonly fix: "Pass a non-negative integer."
    }
    readonly HAMUR_E5386: {
      readonly title: "A fromComponent schema is asked to validate at run time"
      readonly message: "fromComponent: {path} is read only through content.config.ts at build"
      readonly cause: "A schema made by `fromComponent` is validated at run time, and it is read only at build through `content.config.ts`."
      readonly fix: "Use the schema only in `content.config.ts`."
    }
    readonly HAMUR_E5387: {
      readonly title: "A CSV file has an unterminated quoted field"
      readonly message: "The CSV file has an unterminated quoted field"
      readonly cause: "A quoted field of a CSV content file is not closed before the file ends."
      readonly fix: "Close the quote."
    }
    readonly HAMUR_E5388: {
      readonly title: "A CSV file has a character after a closing quote"
      readonly message: "The CSV file has an unexpected character after a closing quote"
      readonly cause: "A quoted field of a CSV content file continues after its closing quote."
      readonly fix: "Move the character into the quotes, or double the quote."
    }
    readonly HAMUR_E5389: {
      readonly title: "A CSV file has a quote in an unquoted field"
      readonly message: "The CSV file has an unexpected quote in an unquoted field"
      readonly cause: "A field of a CSV content file that does not start with a quote has one inside."
      readonly fix: "Quote the field and double the inner quote."
    }
    readonly HAMUR_E5390: {
      readonly title: "useSearchCollection searches on the server"
      readonly message: "useSearchCollection({name}) searches only in the browser; on the server call searchCollection from @hamur/content/server"
      readonly cause: "`search()` or `init()` of `useSearchCollection` is called while the server renders. The server bundle of a page holds no search index."
      readonly fix: "Call them in the browser, from an event or after mount, or search in a handler with `searchCollection` from `@hamur/content/server`."
    }
    readonly HAMUR_E5391: {
      readonly title: "A collection's store is not db"
      readonly message: 'collection "{name}": store must be "db" (got {shown})'
      readonly cause: '`store` of a collection in `content.config.ts` is set to a value other than `"db"`.'
      readonly fix: 'Set `store: "db"` for a collection whose entries `@hamur/cms` keeps, or remove `store`.'
    }
    readonly HAMUR_E5392: {
      readonly title: "A collection with store db without @hamur/cms"
      readonly message: 'collection "{name}" has store: "db", which @hamur/cms provides; add cms() to use'
      readonly cause: 'A collection sets `store: "db"`, and `cms()` is not in `use`: its rows are read through the store `@hamur/cms` adds.'
      readonly fix: "Add `cms()` to `use`, or read the collection from files with `source`."
    }
    readonly HAMUR_E5393: {
      readonly title: "content.clientQuery local with a collection of store db"
      readonly message: 'content.clientQuery "local" cannot serve collection "{name}", which has store: "db"; its rows are read at run time'
      readonly cause: '`content.clientQuery` is `"local"` on a server preset, and an exposed collection sets `store: "db"`. A chunk written at build would never show a publish.'
      readonly fix: 'Use `clientQuery: "api"`, or set `expose: false` on the collection.'
    }
    readonly HAMUR_E5394: {
      readonly title: "content.search lists a collection of store db"
      readonly message: 'content.search.collections[{index}] "{name}" has store: "db"; @hamur/cms builds its search index at run time'
      readonly cause: '`content.search.collections` names a collection with `store: "db"` on a server preset. An index built at build would never show a publish.'
      readonly fix: "Move it to `cms.search.collections`: the task `cms:search` builds its index after each publish."
    }
    readonly HAMUR_E5395: {
      readonly title: "content.raw with a page collection of store db"
      readonly message: 'content.raw cannot write the Markdown of collection "{name}", which has store: "db"; its rows are not in the build output'
      readonly cause: '`content.raw` is on, on a server preset, and a page collection sets `store: "db"`. A file written at build would never show a publish.'
      readonly fix: 'Turn `content.raw` off; on a server preset the entries of a collection with `store: "db"` have no `<path>.md`.'
      readonly retired: true
    }
    readonly HAMUR_E5396: {
      readonly title: "content.llms reads a collection of store db"
      readonly message: 'content.llms section "{title}" reads collection "{name}", which has store: "db"; its rows are not in the build output'
      readonly cause: 'A section of `content.llms` reads a collection with `store: "db"` on a server preset. A file written at build would never show a publish.'
      readonly fix: 'Remove the section from `content.llms`; on a server preset `/llms.txt` lists no collection with `store: "db"`.'
      readonly retired: true
    }
    readonly HAMUR_E5397: {
      readonly title: "content.prerender with a page collection of store db"
      readonly message: 'content.prerender cannot prerender collection "{name}", which has store: "db"; a prerendered file never shows a publish'
      readonly cause: '`content.prerender` is on, on a server preset, and a page collection sets `store: "db"`.'
      readonly fix: "Turn `content.prerender` off, or cache the pages with `swr` or `cache` route rules."
    }
    readonly HAMUR_E5398: {
      readonly title: "A collection sets both store db and loader"
      readonly message: 'content.config.ts: collection "{name}" sets store: "db" and loader; set one'
      readonly cause: 'A collection sets `store: "db"` and `loader`. A loader reads the entries at build; the rows of `store: "db"` are read at run time, so one collection cannot take both.'
      readonly fix: 'Keep `store: "db"` for entries kept in `@hamur/cms`, or `loader` for entries read at build; only `source` joins `store`.'
    }
    readonly HAMUR_E5399: {
      readonly title: "The read of a collection cannot be kept"
      readonly message: 'content.config.ts: collection "{name}"{problem}'
      readonly cause: 'A collection sets a `read` that is not `"everyone"`, `"signedIn"` or `"policy"`, one whose module is not in `use`, or one on a live collection, which takes none.'
      readonly fix: 'Use one of the three values, and add `auth()` to `use` for `"signedIn"` or `cms()` for `"policy"`. Remove `read` from a live collection.'
    }
    readonly HAMUR_E5400: {
      readonly title: "A closed collection would be written for every visitor"
      readonly message: '{what} has read "{read}"{why}'
      readonly cause: 'A collection whose `read` is not `"everyone"` is built with a static preset or is listed in `content.search.collections`. Both write files that every visitor can fetch.'
      readonly fix: 'Build with a server preset, take the collection out of `content.search.collections`, or set `read: "everyone"`.'
    }
  }
}
