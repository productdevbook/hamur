// Written by scripts/api-report.ts from the declarations tsc emits for each entry point; run bun run api-report after a change.

// @hamur/fonts
declare module "@hamur/fonts" {
  export interface FontDefaults {
    weights: FontWeight[]
    styles: FontStyle[]
    subsets: string[]
    display: FontDisplay
    formats: FontFormat[]
    preload: boolean
  }
  type FontDisplay = "auto" | "block" | "swap" | "fallback" | "optional"
  export interface FontFaceData {
    src: Array<
      | {
          url: string
          format?: FontFormat
        }
      | {
          name: string
        }
    >
    weight?: string
    style?: string
    stretch?: string
    unicodeRange?: string
    display?: string
    featureSettings?: string
    variationSettings?: string
    subset?: string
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
  export type FontFormat = "woff2" | "woff" | "ttf" | "otf"
  export interface FontProvider {
    name: string
    resolveFont(family: string, options: ResolveFontOptions): Promise<FontResolution | undefined>
  }
  export interface FontResolution {
    fonts: FontFaceData[]
    fallbacks?: string[]
  }
  type FontStyle = "normal" | "italic" | "oblique"
  type FontWeight = number | `${number}` | `${number} ${number}`
  export interface FontsOptions {
    enabled?: boolean
    priority?: string[]
    providers?: Record<
      string,
      | false
      | string
      | {
          options?: Record<string, unknown>
        }
    >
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
  const _default: import("hamur/kit").HamurModule<FontsOptions, FontsOptions>
  export { _default as default }
}
declare module "hamur" {
  interface HamurHooks {
    "fonts:providers": (providers: Record<string, FontProvider>) => void | Promise<void>
    "fonts:resolved": (resolved: { family: string; faces: FontFaceData[]; files: string[] }) => void | Promise<void>
  }
}

// @hamur/fonts/server
declare module "@hamur/fonts/server" {
  export interface FontData {
    src: string
    weight: string
    style: string
    format: string
  }
  export type FontFamilyName = keyof HamurFontFamilies extends never ? string : Extract<keyof HamurFontFamilies, string>
  export interface HamurFontFamilies {}
  export const fonts: Record<
    string,
    {
      src: string
      weight: string
      style: string
      format: string
    }[]
  >
  export const getFontData: (
    family: import("./src/server/data.ts").FontFamilyName,
  ) => import("./src/server/data.ts").FontData[]
}

// @hamur/fonts/providers
declare module "@hamur/fonts/providers" {
  interface FontFaceData {
    src: Array<
      | {
          url: string
          format?: FontFormat
        }
      | {
          name: string
        }
    >
    weight?: string
    style?: string
    stretch?: string
    unicodeRange?: string
    display?: string
    featureSettings?: string
    variationSettings?: string
    subset?: string
  }
  type FontFormat = "woff2" | "woff" | "ttf" | "otf"
  interface FontProvider {
    name: string
    resolveFont(family: string, options: ResolveFontOptions): Promise<FontResolution | undefined>
  }
  interface FontResolution {
    fonts: FontFaceData[]
    fallbacks?: string[]
  }
  type FontStyle = "normal" | "italic" | "oblique"
  interface ResolveFontOptions {
    weights: string[]
    styles: FontStyle[]
    subsets: string[]
    formats: FontFormat[]
    glyphs?: string
    options?: Record<string, unknown>
    fetch: typeof fetch
  }
  export function createNpmProvider(scope: { rootDir: string }): FontProvider
  export const remoteProviders: Record<string, FontProvider>
}
