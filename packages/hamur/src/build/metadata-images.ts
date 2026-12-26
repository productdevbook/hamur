import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs"
import { extname, isAbsolute, join, relative, sep } from "node:path"
import { shownPath } from "../config/errors.ts"
import { buildLogger } from "../log/index.ts"
import { assetName, sha256Hex, publicPath } from "./asset-name.ts"
import { clientOutDir } from "./client.ts"
import type { HamurContext } from "./context.ts"
import { imageSize } from "./image-size.ts"
import { pagesDirs } from "./layers.ts"
import { ignoreOf, type Ignore } from "../scan/ignore.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"

const IMAGE_FILE = /^(opengraph|twitter)-image\.(png|jpe?g|gif)$/
const TYPES: Record<string, string> = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif" }
const LIMITS = { opengraph: 8 * 1024 * 1024, twitter: 5 * 1024 * 1024 }
const APP_FOLDER = "."

export type MetadataImageKind = keyof typeof LIMITS

export interface MetadataImage {
  kind: MetadataImageKind
  /** The folder below `app/pages/` the file sits in (`""` for the pages folder itself), or `"."` for `app/`. */
  folder: string
  pagesDir?: string
  file: string
  bytes: Uint8Array<ArrayBuffer>
  url: string
  type: string
  width: number
  height: number
  alt?: string
}

export interface MetadataMeta {
  property?: string
  name?: string
  content: string
}

/** Whether `name` is a file name the Open Graph and Twitter image rules take; no page file has it. */
export function isMetadataImageName(name: string): boolean {
  return IMAGE_FILE.test(name) || /^(opengraph|twitter)-image\.alt\.txt$/.test(name)
}

function hiddenPath(path: string, ignore: Ignore, pagesDir: string): boolean {
  return (
    path.split(sep).some((part) => part.startsWith(ignore.prefix) || part.startsWith(".")) ||
    ignore.ignored(join(pagesDir, path))
  )
}

/** The Open Graph and Twitter image files of `app/` and of every folder of `app/pages/`, each with its URL, its header size and its alt text. */
export function scanMetadataImages(hamur: HamurContext): MetadataImage[] {
  const { srcDir, rootDir } = hamur.options
  const ignore = ignoreOf(hamur.options)
  const found: Array<{ folder: string; pagesDir?: string; directory: string; name: string }> = []
  try {
    for (const name of readdirSync(srcDir))
      if (IMAGE_FILE.test(name)) found.push({ folder: APP_FOLDER, directory: srcDir, name })
  } catch {
    return []
  }
  for (const pagesDir of pagesDirs(hamur.options, srcDir)) {
    let entries: string[] = []
    try {
      entries = readdirSync(pagesDir, { recursive: true, encoding: "utf8" })
    } catch {}
    for (const entry of entries) {
      const slash = entry.lastIndexOf(sep)
      const name = entry.slice(slash + 1)
      if (!IMAGE_FILE.test(name) || hiddenPath(entry, ignore, pagesDir) || !statSync(join(pagesDir, entry)).isFile())
        continue
      found.push({
        pagesDir,
        folder: slash === -1 ? "" : entry.slice(0, slash).split(sep).join("/"),
        directory: join(pagesDir, entry.slice(0, Math.max(slash, 0))),
        name,
      })
    }
  }
  found.sort((a, b) => a.folder.localeCompare(b.folder) || a.name.localeCompare(b.name))
  return found.map(({ folder, pagesDir, directory, name }) => {
    const file = join(directory, name)
    const shown = shownPath(rootDir, file)
    const [, kind, extension] = IMAGE_FILE.exec(name) as unknown as [string, MetadataImageKind, string]
    const bytes = readFileSync(file)
    const { width, height } = imageSize(bytes, extension, shown)
    let alt: string | undefined
    try {
      alt = readFileSync(join(directory, `${kind}-image.alt.txt`), "utf8").trim() || undefined
    } catch {}
    const image: MetadataImage = {
      kind,
      folder,
      ...(pagesDir ? { pagesDir } : {}),
      file,
      bytes,
      url: `${publicPath(hamur)}${assetName(file, sha256Hex(bytes))}`,
      type: TYPES[extension.toLowerCase()]!,
      width,
      height,
    }
    if (alt !== undefined) image.alt = alt
    return image
  })
}

const warned = new Set<string>()

function warnOnce(line: string): void {
  if (warned.has(line)) return
  warned.add(line)
  buildLogger("hamur").warn(line)
}

/** The warnings of the image files: one for a missing `site.url`, one for each file over the limit the network states. */
export function metadataImageWarnings(hamur: HamurContext, images: MetadataImage[]): string[] {
  if (!images.length) return []
  const lines: string[] = []
  if (hamur.options.site.url === undefined && !process.env.HAMUR_SITE_URL)
    lines.push(diagnostic("HAMUR_W1221", diagnostic("HAMUR_W1221", {})))
  for (const image of images) {
    if (image.bytes.length <= LIMITS[image.kind]) continue
    lines.push(
      diagnostic(
        "HAMUR_W1222",
        diagnostic("HAMUR_W1222", {
          file: shownPath(hamur.options.rootDir, image.file),
          size: (image.bytes.length / 1024 / 1024).toFixed(1),
          limit: LIMITS[image.kind] / 1024 / 1024,
          kind: image.kind === "opengraph" ? "Open Graph" : "Twitter",
        }),
      ),
    )
  }
  return lines
}

/** Scans the image files, fails on a header that is not the file's type, and logs the warnings once. */
export function checkMetadataImages(hamur: HamurContext): void {
  for (const line of metadataImageWarnings(hamur, scanMetadataImages(hamur))) warnOnce(line)
}

/** The folders whose image applies to the page with this key (relative to `app/pages/`, no extension), nearest first, `app/` last. */
function foldersOf(key: string | undefined): string[] {
  if (key === undefined) return [APP_FOLDER]
  const segments = key.split("/")
  if (segments.at(-1) === "index") segments.pop()
  const folders: string[] = []
  for (let length = segments.length; length > 0; length--) folders.push(segments.slice(0, length).join("/"))
  folders.push("", APP_FOLDER)
  return folders
}

/** The meta tags the page with this key gets, or none. */
export function metadataImageMeta(images: MetadataImage[], key: string | undefined): MetadataMeta[] {
  const folders = foldersOf(key)
  const nearest = (kind: MetadataImageKind) => {
    for (const folder of folders) {
      const image = images.find((candidate) => candidate.kind === kind && candidate.folder === folder)
      if (image) return image
    }
    return undefined
  }
  const meta: MetadataMeta[] = []
  const og = nearest("opengraph")
  if (og) {
    meta.push(
      { property: "og:image", content: og.url },
      { property: "og:image:type", content: og.type },
      { property: "og:image:width", content: String(og.width) },
      { property: "og:image:height", content: String(og.height) },
    )
    if (og.alt !== undefined) meta.push({ property: "og:image:alt", content: og.alt })
  }
  const twitter = nearest("twitter")
  if (twitter) {
    meta.push({ name: "twitter:image", content: twitter.url })
    if (twitter.alt !== undefined) meta.push({ name: "twitter:image:alt", content: twitter.alt })
  }
  return meta
}

function pageLocation(hamur: HamurContext, file: string) {
  for (const pagesDir of pagesDirs(hamur.options, hamur.options.srcDir)) {
    const path = relative(pagesDir, file)
    if (path === "" || path.startsWith("..") || isAbsolute(path)) continue
    return {
      pagesDir,
      key: path
        .slice(0, path.length - extname(path).length)
        .split(sep)
        .join("/"),
    }
  }
  return undefined
}

export function pageKeyOf(hamur: HamurContext, file: string): string | undefined {
  return pageLocation(hamur, file)?.key
}

export function pageImageMeta(hamur: HamurContext, images: MetadataImage[], file: string): MetadataMeta[] {
  if (!images.length) return []
  const page = pageLocation(hamur, file)
  return metadataImageMeta(
    images.filter(({ pagesDir }) => pagesDir === undefined || pagesDir === page?.pagesDir),
    page?.key,
  )
}

/** Writes each image into the client assets of the build output, once per URL. */
export function emitMetadataImages(hamur: HamurContext): void {
  const directory = clientOutDir(hamur)
  const written = new Set<string>()
  for (const image of scanMetadataImages(hamur)) {
    if (written.has(image.url)) continue
    written.add(image.url)
    mkdirSync(directory, { recursive: true })
    writeFileSync(join(directory, image.url.slice(image.url.lastIndexOf("/") + 1)), image.bytes)
  }
}
