// Loads hamur so the augmentation below resolves in a program where nothing else imports bare "hamur".
import type {} from "hamur"
import type { ContentEntry, LiveCollectionDefinition, LiveCollectionItemOf } from "./types.ts"

export { default } from "./module.ts"
export { defineCollection, defineContentConfig, defineLiveCollection, defineTransformer } from "./define.ts"
export { fromComponent } from "./component.ts"
export { image } from "./image.ts"
export type { ContentImage } from "./image.ts"
export type { PropsSchemaOf } from "./component.ts"
export { file } from "./loaders/file.ts"
export { glob } from "./loaders/glob.ts"
export type { GlobOptions } from "./loaders/glob.ts"
export type {
  CacheHint,
  CollectionDefinition,
  CollectionItemOf,
  CollectionSource,
  ContentConfig,
  ContentEntry,
  ContentFile,
  ContentOptions,
  ContentLoader,
  LiveCollectionDefinition,
  LiveCollectionItemOf,
  LiveLoader,
  LiveLoaderEntry,
  LlmsOptions,
  DataEntry,
  DataFields,
  LoaderContext,
  LoaderEntry,
  PageEntry,
  PageFields,
  RemoteSourceOptions,
  Serialized,
  SourceOptions,
  Transformer,
} from "./types.ts"

/** Typegen fills it, `HamurContentCollections[<collection>] = <item type>`; empty until the app has a `content.config.ts` typegen has read. */
export interface HamurContentCollections {}

/**
 * The collections made at run time, which `queryCollection(event, name)` alone reads: `hamur cms pull` of `@hamur/cms` adds each one
 * of the base site as its schema types it; until a pull, and with `cms.tenancy`, every name is a `CmsEntry`. Empty without `@hamur/cms`.
 */
export interface HamurRunTimeCollections {}

/** The collection names of `content.config.ts`, `string` while typegen has written none. */
export type CollectionName = keyof HamurContentCollections extends never
  ? string
  : keyof HamurContentCollections & string

/** The item type of collection `N`; while typegen has written none, its run-time type, else `ContentEntry`. */
export type CollectionItem<N extends string> = N extends keyof HamurContentCollections
  ? HamurContentCollections[N]
  : N extends keyof HamurRunTimeCollections
    ? HamurRunTimeCollections[N]
    : ContentEntry

/** The field names of collection `N`; `string` while typegen has written none or the schema has an open output. */
export type CollectionField<N extends string> = keyof CollectionItem<N> & string

/** Typegen fills it, `HamurLiveCollections[<collection>] = <its defineLiveCollection(…)>`. */
export interface HamurLiveCollections {}

/** The live collection names of `content.config.ts`, `string` while typegen has written none. */
export type LiveCollectionName = keyof HamurLiveCollections extends never ? string : keyof HamurLiveCollections & string

type LiveDefinitionOf<N extends string> = N extends keyof HamurLiveCollections
  ? HamurLiveCollections[N]
  : LiveCollectionDefinition

/** The `data` type of live collection `N`'s entries; `Record<string, unknown>` while typegen has written none. */
export type LiveCollectionItem<N extends string> = N extends keyof HamurLiveCollections
  ? LiveCollectionItemOf<HamurLiveCollections[N]>
  : Record<string, unknown>

/** The filter `getLiveCollection(N, filter)` passes to `loadCollection`. */
export type LiveCollectionFilter<N extends string> =
  LiveDefinitionOf<N> extends { loader: { loadCollection(filter: infer F): unknown } } ? F : unknown

/** The filter `getLiveEntry(N, filter)` passes to `loadEntry`. */
export type LiveEntryFilter<N extends string> =
  LiveDefinitionOf<N> extends { loader: { loadEntry(filter: infer F): unknown } } ? F : unknown

declare module "hamur" {
  /** What `hamur dev` sends a page when a content file is saved. */
  interface HamurDevEvents {
    "content:update": import("./build/dev.ts").ContentUpdate
    "content:error": import("./build/dev.ts").ContentFailure
    "content:fixed": import("./build/dev.ts").ContentFixed
  }
  interface HamurHooks {
    /** Before a file is parsed; assign `file.body` to change what the parser reads. */
    "content:file:beforeParse": (context: {
      file: import("./types.ts").ContentFile
      collection: string
    }) => void | Promise<void>
    /** After the schema and the transformers; change `entry` in place. */
    "content:file:afterParse": (context: {
      file: import("./types.ts").ContentFile
      entry: import("./types.ts").ContentEntry
      collection: string
    }) => void | Promise<void>
  }
}
