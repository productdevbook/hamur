import type { SerializedLoad } from "./serialized.ts"

/** Filled in by `.hamur/types/loaders.d.ts` (typegen): route name → its loader's data. */
export interface HamurLoaders {}

/** Filled in by `.hamur/types/search.d.ts` (typegen): route name → the output of its page's `search` schema, the string record when it has none. */
export interface HamurSearch {}

/**
 * Filled in by `.hamur/types/search.d.ts` (typegen): route name → what the `search` schemas of its page and the pages above it take
 * as input, any record when none has one.
 */
export interface HamurSearchInput {}

/** Filled in by `.hamur/types/search.d.ts` (typegen): route name → the keys of its load file's `searchKeys`, and for a page that exports `entries` the names its reads take with `searchParam()`, which its `entries` may list beside the params. */
export interface HamurSearchKeys {}

/** Filled in by `.hamur/types/errors.d.ts` (typegen): route name → the `Errors` type its page exports, for `useError<N>()`. */
export interface HamurErrors {}

/** Filled in by `.hamur/types/config.d.ts` (typegen): each `app/transport.ts` key → what its `decode` returns, kept by `Serialized`. */
export interface HamurTransported {}

/** The data of the named route's loader as the payload carries it, once typegen ran; `unknown` before. */
export type LoaderData<N extends string> = N extends keyof HamurLoaders ? SerializedLoad<HamurLoaders[N]> : unknown

/** Filled in by `.hamur/types/config.d.ts`: `runtimeConfig` (server) and its `public` part. */
export interface HamurRuntimeConfig {}
export interface HamurPublicRuntimeConfig {}

/** Filled in by `.hamur/types/routes.d.ts` (typegen): each layout name, layers and modules included. */
export interface HamurLayouts {}

/** Augmented by the app with its own `meta` keys; once it has a member, `PageMeta` takes no other key. */
export interface HamurPageMeta {}

/** Filled in by `.hamur/types/plugins.d.ts` (typegen): what the app plugins `provide`, on `useApp()`. */
export interface HamurAppProvides {}

/** Filled in by `.hamur/types/plugins.d.ts` (typegen): the name of each app plugin, which `dependsOn` takes. */
export interface HamurPluginNames {}

/** A registry interface as typegen filled it; `Record<string, unknown>` while it is empty. */
export type ConfigShape<T> = keyof T extends never ? Record<string, unknown> : T
