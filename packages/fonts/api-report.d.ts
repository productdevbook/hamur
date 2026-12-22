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

// @hamur/fonts/diagnostics
declare module "@hamur/fonts/diagnostics" {
  export const DIAGNOSTICS: {
    readonly HAMUR_E5701: {
      readonly title: "A fonts option has an invalid value"
      readonly message: "{subject} must be {expected} (got {shown})"
      readonly cause: "A `fonts` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E5702: {
      readonly title: "A font provider cannot be reached and no cached copy exists"
      readonly message: "[fonts] cannot reach {host} and no cached copy of {written} exists"
      readonly cause: "A font provider cannot be reached and the font is not in the cache."
      readonly fix: "Check the network, or build once with the network so the font is cached."
    }
    readonly HAMUR_E5703: {
      readonly title: "A font problem is an error under fonts.throwOnError"
      readonly message: "Font problem"
      readonly cause: "`fonts.throwOnError` is on and a font problem occurred. The message gives the problem."
      readonly fix: "Fix the problem, or turn `fonts.throwOnError` off."
      readonly retired: true
    }
    readonly HAMUR_W5704: {
      readonly title: "A font problem is a warning"
      readonly message: "Font problem"
      readonly cause: "A font problem occurred and `fonts.throwOnError` is off. The message gives the problem."
      readonly fix: "Fix the problem the message names."
      readonly retired: true
    }
    readonly HAMUR_E5705: {
      readonly title: "A stylesheet has an unterminated string"
      readonly message: "unterminated string on line {line}"
      readonly cause: "The font scan reads a stylesheet that has a string with no closing quote."
      readonly fix: "Close the string."
    }
    readonly HAMUR_E5706: {
      readonly title: "getFontData names a family that is not resolved"
      readonly message: 'fonts: "{family}" is not a resolved family ({families})'
      readonly cause: "`getFontData` was asked for a family that `fonts.families` did not resolve."
      readonly fix: "Name a family of `fonts.families`."
    }
    readonly HAMUR_E5707: {
      readonly title: "A fonts option has an invalid value (value not accepted)"
      readonly message: "{subject} {value} is not {expected}"
      readonly cause: "A `fonts` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E5708: {
      readonly title: "A fonts option has an invalid value (unknown option)"
      readonly message: "{subject} is not an option; use {allowed}"
      readonly cause: "A `fonts` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E5709: {
      readonly title: "A fonts option has an invalid value (path that does not exist)"
      readonly message: "{subject} {value} does not exist"
      readonly cause: "A `fonts` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E5710: {
      readonly title: "A fonts option has an invalid value (fonts.providers.adobe.options.id is required (the Adobe Fonts kit id))"
      readonly message: "fonts.providers.adobe.options.id is required (the Adobe Fonts kit id)"
      readonly cause: "A `fonts` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E5711: {
      readonly title: "A fonts option has an invalid value (….subsets must list at least one subset)"
      readonly message: "{at}.subsets must list at least one subset"
      readonly cause: "A `fonts` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E5712: {
      readonly title: "A fonts option has an invalid value (… … could not be loaded: …)"
      readonly message: "{at} {value} could not be loaded: {error}"
      readonly cause: "A `fonts` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E5713: {
      readonly title: "A fonts option has an invalid value (… … must default-export { name, resolveFont } (got …))"
      readonly message: "{at} {value} must default-export {{ name, resolveFont }} (got {exported})"
      readonly cause: "A `fonts` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E5714: {
      readonly title: "A fonts option has an invalid value (… … exports name …; the key and the name must match)"
      readonly message: "{at} {value} exports name {name}; the key and the name must match"
      readonly cause: "A `fonts` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E5715: {
      readonly title: "A fonts option has an invalid value (fonts.fallbacks.…[…] … has no metrics here (…))"
      readonly message: "fonts.fallbacks.{generic}[{i}] {font} has no metrics here ({FALLBACK_SYSTEM_FONTS})"
      readonly cause: "A `fonts` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E5716: {
      readonly title: "A fonts option has an invalid value (… … is listed twice; merge the entries)"
      readonly message: "{at} {name} is listed twice; merge the entries"
      readonly cause: "A `fonts` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E5717: {
      readonly title: "A fonts option has an invalid value (… sets src and provider; src means no provider is asked)"
      readonly message: "{at} sets src and provider; src means no provider is asked"
      readonly cause: "A `fonts` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E5718: {
      readonly title: "A fonts option has an invalid value (….weights lists … weights for … src file…; list one weight per file)"
      readonly message: "{at}.weights lists {weights} weights for {src} src file{s}; list one weight per file"
      readonly cause: "A `fonts` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E5719: {
      readonly title: "A font file could not be downloaded"
      readonly message: "Could not download {url}: {cause}"
      readonly cause: "A font file named by a face could not be fetched, so its remote URL stays in the CSS. `fonts.throwOnError` is on, so it is an error."
      readonly fix: "Check the network and the URL, or serve the file yourself with `src`."
    }
    readonly HAMUR_W5720: {
      readonly title: "A font file could not be downloaded (warning)"
      readonly message: "Could not download {url}: {cause}"
      readonly cause: "A font file named by a face could not be fetched, so its remote URL stays in the CSS. `fonts.throwOnError` is off, so it is a warning."
      readonly fix: "Check the network and the URL, or serve the file yourself with `src`."
    }
    readonly HAMUR_E5721: {
      readonly title: "A font provider failed"
      readonly message: "Provider {provider} failed for font {name}: {cause}"
      readonly cause: "A font provider threw while it resolved the family. `fonts.throwOnError` is on, so it is an error."
      readonly fix: "Fix the cause the message gives, or use another provider."
    }
    readonly HAMUR_W5722: {
      readonly title: "A font provider failed (warning)"
      readonly message: "Provider {provider} failed for font {name}: {cause}"
      readonly cause: "A font provider threw while it resolved the family. `fonts.throwOnError` is off, so it is a warning."
      readonly fix: "Fix the cause the message gives, or use another provider."
    }
    readonly HAMUR_E5723: {
      readonly title: "No font provider has the family"
      readonly message: "No provider found for font {name}"
      readonly cause: "No provider of `fonts.providers` knows the family. `fonts.throwOnError` is on, so it is an error."
      readonly fix: "Check the family name, add a provider, or set `src`."
    }
    readonly HAMUR_W5724: {
      readonly title: "No font provider has the family (warning)"
      readonly message: "No provider found for font {name}"
      readonly cause: "No provider of `fonts.providers` knows the family. `fonts.throwOnError` is off, so it is a warning."
      readonly fix: "Check the family name, add a provider, or set `src`."
    }
    readonly HAMUR_E5725: {
      readonly title: "A font is CFF and glyphs cannot subset it"
      readonly message: "Font {family} is CFF; glyphs applies to TrueType outlines only"
      readonly cause: "`glyphs` cuts TrueType outlines, and the font file has CFF outlines. `fonts.throwOnError` is on, so it is an error."
      readonly fix: "Use a TrueType file, or remove `glyphs`."
    }
    readonly HAMUR_W5726: {
      readonly title: "A font is CFF and glyphs cannot subset it (warning)"
      readonly message: "Font {family} is CFF; glyphs applies to TrueType outlines only"
      readonly cause: "`glyphs` cuts TrueType outlines, and the font file has CFF outlines. `fonts.throwOnError` is off, so it is a warning."
      readonly fix: "Use a TrueType file, or remove `glyphs`."
    }
    readonly HAMUR_E5727: {
      readonly title: "A variable font cannot be subset by glyphs"
      readonly message: "Font {family} is a variable font with gvar; glyphs does not subset it"
      readonly cause: "`glyphs` does not cut a variable font that has a gvar table. `fonts.throwOnError` is on, so it is an error."
      readonly fix: "Use a static file, or remove `glyphs`."
    }
    readonly HAMUR_W5728: {
      readonly title: "A variable font cannot be subset by glyphs (warning)"
      readonly message: "Font {family} is a variable font with gvar; glyphs does not subset it"
      readonly cause: "`glyphs` does not cut a variable font that has a gvar table. `fonts.throwOnError` is off, so it is a warning."
      readonly fix: "Use a static file, or remove `glyphs`."
    }
    readonly HAMUR_E5729: {
      readonly title: "A font file has no readable cmap"
      readonly message: "No fallback metrics for font {family}: its file has no readable cmap"
      readonly cause: "The fallback metrics are read from the character map, and the font file has none that can be read. `fonts.throwOnError` is on, so it is an error."
      readonly fix: "Use another file for the family, or give the fallback metrics yourself."
    }
    readonly HAMUR_W5730: {
      readonly title: "A font file has no readable cmap (warning)"
      readonly message: "No fallback metrics for font {family}: its file has no readable cmap"
      readonly cause: "The fallback metrics are read from the character map, and the font file has none that can be read. `fonts.throwOnError` is off, so it is a warning."
      readonly fix: "Use another file for the family, or give the fallback metrics yourself."
    }
  }
}
