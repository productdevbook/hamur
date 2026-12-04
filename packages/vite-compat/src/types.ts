// Copied by hand from the types of Vite 8.3.5 and Rolldown, which this package may not import.

export interface ViteConfigEnv {
  command: "serve" | "build"
  mode: string
  isSsrBuild?: boolean
  isPreview?: boolean
}

/** What `config`, `configResolved` and an `apply` function see: Hamur's resolved config in Vite's names. */
export interface ViteConfigView {
  root: string
  base: string
  mode: string
  command: "serve" | "build"
  isProduction: boolean
  build: { outDir: string; assetsDir: string; sourcemap: boolean | "hidden" }
  define: Record<string, string>
  resolve: { alias: Record<string, string> }
  plugins: []
}

/** A Vite plugin as `fromVite` reads it; structural, so Vite's own `Plugin` type is assignable. */
export interface VitePluginLike {
  name: string
  enforce?: "pre" | "post"
  // `any`, not `unknown`: Vite's own `(config: UserConfig, env) => boolean` must stay assignable under strictFunctionTypes.
  apply?: "serve" | "build" | ((this: void, config: any, env: ViteConfigEnv) => boolean)
  config?: unknown
  configResolved?: unknown
  buildStart?: unknown
  resolveId?: unknown
  load?: unknown
  transform?: unknown
  buildEnd?: unknown
  closeBundle?: unknown
  configureServer?: unknown
  configurePreviewServer?: unknown
  transformIndexHtml?: unknown
  handleHotUpdate?: unknown
  hotUpdate?: unknown
  options?: unknown
  outputOptions?: unknown
  renderStart?: unknown
  renderChunk?: unknown
  generateBundle?: unknown
  writeBundle?: unknown
  augmentChunkHash?: unknown
  banner?: unknown
  footer?: unknown
  intro?: unknown
  outro?: unknown
  moduleParsed?: unknown
  resolveDynamicImport?: unknown
  resolveFileUrl?: unknown
  resolveImportMeta?: unknown
  renderDynamicImport?: unknown
  shouldTransformCachedModule?: unknown
  watchChange?: unknown
  closeWatcher?: unknown
}

export type VitePluginOption =
  VitePluginLike | false | null | undefined | VitePluginOption[] | Promise<VitePluginOption>

type MaybeArray<T> = T | T[]

/** Rolldown's `GeneralHookFilter`: a string is a glob for ids and a substring for code. */
export type StringFilter =
  MaybeArray<string | RegExp> | { include?: MaybeArray<string | RegExp>; exclude?: MaybeArray<string | RegExp> }

export interface HookFilter {
  id?: StringFilter
  code?: StringFilter
}

export type HookOrder = "pre" | "post" | null

/** Rolldown's `ObjectHook`: the function, or `{ handler, order?, filter? }` (Vite 6.3+). */
export type ObjectHook<T> = T | { handler: T; order?: HookOrder; filter?: HookFilter }

export interface SourceDescription {
  code: string
  map?: unknown
  moduleType?: string
}

export interface PartialResolvedId {
  id: string
  external?: boolean | "absolute" | "relative"
}

export type ResolveIdResult = string | null | undefined | false | PartialResolvedId
export type LoadResult = string | null | undefined | SourceDescription
export type TransformResult = string | null | undefined | (Partial<SourceDescription> & { code?: string })

export interface EmittedAsset {
  type: "asset"
  name?: string
  fileName?: string
  originalFileName?: string
  source: string | Uint8Array
}

export interface EmittedChunk {
  type: "chunk" | "prebuilt-chunk"
}

/** The part of Rollup's `PluginContext` that `@hamur/vite-compat` gives a hook as `this`. */
export interface PluginContext {
  meta: { watchMode: boolean }
  warn(message: string | { message: string }): void
  error(message: string | { message: string }): never
  resolve(source: string, importer?: string): Promise<{ id: string; external: false } | null>
  emitFile(file: EmittedAsset | EmittedChunk): string
  getFileName(referenceId: string): string
  addWatchFile(file: string): void
  getModuleInfo(): never
  getModuleIds(): never
  parse(): never
  load(): never
  setAssetSource(): never
}

export type ResolveIdHook = (
  this: PluginContext,
  source: string,
  importer: string | undefined,
  options: { ssr: boolean; isEntry: false; attributes: Record<string, string> },
) => ResolveIdResult | Promise<ResolveIdResult>
export type LoadHook = (this: PluginContext, id: string, options: { ssr: boolean }) => LoadResult | Promise<LoadResult>
export type TransformHook = (
  this: PluginContext,
  code: string,
  id: string,
  options: { ssr: boolean; moduleType: string },
) => TransformResult | Promise<TransformResult>
export type ConfigHook = (
  this: PluginContext,
  config: ViteConfigView,
  env: ViteConfigEnv,
) => Record<string, unknown> | null | void | Promise<Record<string, unknown> | null | void>
export type ConfigResolvedHook = (this: PluginContext, config: Readonly<ViteConfigView>) => void | Promise<void>
export type BuildHook = (this: PluginContext) => void | Promise<void>
