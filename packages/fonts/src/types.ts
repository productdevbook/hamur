export type FontFormat = "woff2" | "woff" | "ttf" | "otf"
export type FontStyle = "normal" | "italic" | "oblique"
export type FontDisplay = "auto" | "block" | "swap" | "fallback" | "optional"
export type FontWeight = number | `${number}` | `${number} ${number}`

export interface FontDefaults {
  weights: FontWeight[]
  styles: FontStyle[]
  subsets: string[]
  display: FontDisplay
  formats: FontFormat[]
  preload: boolean
}

export interface FontFamilyOptions extends Partial<FontDefaults> {
  name: string
  provider?: string
  src?: string | string[]
  unicodeRange?: string
  stretch?: string
  featureSettings?: string
  variationSettings?: string
  glyphs?: string
  global?: boolean
}

export interface FontsOptions {
  enabled?: boolean
  priority?: string[]
  providers?: Record<string, false | string | { options?: Record<string, unknown> }>
  defaults?: Partial<FontDefaults>
  families?: FontFamilyOptions[]
  processCSSVariables?: boolean | "font-prefixed-only"
  fallbacks?: false | Record<string, string[]>
  localSources?: boolean
  cache?: boolean
  throwOnError?: boolean
}

export interface ResolveFontOptions {
  weights: string[]
  styles: FontStyle[]
  subsets: string[]
  formats: FontFormat[]
  glyphs?: string
  options?: Record<string, unknown>
  fetch: typeof fetch
}

export interface FontFaceData {
  src: Array<{ url: string; format?: FontFormat } | { name: string }>
  weight?: string
  style?: string
  stretch?: string
  unicodeRange?: string
  display?: string
  featureSettings?: string
  variationSettings?: string
  subset?: string
}

export interface FontResolution {
  fonts: FontFaceData[]
  fallbacks?: string[]
}

export interface FontProvider {
  name: string
  /** The faces of `family` for `options`, or `undefined` when this provider does not have it. A thrown error is a failure of the provider, not of the family. */
  resolveFont(family: string, options: ResolveFontOptions): Promise<FontResolution | undefined>
}
