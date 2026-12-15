import { extname } from "node:path"
import { familyKey } from "./scan.ts"
import { metaKey, type MetaCache } from "./build/cache.ts"
import type { ResolvedFamily, ResolvedFontsOptions } from "./options.ts"
import type { FontFaceData, FontFormat, FontProvider } from "./types.ts"
import { noProvider, providerFailed, type FontProblem } from "./build/problems.ts"
import { DiagnosticError } from "hamur/kit"
import { HAMUR_E5702 } from "./diagnostics/HAMUR_E5702.ts"

export interface ResolvedFamilyFaces {
  /** The name written in the `font-family` descriptor. */
  name: string
  faces: FontFaceData[]
  entry?: ResolvedFamily
  /** The provider that answered; none for a family with `src`. */
  provider?: string
}

export interface FontResolver {
  /** The faces of a family the CSS names, or `undefined` when none are found or the family is left to the app. */
  resolve(name: string): Promise<ResolvedFamilyFaces | undefined>
  /** The family's options when `fonts.families` lists it. */
  listed(name: string): ResolvedFamily | undefined
  /** Changes when an answer is added, for the dev cache of the transform chain. */
  version(): number
}

export interface ResolverScope {
  options: ResolvedFontsOptions
  builtIn: Record<string, FontProvider>
  /** A warning; the caller logs it once or, with `throwOnError`, throws it. */
  report(problem: FontProblem): void
  fetch?: typeof fetch
  /** Provider answers of these providers are kept between builds; the others are asked each time. */
  cache?: { store: MetaCache; providers: ReadonlySet<string> }
}

class Unreachable extends Error {
  constructor(readonly host: string) {
    super(`cannot reach ${host}`)
  }
}

const FORMATS: Record<string, FontFormat> = { ".woff2": "woff2", ".woff": "woff", ".ttf": "ttf", ".otf": "otf" }

function sourceFaces(entry: ResolvedFamily): FontFaceData[] {
  return entry.src!.map((file, index) => {
    const format = FORMATS[extname(file).toLowerCase()]
    const weight = entry.ownWeights ? entry.weights[index] : undefined
    return {
      src: [{ url: file, ...(format ? { format } : {}) }],
      ...(weight !== undefined ? { weight: String(weight) } : {}),
      style: entry.styles[index] ?? entry.styles[0] ?? "normal",
    }
  })
}

export function createResolver({
  options,
  builtIn,
  report,
  fetch: given = globalThis.fetch,
  cache,
}: ResolverScope): FontResolver {
  const entries = new Map(options.families.map((family) => [familyKey(family.name), family]))
  const answers = new Map<string, Promise<ResolvedFamilyFaces | undefined>>()
  let version = 0
  const fetchFn = (async (input, init) => {
    try {
      return await given(input, init)
    } catch (error) {
      throw new Unreachable(new URL(input instanceof Request ? input.url : String(input)).host)
    }
  }) as typeof fetch

  const ask = async (name: string): Promise<ResolvedFamilyFaces | undefined> => {
    const entry = entries.get(familyKey(name))
    const written = entry?.name ?? name
    if (entry?.src) return { name: written, faces: sourceFaces(entry), entry }
    if (entry?.provider === "none") return undefined
    const defaults = entry ?? options.defaults
    const names = entry?.provider
      ? [entry.provider]
      : options.priority.filter((provider) => !options.disabled.has(provider))
    for (const provider of names) {
      const found = options.custom[provider] ?? builtIn[provider]
      if (!found) continue
      try {
        const request = {
          weights: defaults.weights.map(String),
          styles: defaults.styles,
          subsets: defaults.subsets,
          formats: defaults.formats,
          ...(entry?.glyphs !== undefined ? { glyphs: entry.glyphs } : {}),
          ...(options.providerOptions[provider] ? { options: options.providerOptions[provider] } : {}),
        }
        const stored = cache?.providers.has(provider) ? cache.store : undefined
        const key = stored ? metaKey(provider, written, request) : ""
        const hit = await stored?.get(key)
        if (hit) return { name: written, faces: hit.fonts, provider, ...(entry ? { entry } : {}) }
        const resolution = await found.resolveFont(written, { ...request, fetch: fetchFn })
        if (resolution && stored) await stored.set(key, resolution).catch(() => {})
        if (resolution) return { name: written, faces: resolution.fonts, provider, ...(entry ? { entry } : {}) }
      } catch (error) {
        if (error instanceof Unreachable)
          throw new DiagnosticError(HAMUR_E5702, { host: error.host, written: JSON.stringify(written) })
        report(
          providerFailed(provider, JSON.stringify(written), error instanceof Error ? error.message : String(error)),
        )
      }
    }
    report(noProvider(JSON.stringify(written)))
    return undefined
  }

  return {
    resolve(name) {
      const key = familyKey(name)
      let answer = answers.get(key)
      if (!answer) {
        answer = ask(name)
        answers.set(key, answer)
        void answer.then(
          () => void version++,
          () => {},
        )
      }
      return answer
    },
    listed: (name) => entries.get(familyKey(name)),
    version: () => version,
  }
}
