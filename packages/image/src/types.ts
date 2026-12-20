import type { HamurEvent } from "hamur/server"
import type { SizesInput } from "./runtime/sizes.ts"

export type ImageFormat = "avif" | "webp" | "jpeg" | "png"
export type ImageFit = "cover" | "contain" | "fill" | "inside" | "outside"

/** The provider-neutral transform request. */
export interface ImageModifiers {
  /** CSS pixels times density, rounded up to `image.widths`. */
  width?: number
  /** Sent only with `fit`. */
  height?: number
  fit?: ImageFit
  format?: ImageFormat
  /** 1 to 100. */
  quality?: number
  rotate?: 90 | 180 | 270
  /** Mirror about the x-axis. */
  flip?: boolean
  /** Mirror about the y-axis. */
  flop?: boolean
  /** A hex colour (`#fff`, `#ffffff`) behind transparent pixels and the padding of `fit: "contain"`. */
  background?: string
  /** The blur radius in the service's own scale. */
  blur?: number
  /** A provider's own keys. */
  [provider: string]: string | number | boolean | undefined
}

export interface ImageProviderContext {
  /** After the modifier rules are applied. */
  modifiers: ImageModifiers
  /** `image.providers.<name>.options`. */
  options: Record<string, unknown>
  /** `app.baseURL` with one trailing slash. */
  baseURL: string
}

/** Turns a source and image modifiers into a URL. */
export interface ImageProvider {
  /** The output formats a URL can ask for; `[]` when the service only negotiates. */
  formats: readonly ImageFormat[]
  /** True when omitting the format makes the service pick one from `Accept`. */
  negotiates: boolean
  /** The fits it makes; others degrade. */
  fits: readonly ImageFit[]
  /** The transforms beyond width, height, fit, format and quality it takes: `rotate`, `flip`, `flop` and its own keys. */
  modifiers: readonly string[]
  getImage(src: string, ctx: ImageProviderContext): string
}

/** Provider name → the keys its `modifiers` lists (`string` for a custom provider), filled by typegen. */
export interface HamurImageProviders {}
/** Preset name → `true`, filled by typegen. */
export interface HamurImagePresets {}

/** A provider the build bundles; `string` while typegen has not run. */
export type HamurImageProvider = keyof HamurImageProviders extends never ? string : keyof HamurImageProviders & string
/** A preset of `image.presets`; `string` while typegen has not run. */
export type HamurImagePreset = keyof HamurImagePresets extends never ? string : keyof HamurImagePresets & string

type CommonModifier = "width" | "height" | "fit" | "format" | "quality"

/** `ImageModifiersOf` over the registry `R`. */
export type ModifiersIn<R, P extends string> = [keyof R] extends [never]
  ? ImageModifiers
  : [keyof R & string] extends [P]
    ? ImageModifiers
    : P extends keyof R
      ? R[P] extends string
        ? string extends R[P]
          ? ImageModifiers
          : { [K in CommonModifier | R[P]]?: ImageModifiers[K] }
        : ImageModifiers
      : ImageModifiers

/** `ImageProviderChoice` over the registry `R`. */
export type ProviderChoiceIn<R> =
  | { provider?: undefined; modifiers?: ImageModifiers }
  | ([keyof R] extends [never]
      ? { provider: string; modifiers?: ImageModifiers }
      : { [P in keyof R & string]: { provider: P; modifiers?: ModifiersIn<R, P> } }[keyof R & string])

/** The modifiers `provider` takes: the common ones and those it lists. Every key for a custom provider, for more than one provider and while typegen has not run. */
export type ImageModifiersOf<P extends string> = ModifiersIn<HamurImageProviders, P>

/** `modifiers` typed by the `provider` beside it; every key when none is named. */
export type ImageProviderChoice = ProviderChoiceIn<HamurImageProviders>

export interface ImageSizes {
  src: string
  srcset?: string
  sizes?: string
  width?: number
  height?: number
}

export interface ImageProviderConfig {
  /** A built-in provider name (default: the key) or the path of a custom provider file. */
  provider?: string
  options?: Record<string, unknown>
  /** The modifiers every image of this provider starts from; a preset's and the call's win key by key. */
  modifiers?: ImageModifiers
}

export interface ImagePreset {
  provider?: string
  modifiers: ImageModifiers
  /** `getSizes`' `sizes` when the call gives none. */
  sizes?: SizesInput
  /** `getSizes`' `densities` when the call gives none. */
  densities?: number[]
}

export interface ImageOptions {
  /** `"auto"` (default), `"hamur"`, `"none"`, a built-in provider or a key of `providers`. */
  provider?: string
  providers?: Record<string, ImageProviderConfig>
  presets?: Record<string, ImagePreset>
  /** Breakpoint names of `sizes`, in CSS pixels; default `{ sm: 640, md: 768, lg: 1024, xl: 1280, "2xl": 1536 }`. */
  screens?: Record<string, number>
  /** Pixel densities, each from 1 to 4; default `[1, 2]`. */
  densities?: number[]
  /** The allowed widths; default every screen times every density, plus 64, 128, 256, 384. */
  widths?: number[]
  /** Output formats in order of preference; default `["webp"]`. */
  format?: ImageFormat[]
  /** Default `quality` modifier, 1 to 100; unset sends none. */
  quality?: number
  /** Remote sources allowed: host patterns (`https` only) or URL patterns. */
  domains?: string[]
  /** A `src` starting with a key is that URL plus the rest. */
  alias?: Record<string, string>
  /** Where local sources are read from; default the public dirs. */
  dir?: string
  maxPixels?: number
  maxBytes?: number
  prerender?: string[]
  sources?: { blob?: { prefix: string } }
  /** The `hamur` provider's route: `path` (default `"/_hamur/image/"`) and the `max-age` in seconds of an answer whose URL is not pinned (default 3600). */
  endpoint?: { path?: string; maxAge?: number }
}

export interface ResolvedProvider {
  /** The built-in provider's name; absent for a custom file. */
  builtIn?: string
  /** The custom provider's file as written in the config. */
  file?: string
  options: Record<string, unknown>
  modifiers?: ImageModifiers
}

export interface ResolvedImageOptions {
  provider: string
  providers: Record<string, ResolvedProvider>
  presets: Record<string, ImagePreset>
  screens: Record<string, number>
  densities: number[]
  widths: number[]
  format: ImageFormat[]
  quality?: number
  domains: string[]
  alias: Record<string, string>
  /** Absolute directories local sources are read from, highest priority first. */
  dirs: string[]
  maxPixels: number
  maxBytes: number
  prerender: string[]
  sources: { blob?: { prefix: string } }
  endpoint: { path: string; maxAge: number }
}

declare const resolvedName: unique symbol

/** A provider name `auto` has been resolved to; `resolveProvider` makes it. */
export type ImageProviderName = string & { readonly [resolvedName]: true }

/** The options the build's setup steps take: `provider` is never `auto`. */
export interface ImageBuildOptions extends Omit<ResolvedImageOptions, "provider"> {
  provider: ImageProviderName
}

/** What `#hamur/image/options` holds: the part of the resolved options a URL needs. */
export interface ImageRuntimeOptions {
  baseURL: string
  /** Never `auto`: the build wrote the name it resolved to. */
  provider: string
  providers: Record<string, { file?: string; options: Record<string, unknown>; modifiers?: ImageModifiers }>
  presets: Record<string, ImagePreset>
  screens: Record<string, number>
  densities: number[]
  widths: number[]
  format: ImageFormat[]
  quality?: number
  domains: string[]
  alias: Record<string, string>
  /** The `hamur` route below `baseURL`, `image.endpoint.path` without its leading `/`; default `"_hamur/image/"`. */
  path?: string
  /** `app.buildAssetsDir` below `baseURL`, ending in `/`, `""` for the root; default `"_hamur/"`. A `src` below it is a file of the build, pinned by its name. */
  assetsDir?: string
  /** Where the `hamur` provider transforms at build, which reads no blob: `providers` are the keys naming it. */
  blobUntransformed?: { prefixes: string[]; providers: string[] }
}

/** `#hamur/image/sources`: `"/<path>"` to `[width, height, format, v, animated?]`. */
export type ImageSources = Record<string, [width: number, height: number, format: string, v: string, animated?: true]>

/** What `#hamur/image/endpoint` holds: the endpoint's own settings, written where transforms run at run time. */
export interface ImageEndpointOptions {
  /** `hamur dev`: sources are read live from `dirs` and answered `no-cache`. */
  dev: boolean
  /** The absolute source dirs, under `hamur dev` only. */
  dirs: string[]
  /** `image.dir` outside the public dirs: a built server reads sources from the `assets:image` mount. */
  assets: boolean
  maxPixels: number
  /** The most bytes read from a remote source. */
  maxBytes: number
  /** `image.sources.blob.prefix`. */
  blobPrefix?: string
  /** `image.endpoint.maxAge`; default 3600. */
  maxAge?: number
}

/** What `allow` of an `ImageBlobStore` answers. */
export type ImageBlobAnswer = boolean | string | { pathname: string; public: true }

/** What the endpoint reads blob sources from. Declared here, since `@hamur/image` does not depend on `@hamur/blob`. */
export interface ImageBlobStore {
  get(pathname: string): Promise<Blob | undefined>
  /**
   * Called with the request's event before `get`; `false` answers 404 as a missing blob does, and a string is the pathname `get` is called
   * with in place of `key`. `public: true` says that everyone who may read the URL gets the same image, so browsers and shared caches keep it.
   */
  allow?(key: string, event: HamurEvent): ImageBlobAnswer | Promise<ImageBlobAnswer>
}
