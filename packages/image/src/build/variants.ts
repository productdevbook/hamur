import { mkdir, readFile, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { emitPublicAsset, useLogger, type PrerenderPage, type HamurContext } from "hamur/kit"
import { createImageEndpoint, readFromDirs, type ImageCache } from "../server/endpoint.ts"
import type { ImageBuildOptions, ImageFormat, ImageSources, ResolvedImageOptions } from "../types.ts"
import { providersUsed, transformsAtRunTime } from "./endpoint.ts"
import { assetsDirOf, normalizedBase, readSources } from "./runtime.ts"
import { DiagnosticError } from "hamur/kit"
import { accessRuleOf, hasPlatformFiles } from "hamur/server/internal"
import { isRefusal, parseImagePath } from "../server/parse.ts"
import { IMAGE_ROUTE } from "../runtime/source.ts"
import { HAMUR_E6003 } from "../diagnostics/HAMUR_E6003.ts"
import { HAMUR_E6004 } from "../diagnostics/HAMUR_E6004.ts"
import { HAMUR_E6008 } from "../diagnostics/HAMUR_E6008.ts"
import { HAMUR_E6044 } from "../diagnostics/HAMUR_E6044.ts"

const ATTRIBUTE = /\s(src|srcset|imagesrcset|href|style)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/gi
const STYLE_URL = /url\(\s*(?:"([^"]*)"|'([^']*)'|([^)\s]*))\s*\)/gi
const ENTITY = /&(?:#(\d+)|#x([0-9a-f]+)|(amp|quot|apos|lt|gt));/gi
const NAMED: Record<string, string> = { amp: "&", quot: '"', apos: "'", lt: "<", gt: ">" }
const TRANSFORMABLE = /\.(?:jpe?g|png|webp)$/i
const EXTENSIONS: Partial<Record<ImageFormat, string>> = { jpeg: "jpg", png: "png", webp: "webp" }
const CONCURRENCY = 8

const decode = (value: string): string =>
  value.replace(ENTITY, (_, decimal?: string, hex?: string, named?: string) =>
    named ? NAMED[named.toLowerCase()]! : String.fromCodePoint(Number.parseInt(decimal ?? hex!, decimal ? 10 : 16)),
  )

/** The `<baseURL><route>` URLs of `src`, `srcset`, `imagesrcset`, `href` and `url(…)` in `style`, entities decoded, as path and query. */
export function collectImageUrls(html: string, baseURL: string, route = IMAGE_ROUTE): string[] {
  const prefix = `${baseURL}${route}`
  const found = new Set<string>()
  const add = (candidate: string) => {
    if (!candidate.startsWith(prefix)) return
    const url = new URL(candidate, "http://localhost")
    found.add(`${url.pathname}${url.search}`)
  }
  for (const match of html.matchAll(ATTRIBUTE)) {
    const name = match[1]!.toLowerCase()
    const value = decode(match[2] ?? match[3] ?? match[4] ?? "").trim()
    if (name === "srcset" || name === "imagesrcset") {
      for (const token of value.split(/\s+/)) add(token.replace(/,$/, ""))
    } else if (name === "style") {
      for (const url of value.matchAll(STYLE_URL)) add((url[1] ?? url[2] ?? url[3] ?? "").trim())
    } else {
      add(value)
    }
  }
  return [...found]
}

/** The URLs `getSizes` gives for `path`: every width of `widths` up to the source's, and the source's own, in each format `hamur` makes, with the `hamur` provider's own modifiers. */
export function sourceUrls(
  path: string,
  entry: ImageSources[string],
  options: Pick<ResolvedImageOptions, "widths" | "format" | "quality"> &
    Partial<Pick<ResolvedImageOptions, "providers" | "endpoint">>,
  baseURL: string,
): string[] {
  const widths = [...new Set([...options.widths.filter((width) => width <= entry[0]), entry[0]])].sort((a, b) => a - b)
  const extensions = [
    ...new Set(options.format.map((format) => EXTENSIONS[format]).filter((extension) => extension !== undefined)),
  ]
  const own = options.providers?.hamur?.modifiers ?? {}
  const route = options.endpoint === undefined ? IMAGE_ROUTE : options.endpoint.path.slice(1)
  const quality = own.quality ?? options.quality
  const fixed = [
    ...(own.flip === true ? ["flip"] : []),
    ...(own.flop === true ? ["flop"] : []),
    ...(quality === undefined ? [] : [`q_${quality}`]),
    ...(own.rotate === undefined ? [] : [`rot_${own.rotate}`]),
  ]
  const modifiers = (width: number) => [...fixed, `v_${entry[3]}`, `w_${width}`].join(",")
  return widths.flatMap((width) =>
    extensions.map(
      (extension) =>
        `${baseURL}${route}${modifiers(width)}/${path.split("/").map(encodeURIComponent).join("/")}.${extension}`,
    ),
  )
}

/** `node_modules/.cache/hamur/image/<cache key>`, shared by every build of the app. */
function fileCache(dir: string, onWrite: () => void): ImageCache {
  const file = (key: string) => join(dir, key.replace(/[^a-z0-9-]/gi, "-"))
  return {
    async getItemRaw(key) {
      try {
        return new Uint8Array(await readFile(file(key)))
      } catch {
        return undefined
      }
    },
    async setItemRaw(key, value) {
      await mkdir(dir, { recursive: true })
      await writeFile(file(key), value)
      if (key.startsWith("image:")) onWrite()
    },
  }
}

function isGlob(path: string): boolean {
  return /[*?[\]{}]/.test(path)
}

/** Build variants, on every preset whose `hamur` provider has no run-time transform. */
export function setupVariants(options: ImageBuildOptions, hamur: HamurContext): void {
  if (transformsAtRunTime(hamur) || !providersUsed(options).has("hamur")) return
  const baseURL = normalizedBase(hamur.options.app.baseURL)
  const route = options.endpoint.path.slice(1)
  const prefix = `${baseURL}${route}`
  const where = new Map<string, string>()

  hamur.hooks.hook("prerender:page", (page: PrerenderPage) => {
    if (!(page.headers.get("content-type") ?? "").includes("text/html") || typeof page.body !== "string") return
    for (const url of collectImageUrls(page.body, baseURL, route)) if (!where.has(url)) where.set(url, page.path)
  })

  hamur.hooks.hook("prerender:done", async () => {
    const log = useLogger("image")
    const sources = await readSources(options.dirs, (message) => log.warn(message))
    for (const entry of options.prerender) {
      if (entry.startsWith(prefix)) {
        if (!where.has(entry)) where.set(entry, "image.prerender")
        continue
      }
      const path = entry.slice(1)
      const matched = Object.entries(sources).filter(
        ([key, source]) => !source[4] && TRANSFORMABLE.test(key) && new Bun.Glob(path).match(key.slice(1)),
      )
      if (!matched.length && !isGlob(path)) throw new DiagnosticError(HAMUR_E6003, { entry: JSON.stringify(entry) })
      for (const [key, source] of matched)
        for (const url of sourceUrls(key.slice(1), source, options, baseURL))
          if (!where.has(url)) where.set(url, "image.prerender")
    }
    if (!where.size) return

    const ruleOf = accessRuleOf(hamur.routeRules, hamur.options.app.caseSensitive)
    const alone = hasPlatformFiles(hamur)
    for (const url of where.keys()) {
      const variant = new URL(url, "http://localhost").pathname
      const parsed = parseImagePath(variant.slice(prefix.length))
      if (isRefusal(parsed) || parsed.path === undefined) continue
      const source = `/${parsed.path.split("/").map(encodeURIComponent).join("/")}`
      const found = ruleOf(source, alone ? undefined : `/${variant.slice(baseURL.length)}`)
      if (found)
        throw new DiagnosticError(HAMUR_E6008, {
          pattern: JSON.stringify(found.pattern),
          key: found.key,
          source,
          where: where.get(url)!,
        })
    }

    Bun.Image.backend = "bun"
    let created = 0
    const cache = fileCache(join(hamur.options.rootDir, "node_modules/.cache/hamur/image"), () => created++)
    const publicDir = join(hamur.options.outputDir, "public")
    const answer = createImageEndpoint({
      options: {
        baseURL,
        path: route,
        assetsDir: assetsDirOf(hamur.options.app.buildAssetsDir),
        widths: options.widths,
        domains: options.domains,
        alias: options.alias,
      },
      sources,
      endpoint: {
        dev: false,
        dirs: [],
        assets: false,
        maxPixels: options.maxPixels,
        maxBytes: options.maxBytes,
        ...(options.sources.blob === undefined ? {} : { blobPrefix: options.sources.blob.prefix }),
      },
      readSource: readFromDirs(options.dirs),
      readAsset: async (path) => {
        const file = Bun.file(join(publicDir, path))
        return (await file.exists()) ? file.bytes() : undefined
      },
      cache: () => cache,
      warn: (message) => log.warn(message),
    })

    const urls = [...where.keys()].sort()
    const bytes = new Array<Uint8Array>(urls.length)
    const failures = new Array<DiagnosticError | undefined>(urls.length)
    let next = 0
    const work = async () => {
      for (let i = next++; i < urls.length; i = next++) {
        const url = urls[i]!
        const found = where.get(url)!
        if (new URL(url, "http://localhost").search !== "" && /\/_https?\//.test(url)) {
          failures[i] = new DiagnosticError(HAMUR_E6044, { url, where: found })
          continue
        }
        const response = await answer(new Request(`http://localhost${url}`))
        if (response.status === 200) bytes[i] = new Uint8Array(await response.arrayBuffer())
        else
          failures[i] = new DiagnosticError(HAMUR_E6004, {
            url,
            where: found,
            cause: (await response.text()).replace(/^image: /, ""),
          })
      }
    }
    await Promise.all(Array.from({ length: Math.min(CONCURRENCY, urls.length) }, work))
    const failed = failures.find((error) => error !== undefined)
    if (failed !== undefined) throw failed
    urls.forEach((url, i) =>
      emitPublicAsset(`/${new URL(url, "http://localhost").pathname.slice(baseURL.length)}`, bytes[i]!),
    )
    log.info(`[image] ${urls.length} variants (${created} new, ${urls.length - created} from cache)`)
  })
}
