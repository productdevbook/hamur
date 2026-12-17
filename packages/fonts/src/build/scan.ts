import { existsSync, statSync } from "node:fs"
import { readFile } from "node:fs/promises"
import { isAbsolute, join } from "node:path"
import { addTransform, useLogger, type HamurContext } from "hamur/kit"
import { fallbackFaceRule, fontFaceRule, insertEdits, insertRules, quote } from "../inject.ts"
import type { ResolvedFontsOptions } from "../options.ts"
import { createLocalProvider } from "../providers/local.ts"
import { createNpmProvider, remoteProviders } from "../providers/index.ts"
import { createResolver } from "../resolve.ts"
import { familyKey, isSystemFamily, scanCss, type DeclaredFace, type FamilyUse } from "../scan.ts"
import { createMetaCache, fontsDirOf } from "./cache.ts"
import type { FontRegistry } from "./data.ts"
import type { PreloadNames } from "./preload.ts"
import {
  fallbackFamily,
  fallbackOverrides,
  familyMetrics,
  readFontMetrics,
  SYSTEM_METRICS,
  type FontMetrics,
} from "./fallbacks.ts"
import { declaredSource, type DeclaredScope } from "./declared.ts"
import { createFontFiles } from "./files.ts"
import { createSubsetter } from "./subset.ts"
import { publicUrlsKept } from "./public-url.ts"
import { setupProviders } from "./providers.ts"
import type { FontFaceData, FontProvider } from "../types.ts"
import { noCmap, type FontProblem } from "./problems.ts"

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
  const report = (problem: FontProblem) => {
    if (options.throwOnError) throw problem.error
    log.warn(problem.warning)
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

  const declaredScope: DeclaredScope = {
    rootDir: hamur.options.rootDir,
    publicDirs: roots.map((root) => root.publicDir),
    publicAssets: hamur.options.publicAssets,
  }
  const declaredFonts = new Map<string, { mtimeMs: number; metrics: Promise<FontMetrics | undefined> }>()
  const declaredFiles = new Map<string, string[]>()
  const mtimeOf = (file: string): number => {
    try {
      return statSync(file).mtimeMs
    } catch {
      return 0
    }
  }
  const declaredMetrics = (file: string, family: string): Promise<FontMetrics | undefined> => {
    const mtimeMs = mtimeOf(file)
    const kept = declaredFonts.get(file)
    if (kept?.mtimeMs === mtimeMs) return kept.metrics
    const metrics = (async () => {
      try {
        return readFontMetrics(new Uint8Array(await readFile(file)))
      } catch {
        report(noCmap(family))
        return undefined
      }
    })()
    declaredFonts.set(file, { mtimeMs, metrics })
    return metrics
  }

  addTransform({
    name: "fonts:css",
    filter: { id: /\.(?:css|s[ac]ss|less|styl)$/ },
    target: "client",
    version: (id) => {
      const files = declaredFiles.get(id)
      return files ? `${resolver.version()}:${files.map(mtimeOf).join(",")}` : resolver.version()
    },
    async transform(code, { loader, id }) {
      if (loader !== "css" || !/font/i.test(code)) return null
      const scan = scanCss(code, { customProperties: options.processCSSVariables })
      const declaredBy = new Map<string, DeclaredFace[]>()
      for (const face of scan.declared) {
        const key = familyKey(face.family)
        declaredBy.set(key, [...(declaredBy.get(key) ?? []), face])
      }
      const handwritten = new Set(
        [...declaredBy]
          .filter(([, faces]) => faces.some((face) => face.urls.length === 0 && face.adjusted))
          .map(([key]) => key),
      )
      const leftAlone = (use: FamilyUse): boolean => use.names.some((family) => handwritten.has(familyKey(family.name)))
      const wanted = new Map<string, string>()
      for (const use of scan.uses) {
        for (const { name } of use.names) {
          const key = familyKey(name)
          if (declaredBy.has(key) || wanted.has(key) || (isSystemFamily(name) && !resolver.listed(name))) continue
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
      const measured: string[] = []
      for (const [key, faces] of declaredBy) {
        const systems = [
          ...new Set(
            scan.uses
              .filter((use) => !leftAlone(use) && use.names.some((family) => familyKey(family.name) === key))
              .flatMap((use) => systemsFor(use.generic)),
          ),
        ]
        if (systems.length === 0) continue
        const source = declaredSource(faces, id, declaredScope)
        if (!source) continue
        measured.push(source.file)
        if (source.face.adjusted) continue
        const name = faces[0]!.family
        const font = await declaredMetrics(source.file, name)
        if (!font) continue
        for (const system of systems)
          rules.push(fallbackFaceRule(name, system, fallbackOverrides(font, SYSTEM_METRICS[system]!)))
        fallbackOf.set(key, name)
      }
      if (measured.length > 0) declaredFiles.set(id, measured)
      else declaredFiles.delete(id)
      if (rules.length === 0) return null
      const edits = scan.uses.flatMap((use) => {
        const alone = leftAlone(use)
        return use.names.flatMap((family) => {
          const key = familyKey(family.name)
          const resolvedName = fallbackOf.get(key)
          const systems = systemsFor(use.generic)
          return resolvedName && systems.length && !(alone && declaredBy.has(key))
            ? [
                {
                  at: family.end,
                  text: systems.map((system) => `, ${quote(fallbackFamily(resolvedName, system))}`).join(""),
                },
              ]
            : []
        })
      })
      return insertRules(insertEdits(code, edits), scan.insertAt, rules)
    },
  })
}
