import { createError } from "../app/error.ts"
import { answerFile, staticHeaders, type StaticFile } from "../shared/static.ts"
import { writtenHeaders, type HamurEvent } from "./event.ts"
import { isSafePath } from "./request-guards.ts"

/** What a file source knows of one file. */
export interface StaticMeta {
  size?: number
  mtime?: Date | number
  etag?: string
  /** The `Content-Type`; the id's extension decides without it. */
  type?: string
  /** The `Content-Encoding` of contents that are stored compressed; such an answer is sent whole. */
  encoding?: string
}

/** The bytes `getContents` returns; a storage item read with `getItemRaw` is a `Uint8Array`. */
export type FileContents = BodyInit | Uint8Array

/** The file source `serveStatic` answers from. */
export interface ServeStaticOptions {
  /** The metadata of the file the id names, or `undefined` when there is none. */
  getMeta(id: string): StaticMeta | undefined | Promise<StaticMeta | undefined>
  getContents(id: string): FileContents | Promise<FileContents>
  /** Tried after the id, appended to it, when the id is no file; default `["/index.html"]`. */
  indexNames?: string[]
  /** `true` (default): a miss returns `undefined` so the handler can go on; `false`: a miss is a 404. */
  fallthrough?: boolean
}

/** The request path below the route's own prefix: the segments of the route's catch-all param, empty without one. */
function idOf(event: HamurEvent): string | undefined {
  let segments: string[] = []
  for (const value of Object.values(event.params)) if (Array.isArray(value)) segments = value
  const id = segments.join("/")
  return id === "" || isSafePath(segments.map(encodeURIComponent).join("/")) ? id : undefined
}

async function bytesOf(contents: FileContents): Promise<Blob> {
  return contents instanceof Blob ? contents : new Response(contents as BodyInit).blob()
}

async function contentTag(blob: Blob): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", await blob.arrayBuffer()))
  return `"${Array.from(digest.subarray(0, 16), (byte) => byte.toString(16).padStart(2, "0")).join("")}"`
}

async function fileOf(
  meta: StaticMeta,
  id: string,
  getContents: ServeStaticOptions["getContents"],
): Promise<StaticFile> {
  const mtimeMs = meta.mtime === undefined ? 0 : Number(meta.mtime)
  const common = { mtimeMs, ...(meta.etag === undefined ? {} : { etag: meta.etag }) }
  // With neither etag nor mtime the size alone would validate a changed file, so the tag is the contents' hash.
  if (meta.size === undefined || (meta.etag === undefined && meta.mtime === undefined)) {
    const blob = await bytesOf(await getContents(id))
    const etag = meta.etag ?? (meta.mtime === undefined ? await contentTag(blob) : undefined)
    return {
      ...common,
      ...(etag === undefined ? {} : { etag }),
      size: blob.size,
      open: (range) => (range ? blob.slice(range.start, range.end + 1) : blob),
    }
  }
  return {
    ...common,
    size: meta.size,
    open: async (range) =>
      range ? (await bytesOf(await getContents(id))).slice(range.start, range.end + 1) : bytesOf(await getContents(id)),
  }
}

/**
 * Answers `GET` and `HEAD` for the file the route's catch-all names, from any file source, as public files are answered: `ETag`,
 * `Last-Modified`, 304, `Range`, `HEAD`. A miss returns `undefined` with `fallthrough`, else it is a 404.
 */
export async function serveStatic(
  event: HamurEvent,
  { getMeta, getContents, indexNames = ["/index.html"], fallthrough = true }: ServeStaticOptions,
): Promise<Response | undefined> {
  const miss = () => {
    if (fallthrough) return undefined
    throw createError({ status: 404 })
  }
  if (event.method !== "GET" && event.method !== "HEAD") {
    if (fallthrough) return undefined
    event.response.headers.set("allow", "GET, HEAD")
    throw createError({ status: 405 })
  }
  const id = idOf(event)
  if (id === undefined) return miss()
  const candidates =
    id === ""
      ? indexNames.map((name) => name.replace(/^\/+/, ""))
      : [id, ...indexNames.map((name) => `${id}/${name.replace(/^\/+/, "")}`)]
  for (const candidate of candidates) {
    const meta = await getMeta(candidate)
    if (!meta) continue
    const file = await fileOf(meta, candidate, getContents)
    const headers = staticHeaders(candidate, file)
    if (meta.type !== undefined) headers.set("content-type", meta.type)
    if (meta.mtime !== undefined) headers.set("last-modified", new Date(file.mtimeMs).toUTCString())
    if (meta.encoding !== undefined) headers.set("content-encoding", meta.encoding)
    const cacheControl = writtenHeaders(event)?.get("cache-control")
    if (cacheControl) headers.set("cache-control", cacheControl)
    return answerFile(event.request, file, headers)
  }
  return miss()
}
