import { existsSync } from "node:fs"
import { readFile } from "node:fs/promises"
import { isAbsolute, join } from "node:path"
import { addTransform, diagnostic, useLogger, type HamurContext } from "hamur/kit"
import { fallbackFaceRule, fontFaceRule, insertEdits, insertRules, quote } from "../inject.ts"
import type { ResolvedFontsOptions } from "../options.ts"
import { createLocalProvider } from "../providers/local.ts"
import { createNpmProvider, remoteProviders } from "../providers/index.ts"
import { createResolver } from "../resolve.ts"
import { familyKey, isSystemFamily, scanCss } from "../scan.ts"
import { createMetaCache, fontsDirOf } from "./cache.ts"
import type { FontRegistry } from "./data.ts"
import type { PreloadNames } from "./preload.ts"
import { fallbackFamily, fallbackOverrides, familyMetrics, SYSTEM_METRICS, type FontMetrics } from "./fallbacks.ts"
import { createFontFiles } from "./files.ts"
import { createSubsetter } from "./subset.ts"
import { publicUrlsKept } from "./public-url.ts"
import { setupProviders } from "./providers.ts"
import type { FontFaceData, FontProvider } from "../types.ts"
import { DiagnosticError } from "hamur/kit"
import { HAMUR_E5703 } from "../diagnostics/HAMUR_E5703.ts"
import { HAMUR_W5704 } from "../diagnostics/HAMUR_W5704.ts"

/** The `fonts:css` transform, which writes the `@font-face` rules of the families a stylesheet names. */
export function setupScan(
  options: ResolvedFontsOptions,
  hamur: HamurContext,
  preload: PreloadNames,
  registry: FontRegistry,
): void {
  const log = useLogger("fonts")
  const { srcDir, publicDir, layers, app } = hamur.options
  const roots = [{ srcDir, publicDir }, ...layers]
  const report = (message: string) => {
    if (options.throwOnError) throw new DiagnosticError(HAMUR_E5703, { text: message })
    log.warn(diagnostic(HAMUR_W5704, { text: message.replace(/^\[fonts\] /, "") }))
  }
  const fontsDir = fontsDirOf(options.cache, hamur)
  const files = createFontFiles(join(fontsDir, "files"), report, options.cache)
  const providers: Record<string, FontProvider> = {
    ...remoteProviders,
    npm: createNpmProvider({ rootDir: hamur.options.rootDir }),
    local: createLocalProvider({
      assetDirs: roots.map((root) => `${root.srcDir}/assets/fonts`),
      publicDirs: roots.map((root) => root.publicDir),
      baseURL: app.baseURL,
      publicUrlsKept,
    }),
  }
  setupProviders(options, hamur, providers)
  const resolver = createResolver({
    options,
    builtIn: providers,
    report,
    ...(options.cache
      ? { cache: { store: createMetaCache(join(fontsDir, "meta")), providers: new Set(Object.keys(remoteProviders)) } }
      : {}),
  })

  const fallbacks = options.fallbacks
  const systemsFor = (generic: string | undefined): string[] =>
    fallbacks ? (fallbacks[generic ?? "sans-serif"] ?? []) : []
  const publicPrefix = `${app.baseURL.replace(/\/+$/, "")}/`
  const read = async (url: string): Promise<Uint8Array | undefined> => {
    const candidates =
      isAbsolute(url) && existsSync(url)
        ? [url]
        : url.startsWith(publicPrefix)
          ? roots.map((root) => join(root.publicDir, decodeURI(url.slice(publicPrefix.length))))
          : []
    const file = candidates.find((path) => existsSync(path))
    return file ? new Uint8Array(await readFile(file)) : undefined
  }
  const subsetter = createSubsetter(join(fontsDir, "subset"), read, report)
  const notified = new Set<string>()
  const withoutLocal = (faces: FontFaceData[]): FontFaceData[] =>
    faces
      .map((face) => ({ ...face, src: face.src.filter((entry) => "url" in entry) }))
      .filter((face) => face.src.length > 0)
  const metrics = new Map<string, Promise<FontMetrics | undefined>>()
  const metricsOf = (family: string, faces: FontFaceData[]): Promise<FontMetrics | undefined> => {
    const key = familyKey(family)
    let found = metrics.get(key)
    if (!found) metrics.set(key, (found = familyMetrics(family, faces, { read, report })))
    return found
  }

  addTransform({
    name: "fonts:css",
    filter: { id: /\.(?:css|s[ac]ss|less|styl)$/ },
    target: "client",
    version: () => resolver.version(),
    async transform(code, { loader }) {
      if (loader !== "css" || !/font/i.test(code)) return null
      const scan = scanCss(code, { customProperties: options.processCSSVariables })
      const declared = new Set(scan.declared)
      const wanted = new Map<string, string>()
      for (const use of scan.uses) {
        for (const { name } of use.names) {
          const key = familyKey(name)
          if (declared.has(key) || wanted.has(key) || (isSystemFamily(name) && !resolver.listed(name))) continue
          wanted.set(key, name)
        }
      }
      const rules: string[] = []
      const fallbackOf = new Map<string, string>()
      for (const [key, name] of wanted) {
        const resolved = await resolver.resolve(name)
        if (!resolved) continue
        const descriptors = {
          display: resolved.entry?.display ?? options.defaults.display,
          ...(resolved.entry?.unicodeRange !== undefined ? { unicodeRange: resolved.entry.unicodeRange } : {}),
          ...(resolved.entry?.stretch !== undefined ? { stretch: resolved.entry.stretch } : {}),
          ...(resolved.entry?.featureSettings !== undefined ? { featureSettings: resolved.entry.featureSettings } : {}),
          ...(resolved.entry?.variationSettings !== undefined
            ? { variationSettings: resolved.entry.variationSettings }
            : {}),
        }
        const glyphs = resolved.entry?.glyphs
        const whole = await files.localize(
          resolved.name,
          options.localSources ? resolved.faces : withoutLocal(resolved.faces),
          glyphs,
        )
        const faces =
          glyphs && resolved.provider !== "google" && resolved.provider !== "googleicons"
            ? await subsetter.subset(resolved.name, whole, glyphs)
            : whole
        if (!notified.has(key)) {
          notified.add(key)
          const paths = faces.flatMap((face) =>
            face.src.flatMap((entry) =>
              "url" in entry && !/^https?:\/\//i.test(entry.url) && existsSync(entry.url) ? [entry.url] : [],
            ),
          )
          registry.record(resolved.name, faces)
          await hamur.hooks.callHook("fonts:resolved", { family: resolved.name, faces, files: [...new Set(paths)] })
        }
        if (resolved.entry?.preload ?? options.defaults.preload)
          preload.add(faces, (resolved.entry ?? options.defaults).subsets)
        for (const face of faces) rules.push(fontFaceRule(resolved.name, face, descriptors))
        const systems = [
          ...new Set(
            scan.uses
              .filter((use) => use.names.some((family) => familyKey(family.name) === key))
              .flatMap((use) => systemsFor(use.generic)),
          ),
        ]
        if (systems.length === 0) continue
        const font = await metricsOf(resolved.name, whole)
        if (!font) continue
        for (const system of systems)
          rules.push(fallbackFaceRule(resolved.name, system, fallbackOverrides(font, SYSTEM_METRICS[system]!)))
        fallbackOf.set(key, resolved.name)
      }
      if (rules.length === 0) return null
      const edits = scan.uses.flatMap((use) =>
        use.names.flatMap((family) => {
          const resolvedName = fallbackOf.get(familyKey(family.name))
          const systems = systemsFor(use.generic)
          return resolvedName && systems.length
            ? [
                {
                  at: family.end,
                  text: systems.map((system) => `, ${quote(fallbackFamily(resolvedName, system))}`).join(""),
                },
              ]
            : []
        }),
      )
      return insertRules(insertEdits(code, edits), scan.insertAt, rules)
    },
  })
}
