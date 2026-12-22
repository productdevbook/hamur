import { extname, join } from "node:path"
import { encodeWebp } from "../../build/encode-webp.ts"
import { readImageMeta, type ImageMeta } from "../../build/image-size.ts"
import type { BuildReport } from "../../build/route-report.ts"
import type { AuditRule } from "../../shared/audit-rules.ts"
import { diagnostic } from "../../shared/diagnostics/index.ts"
import { compilePattern, matchRule, pathSegments } from "../../shared/route-rules.ts"
import type { AddFinding } from "./index.ts"
import { maxAgeOf, readLifetimes } from "./network.ts"
import type { AssetKind, Page, PageImage } from "./scan.ts"

/** Below this a WebP copy costs more than it saves. */
const WEBP_SAVING = 1024
/** An image of at most this many pixels on both sides is an icon, a logo or an avatar. */
const ICON_SIDE = 100
const REVALIDATED_SIZE = 10_240
/** Ten segments of 1,460 bytes, the initial congestion window of RFC 6928 §2: a page and its style in the first round trip. */
const INLINE_SIZE = 14_600
const DAY = 86_400

/** The origin of a page whose own is not known; a URL of the page resolves against it. */
const PAGE_ORIGIN = "https://hamur.invalid"
/** Where the `hamur` provider of `@hamur/image` writes its copies, below `app.baseURL`. */
const VARIANTS = "_hamur/image/"
const RASTER = new Set(["png", "jpeg", "gif", "webp", "avif"])
/** What the `hamur` provider of `@hamur/image` makes a WebP copy of; it refuses a GIF. */
const FORMATS: Record<string, string> = { png: "PNG", jpeg: "JPEG" }

type Report = Pick<BuildReport, "routes" | "audit">

/** What a URL of a page names: a file below `.output/public`, a URL of another origin, or neither. */
interface Named {
  /** Relative to `.output/public`. */
  file?: string
  remote?: string
}

export interface PerfInput {
  pages: Page[]
  publicDir: string
  /** The files below `publicDir`, with `/` separators. */
  files: ReadonlySet<string>
  report: Report
  rules: ReadonlySet<AuditRule>
  network: boolean
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  return bytes < 1024 * 1024 ? `${(bytes / 1024).toFixed(1)} KiB` : `${(bytes / 1024 / 1024).toFixed(1)} MiB`
}

export function formatSeconds(seconds: number): string {
  if (seconds < 60) return `${seconds}s`
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m`
  return seconds < DAY ? `${Math.floor(seconds / 3600)}h` : `${Math.floor(seconds / DAY)}d`
}

/** Up to three paths, then how many more. */
function pagesText(paths: ReadonlySet<string>): string {
  const all = [...paths]
  const more = all.length - 3
  return `${all.slice(0, 3).join(", ")}${more > 0 ? ` and ${more} more` : ""}`
}

/** The pixels of a `width` or `height` as a browser reads the attribute: its leading number, so `100px` is 100; a percentage is none. */
function sideOf(value: string | undefined): number | undefined {
  const [, number, percent] = /^[\t\n\f\r ]*(\d+(?:\.\d*)?)(%?)/.exec(value ?? "") ?? []
  const side = percent === "" ? Number(number) : 0
  return side > 0 ? side : undefined
}

/** Whether the `style` attribute alone keeps room for the image. */
function styleSizes(style: string): boolean {
  const values = new Map(
    style.split(";").map((part): [string, string] => {
      const colon = part.indexOf(":")
      return [
        part.slice(0, Math.max(colon, 0)).trim().toLowerCase(),
        part
          .slice(colon + 1)
          .trim()
          .toLowerCase(),
      ]
    }),
  )
  const set = (name: string) => !["", "auto"].includes(values.get(name) ?? "")
  return set("aspect-ratio") || (set("width") && set("height"))
}

/** The pages that name each key, in path order. */
class Uses<K> {
  readonly pages = new Map<K, Set<string>>()
  add(key: K, path: string): void {
    const paths = this.pages.get(key)
    if (paths) paths.add(path)
    else this.pages.set(key, new Set([path]))
  }
}

/** The findings of the `perf` rules, and how many third-party URLs were read or, without `network`, left unread. */
export async function perfFindings(input: PerfInput, add: AddFinding): Promise<{ urls: number; unread: number }> {
  const { pages, publicDir, files, report, rules, network } = input
  const { audit: facts } = report
  const density = Math.max(1, ...facts.densities)
  const caseSensitive = facts.caseSensitive !== false
  const cache = facts.cache.map(({ pattern, value }) => ({ matcher: compilePattern(pattern, caseSensitive), value }))

  const isVariant = (file: string) => file.startsWith(VARIANTS)
  const isBuilt = (file: string) => file.startsWith(facts.buildAssetsDir)
  const fileBelow = (address: string, prefix: string): string | undefined => {
    if (!address.startsWith(prefix)) return undefined
    try {
      const file = decodeURIComponent(address.slice(prefix.length))
      return files.has(file) ? file : undefined
    } catch {
      return undefined
    }
  }
  const locate = (url: string, path: string): Named => {
    const at = URL.parse(url, `${PAGE_ORIGIN}${facts.baseURL}${path.slice(1)}`)
    if (at?.protocol !== "http:" && at?.protocol !== "https:") return {}
    if (at.origin !== PAGE_ORIGIN && !facts.origins.includes(at.origin)) {
      at.hash = ""
      at.username = ""
      at.password = ""
      return { remote: at.href }
    }
    const address = `${at.origin}${at.pathname}`
    const fromCdn = facts.cdnURL === undefined ? undefined : fileBelow(address, facts.cdnURL)
    if (fromCdn !== undefined && isBuilt(fromCdn)) return { file: fromCdn }
    const file = fileBelow(address, `${at.origin}${facts.baseURL}`)
    return file === undefined ? {} : { file }
  }
  const open = (file: string) => Bun.file(join(publicDir, file))

  const metas = new Map<string, Promise<Omit<ImageMeta, "src"> | undefined>>()
  const metaOf = (file: string) => {
    let meta = metas.get(file)
    if (!meta) {
      meta = open(file)
        .bytes()
        .then((bytes) => readImageMeta(bytes, extname(file).slice(1)))
        .catch(() => undefined)
      metas.set(file, meta)
    }
    return meta
  }

  const isIcon = async (image: PageImage, file: string | undefined): Promise<boolean> => {
    let width = sideOf(image.width)
    let height = sideOf(image.height)
    if ((width === undefined || height === undefined) && file !== undefined) {
      const meta = await metaOf(file)
      width ??= meta?.width
      height ??= meta?.height
    }
    return width !== undefined && height !== undefined && width <= ICON_SIDE && height <= ICON_SIDE
  }

  const seconds = (file: string): number => {
    const { raw, decoded } = pathSegments(`/${file.split("/").map(encodeURIComponent).join("/")}`)
    const rule = cache.findLast(({ matcher }) => matchRule(matcher, decoded, raw) !== undefined)
    return typeof rule?.value === "string" ? (maxAgeOf(rule.value) ?? 0) : 0
  }

  const convertible = new Uses<string>()
  const named = new Uses<string>()
  const inlinable = new Uses<string>()
  const remoteStyles = new Uses<string>()
  const remote = new Uses<string>()
  const kinds = new Map<string, AssetKind>()

  for (const page of pages) {
    const { path } = page
    const reported = { missing: new Set<string>(), oversized: new Set<string>() }
    let first = true
    for (const image of page.images) {
      const { src } = image
      const file = src === "" ? undefined : locate(src, path).file
      const width = sideOf(image.width)
      const height = sideOf(image.height)
      if (
        rules.has("img-size-missing") &&
        (width === undefined || height === undefined) &&
        !styleSizes(image.style) &&
        !reported.missing.has(src)
      ) {
        reported.missing.add(src)
        const missing = width !== undefined ? "height" : height !== undefined ? "width" : "width and height"
        add("img-size-missing", "HAMUR_W0271", path, diagnostic("HAMUR_W0271", { path, src, missing }))
      }
      if (file !== undefined && !isVariant(file)) {
        if (!image.picture?.modern) convertible.add(file, path)
        const chosen = image.srcset || image.picture?.srcset === true
        if (rules.has("img-oversized") && width !== undefined && !chosen && !reported.oversized.has(src)) {
          const meta = await metaOf(file)
          if (meta && RASTER.has(meta.format) && meta.width > width * density) {
            reported.oversized.add(src)
            const values = { path, src, pixels: meta.width, declared: width, most: Math.ceil(width * density), density }
            add("img-oversized", "HAMUR_W0272", path, diagnostic("HAMUR_W0272", values))
          }
        }
      }
      if (rules.has("img-lazy-first") && first && !image.chrome && !(await isIcon(image, file))) {
        first = false
        if (image.lazy) add("img-lazy-first", "HAMUR_W0274", path, diagnostic("HAMUR_W0274", { path, src }))
      }
    }
    for (const url of page.named) {
      const { file } = locate(url, path)
      if (file !== undefined && !isBuilt(file) && !isVariant(file)) named.add(file, path)
    }
    if (rules.has("blocking-script"))
      for (const src of new Set(page.blockingScripts))
        add("blocking-script", "HAMUR_W0276", path, diagnostic("HAMUR_W0276", { path, src }))
    for (const url of page.blockingStyles) {
      const style = locate(url, path)
      if (style.remote !== undefined) remoteStyles.add(style.remote, path)
      else if (style.file !== undefined && isBuilt(style.file)) inlinable.add(style.file, path)
    }
    for (const { url, kind } of page.assets) {
      const asset = locate(url, path).remote
      if (asset === undefined) continue
      remote.add(asset, path)
      if (!kinds.has(asset)) kinds.set(asset, kind)
    }
  }

  if (rules.has("img-format")) {
    Bun.Image.backend = "bun"
    for (const [file, paths] of convertible.pages) {
      const meta = await metaOf(file)
      const format = meta && FORMATS[meta.format]
      if (format === undefined) continue
      const size = open(file).size
      const webp = await webpSize(open(file), facts.quality)
      if (webp === undefined || size - webp < WEBP_SAVING) continue
      const values = {
        file: `/${file}`,
        size: formatBytes(size),
        format,
        webp: formatBytes(webp),
        saving: formatBytes(size - webp),
        pages: pagesText(paths),
      }
      add("img-format", "HAMUR_W0273", firstOf(paths), diagnostic("HAMUR_W0273", values))
    }
  }
  if (rules.has("public-file-revalidated"))
    for (const [file, paths] of named.pages) {
      const { size } = open(file)
      if (size < REVALIDATED_SIZE || seconds(file) > 0) continue
      const values = { file: `/${file}`, size: formatBytes(size), pages: pagesText(paths) }
      add("public-file-revalidated", "HAMUR_W0275", firstOf(paths), diagnostic("HAMUR_W0275", values))
    }
  if (rules.has("stylesheet-third-party"))
    for (const [href, paths] of remoteStyles.pages) {
      const values = { href, host: new URL(href).host, pages: pagesText(paths) }
      add("stylesheet-third-party", "HAMUR_W0277", firstOf(paths), diagnostic("HAMUR_W0277", values))
    }
  if (rules.has("stylesheet-inlinable"))
    for (const [file, paths] of inlinable.pages) {
      const { size } = open(file)
      if (size <= facts.inlineStyles || size > INLINE_SIZE) continue
      const values = { href: `/${file}`, size: formatBytes(size), bytes: size, pages: pagesText(paths) }
      add("stylesheet-inlinable", "HAMUR_W0278", firstOf(paths), diagnostic("HAMUR_W0278", values))
    }
  const budget = facts.firstLoad
  if (rules.has("first-load-js") && budget !== undefined)
    for (const { path, firstLoad } of report.routes) {
      if (firstLoad.gzip <= budget) continue
      const values = {
        path,
        size: formatBytes(firstLoad.gzip),
        over: formatBytes(firstLoad.gzip - budget),
        budget: formatBytes(budget),
      }
      add("first-load-js", "HAMUR_W0279", path, diagnostic("HAMUR_W0279", values))
    }

  if (!rules.has("third-party-cache") && !rules.has("third-party-unreachable")) return { urls: 0, unread: 0 }
  if (!network) return { urls: 0, unread: remote.pages.size }
  const lifetimes = await readLifetimes([...remote.pages.keys()])
  for (const [url, paths] of remote.pages) {
    const lifetime = lifetimes.get(url)!
    const pages = pagesText(paths)
    if ("reason" in lifetime) {
      if (rules.has("third-party-unreachable"))
        add(
          "third-party-unreachable",
          "HAMUR_W0281",
          firstOf(paths),
          diagnostic("HAMUR_W0281", { url, reason: lifetime.reason, pages }),
        )
    } else if (rules.has("third-party-cache") && lifetime.seconds < DAY)
      add(
        "third-party-cache",
        "HAMUR_W0280",
        firstOf(paths),
        diagnostic("HAMUR_W0280", { url, kind: kinds.get(url)!, ttl: formatSeconds(lifetime.seconds), pages }),
      )
  }
  return { urls: remote.pages.size, unread: 0 }
}

const firstOf = (paths: ReadonlySet<string>): string => [...paths][0]!

async function webpSize(file: Bun.BunFile, quality: number | undefined): Promise<number | undefined> {
  try {
    return (await encodeWebp(new Bun.Image(await file.bytes()), quality)).length
  } catch {
    return undefined
  }
}
