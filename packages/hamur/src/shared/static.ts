import type { RequestInput } from "./request-input.ts"
import { stripBase } from "./url.ts"

export interface StaticFile {
  /** Opens the content, or the inclusive byte range of it; called only when a body is sent. */
  open(range?: { start: number; end: number }): BodyInit | Promise<BodyInit>
  size: number
  mtimeMs: number
  /** Strong content ETag from the public asset table; the weak size and mtime tag when unset. */
  etag?: string
  /** Codings of the precompressed variants the table lists; set (possibly empty) only for a file the table lists. */
  encodings?: string[]
}

export interface StaticOptions {
  /** Reads a file below the public directory by a safe relative path; undefined when it is not a regular file. */
  read(path: string): Promise<StaticFile | undefined>
  baseURL?: string
  /** Build assets directory relative to the public directory, e.g. `_hamur/`; files below it are immutable. */
  assetsPath?: string
  /** Every file `read` may find, where the build listed them; a precompressed variant is named by the `encodings` of its file. `page`: the HTML of a prerendered page. */
  table?: Record<string, { encodings?: string[]; page?: true }>
  /** The files are behind an access rule: their answers say `private`, so a shared cache keeps no copy. */
  guarded?: boolean
}

const MIME: Record<string, string> = {
  html: "text/html; charset=utf-8",
  htm: "text/html; charset=utf-8",
  css: "text/css; charset=utf-8",
  js: "text/javascript; charset=utf-8",
  mjs: "text/javascript; charset=utf-8",
  json: "application/json; charset=utf-8",
  map: "application/json; charset=utf-8",
  txt: "text/plain; charset=utf-8",
  md: "text/markdown; charset=utf-8",
  csv: "text/csv; charset=utf-8",
  yaml: "text/yaml; charset=utf-8",
  yml: "text/yaml; charset=utf-8",
  xml: "application/xml; charset=utf-8",
  svg: "image/svg+xml",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  avif: "image/avif",
  ico: "image/x-icon",
  bmp: "image/bmp",
  woff: "font/woff",
  woff2: "font/woff2",
  ttf: "font/ttf",
  otf: "font/otf",
  eot: "application/vnd.ms-fontobject",
  mp3: "audio/mpeg",
  ogg: "audio/ogg",
  wav: "audio/wav",
  flac: "audio/flac",
  aac: "audio/aac",
  mp4: "video/mp4",
  webm: "video/webm",
  wasm: "application/wasm",
  pdf: "application/pdf",
  vtt: "text/vtt; charset=utf-8",
  mov: "video/quicktime",
  m4a: "audio/mp4",
  opus: "audio/ogg",
  jxl: "image/jxl",
  apng: "image/apng",
  cur: "image/x-icon",
  jfif: "image/jpeg",
  pjpeg: "image/jpeg",
  pjp: "image/jpeg",
  webmanifest: "application/manifest+json; charset=utf-8",
}

export function contentType(path: string): string {
  const dot = path.lastIndexOf(".")
  return (dot !== -1 && MIME[path.slice(dot + 1).toLowerCase()]) || "application/octet-stream"
}

/** A path below the public directory is published and served when no segment starts with `.`, or when it is below a top-level `.well-known/`. */
export function isPublicPath(path: string): boolean {
  const segments = path.split("/")
  return segments[0] === ".well-known" ? segments.length > 1 : segments.every((segment) => !segment.startsWith("."))
}

/**
 * The path below a base for a relative path, or undefined when it could leave it or does not name a file: `..` (also
 * encoded), `/` or `\` inside a segment, NUL, a drive letter, empty segments (so an absolute path too) and malformed escapes.
 */
export function safeRelativePath(path: string): string | undefined {
  const segments: string[] = []
  for (const raw of path.split("/")) {
    let segment: string
    try {
      segment = decodeURIComponent(raw)
    } catch {
      return undefined
    }
    if (segment === "" || segment === "." || segment === "..") return undefined
    if (/[\\/\0]/.test(segment) || /^[a-zA-Z]:/.test(segment)) return undefined
    segments.push(segment)
  }
  return segments.join("/")
}

/** The file path relative to the public directory for a URL pathname: `safeRelativePath` of it, and no dotfile outside `.well-known/`. */
export function resolveStaticPath(pathname: string): string | undefined {
  if (!pathname.startsWith("/")) return undefined
  const path = safeRelativePath(pathname.slice(1))
  return path !== undefined && isPublicPath(path) ? path : undefined
}

const VARIANT_SUFFIX = /\.(?:br|zst|gz)$/
/** `<page>/_payload.json` and the file of one of its queries, `<page>/_search/<name>/_payload.json`. */
const PAYLOAD_FILE = /^(.*?)(?:\/_search\/[^/]+)?\/_payload\.json$/

/**
 * The route a public file stands for when it is not the route itself: `/a/index.html`, `/a.html` and their
 * precompressed variants (`.br`, `.zst`, `.gz`) stand for `/a`, so do its `/a/_payload.json` and `/a/_search/<name>/_payload.json`, `/x.txt.gz` stands for `/x.txt`;
 * `undefined` for any other path.
 */
export function routeOfFile(pathname: string): string | undefined {
  const plain = pathname.replace(VARIANT_SUFFIX, "")
  const payload = PAYLOAD_FILE.exec(plain)
  if (payload) return payload[1] || "/"
  if (plain === "/index.html") return "/"
  if (plain.endsWith("/index.html")) return plain.slice(0, -"/index.html".length)
  if (plain.endsWith(".html")) return plain.slice(0, -".html".length)
  return plain === pathname ? undefined : plain
}

/** Paths to try for a pathname: the file, then `<path>/index.html` and `<path>.html` (a prerendered page, `prerender.format`) when the last segment has no extension. */
export function staticCandidates(pathname: string): string[] {
  if (pathname === "/") return ["index.html"]
  if (pathname.endsWith("/")) {
    const dir = resolveStaticPath(pathname.slice(0, -1))
    return dir === undefined ? [] : [`${dir}/index.html`, `${dir}.html`]
  }
  const path = resolveStaticPath(pathname)
  if (path === undefined) return []
  return path.slice(path.lastIndexOf("/") + 1).includes(".") ? [path] : [path, `${path}/index.html`, `${path}.html`]
}

/** The decoded paths whose `staticCandidates` have `file`. */
function addNames(names: string[], file: string): void {
  names.push(`/${file}`)
  if (file === "index.html") names.push("/")
  for (const ending of ["/index.html", ".html"]) {
    if (!file.endsWith(ending)) continue
    const page = `/${file.slice(0, -ending.length)}`
    names.push(`${page}/`)
    if (!page.slice(page.lastIndexOf("/")).includes(".")) names.push(page)
  }
}

/** The decoded paths, below the base, that reach a file of `table` or a precompressed variant of one. */
export function publicNames(table: NonNullable<StaticOptions["table"]>, names: string[] = []): string[] {
  for (const file of Object.keys(table)) {
    addNames(names, file)
    const encodings = table[file]!.encodings
    if (encodings?.length)
      for (const [coding, suffix] of ENCODINGS) if (encodings.includes(coding)) names.push(`/${file}${suffix}`)
  }
  return names
}

export function etagOf(file: Pick<StaticFile, "size" | "mtimeMs" | "etag">): string {
  return file.etag ?? `W/"${file.size.toString(16)}-${Math.floor(file.mtimeMs).toString(16)}"`
}

const opaque = (tag: string) => tag.replace(/^W\//, "")

export function matchesETag(ifNoneMatch: string | null, etag: string): boolean {
  if (!ifNoneMatch) return false
  if (ifNoneMatch.trim() === "*") return true
  return ifNoneMatch.split(",").some((tag) => opaque(tag.trim()) === opaque(etag))
}

/** Build assets are immutable, `public/` files revalidate with an ETag; a `guarded` file is `private` either way. */
export function staticHeaders(path: string, file: StaticFile, assetsPath = "", guarded = false): Headers {
  const immutable = assetsPath !== "" && path.startsWith(assetsPath)
  return new Headers({
    "content-type": contentType(path),
    "cache-control": immutable
      ? `${guarded ? "private" : "public"}, max-age=31536000, immutable`
      : guarded
        ? "private, max-age=0, must-revalidate"
        : "max-age=0, must-revalidate",
    etag: etagOf(file),
  })
}

interface FileTemplate {
  body: StaticFile
  headers: Headers
}

interface Embedded {
  path: string
  templates: Map<string, FileTemplate>
}

const embedded = new WeakMap<StaticFile, Embedded>()

/** Only files imported into the executable have stable content. A disk reader may even reuse a mutable metadata object. */
export function embeddedFile(path: string, meta: Omit<StaticFile, "open">, load: () => Blob): StaticFile {
  let blob: Blob | undefined
  const file: StaticFile = {
    ...meta,
    open(range) {
      blob ??= load()
      return range ? blob.slice(range.start, range.end + 1) : blob
    },
  }
  embedded.set(file, { path, templates: new Map() })
  return file
}

/** Answers GET and HEAD for a public file; undefined when the request is not for one. */
export async function servePublic(
  request: RequestInput,
  { read, baseURL = "/", assetsPath = "", guarded = false }: StaticOptions,
): Promise<Response | undefined> {
  if (request.method !== "GET" && request.method !== "HEAD") return undefined
  const below = stripBase(new URL(request.url).pathname, baseURL)
  if (below === undefined) return undefined
  let path: string | undefined
  let file: StaticFile | undefined
  for (const candidate of staticCandidates(below)) {
    file = await read(candidate)
    if (file) {
      path = candidate
      break
    }
  }
  if (!file || path === undefined) return undefined

  let body = file
  let encoding: string | undefined
  const listed = file.encodings
  let varies = (listed?.length ?? 0) > 0
  if (varies || !listed) {
    const accepted = acceptedEncodings(request.headers.get("accept-encoding"))
    for (const [name, suffix] of ENCODINGS) {
      const wanted = accepted.some(([coding]) => coding === name)
      if (listed ? !wanted || !listed.includes(name) : varies && !wanted) continue
      const variant = await read(`${path}${suffix}`)
      if (!variant) continue
      varies = true
      if (wanted) {
        body = variant
        encoding = name
        break
      }
    }
  }

  const source = embedded.get(file)
  const templates = source?.path === path && listed && embedded.has(body) ? source.templates : undefined
  const key = templates ? `${guarded}:${assetsPath !== "" && path.startsWith(assetsPath)}:${encoding ?? ""}` : ""
  const template = templates?.get(key)
  if (template?.body === body) return answerFile(request, body, template)

  const headers = staticHeaders(path, body, assetsPath, guarded)
  if (varies) headers.set("vary", "Accept-Encoding")
  if (encoding) {
    headers.set("content-encoding", encoding)
    headers.set("etag", `${etagOf(file.etag ? file : body).slice(0, -1)}-${encoding}"`)
  }
  if (!templates) return answerFile(request, body, headers)
  if (!encoding) headers.set("accept-ranges", "bytes")
  headers.set("content-length", String(body.size))
  const prepared = { body, headers }
  templates.set(key, prepared)
  return answerFile(request, body, prepared)
}

function notModified(request: RequestInput, headers: Headers): boolean {
  const ifNoneMatch = request.headers.get("if-none-match")
  if (ifNoneMatch !== null) {
    const etag = headers.get("etag")
    return etag !== null && matchesETag(ifNoneMatch, etag)
  }
  if (!headers.has("last-modified")) return false
  const since = Date.parse(request.headers.get("if-modified-since") ?? "")
  const modified = Date.parse(headers.get("last-modified") ?? "")
  return !Number.isNaN(since) && !Number.isNaN(modified) && modified <= since
}

/** The answer for a file whose headers are set: 304, `HEAD`, a precompressed body whole (`content-encoding` set), 206 or 416 for the `Range` of a `GET`, else 200. Shared by public files and `serveStatic`. */
export async function answerFile(
  request: RequestInput,
  file: StaticFile,
  init: Headers | FileTemplate,
): Promise<Response> {
  const prepared = "body" in init
  let headers = prepared ? init.headers : init
  if (notModified(request, headers)) {
    if (prepared) {
      headers = new Headers(headers)
      headers.delete("content-length")
      headers.delete("accept-ranges")
    }
    headers.delete("content-type")
    headers.delete("content-encoding")
    return new Response(null, { status: 304, headers })
  }
  const encoded = headers.has("content-encoding")
  const ranged = !encoded && request.method === "GET" && !request.headers.has("if-range")
  const range = ranged ? parseRange(request.headers.get("range"), file.size) : undefined
  if (!prepared && !encoded) headers.set("accept-ranges", "bytes")
  if (range && prepared) {
    headers = new Headers(headers)
    headers.delete("content-length")
  }
  if (range === "unsatisfiable") {
    headers.delete("content-type")
    headers.set("content-range", `bytes */${file.size}`)
    return new Response(null, { status: 416, headers })
  }
  if (range) {
    headers.set("content-range", `bytes ${range.start}-${range.end}/${file.size}`)
    headers.set("content-length", String(range.end - range.start + 1))
    return new Response(await file.open(range), { status: 206, headers })
  }
  if (!prepared) headers.set("content-length", String(file.size))
  return new Response(request.method === "HEAD" ? null : await file.open(), { headers })
}

/** One `bytes=` range of a file of `size` bytes; undefined when the header is absent, malformed or lists several ranges (the caller sends the whole file). */
export function parseRange(
  header: string | null,
  size: number,
): { start: number; end: number } | "unsatisfiable" | undefined {
  const match = header && /^bytes=(\d*)-(\d*)$/.exec(header.trim())
  if (!match || (match[1] === "" && match[2] === "")) return undefined
  if (match[1] === "") {
    const suffix = Number(match[2])
    if (suffix === 0 || size === 0) return "unsatisfiable"
    return { start: Math.max(0, size - suffix), end: size - 1 }
  }
  const start = Number(match[1])
  const end = match[2] === "" ? size - 1 : Number(match[2])
  if (end < start && match[2] !== "") return undefined
  if (start >= size) return "unsatisfiable"
  return { start, end: Math.min(end, size - 1) }
}

const ENCODINGS: Array<[string, string]> = [
  ["br", ".br"],
  ["zstd", ".zst"],
  ["gzip", ".gz"],
]

/** One entry of an `Accept`, `Accept-Language` or `Accept-Encoding` header: the lowercased range and its quality (0 to 1, 0 when malformed). */
export interface AcceptEntry {
  range: string
  q: number
}

/** The entries of an `Accept*` header (RFC 9110 §12.4.2); the one q-value parser of Hamur's content negotiation. */
export function parseAcceptHeader(header: string | null): AcceptEntry[] {
  const entries: AcceptEntry[] = []
  for (const part of (header ?? "").split(",")) {
    const [range = "", ...params] = part.trim().toLowerCase().split(";")
    if (range.trim() === "") continue
    const q = params.map((param) => param.trim()).find((param) => param.startsWith("q="))
    const value = q === undefined ? 1 : Number(q.slice(2))
    entries.push({ range: range.trim(), q: value >= 0 && value <= 1 ? value : 0 })
  }
  return entries
}

/** The precompressed variants a request accepts, preferred first: `br`, then `zstd`, then `gzip`; `q=0` refuses one. */
export function acceptedEncodings(header: string | null): Array<[string, string]> {
  const accepted = new Set(
    parseAcceptHeader(header)
      .filter((entry) => entry.q > 0)
      .map((entry) => entry.range),
  )
  return ENCODINGS.filter(([name]) => accepted.has(name))
}
