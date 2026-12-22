import { DiagnosticError } from "hamur/server/internal"
import { createError, type HamurEvent } from "hamur/server"
import { contentType as defaultContentType, matchesETag, parseRange } from "hamur/server/http"
import type { BlobBody, BlobDriver, BlobListOptions, BlobPutOptions, BlobServeOptions, BlobStore } from "../types.ts"
import { invalidPathname } from "./driver.ts"
import { parseContentType } from "./mime.ts"
import { HAMUR_E5207 } from "../diagnostics/HAMUR_E5207.ts"
import { HAMUR_E5216 } from "../diagnostics/HAMUR_E5216.ts"
import { HAMUR_E5217 } from "../diagnostics/HAMUR_E5217.ts"
import { HAMUR_E5218 } from "../diagnostics/HAMUR_E5218.ts"
import { HAMUR_E5219 } from "../diagnostics/HAMUR_E5219.ts"
import { HAMUR_E5220 } from "../diagnostics/HAMUR_E5220.ts"
import { HAMUR_E5221 } from "../diagnostics/HAMUR_E5221.ts"
import { HAMUR_E5222 } from "../diagnostics/HAMUR_E5222.ts"

const MAX_PATHNAME_BYTES = 1024
const METADATA_KEY = /^[a-z0-9-]+$/
const METADATA_VALUE = /^(?:[\x21-\x7e](?:[\x20-\x7e]*[\x21-\x7e])?)?$/
/** S3's limit on user metadata: the UTF-8 bytes of every key and value together. */
const METADATA_BYTES = 2048
const SANDBOX = "default-src 'none'; style-src 'unsafe-inline'; sandbox"
const CACHE_CONTROL = "private, no-cache"
/** Reads of a pathname that a put replaces between the headers and the bytes are tried again this many times. */
const READ_TRIES = 3
const encoder = new TextEncoder()

/** `/`-separated, a leading `/` dropped, at most 1024 bytes; an empty segment, `.`, `..`, `\`, NUL or a lone surrogate is refused. */
export function checkPathname(pathname: string): string {
  const path = typeof pathname === "string" ? pathname.replace(/^\//, "") : ""
  const valid =
    path !== "" &&
    path.isWellFormed() &&
    encoder.encode(path).length <= MAX_PATHNAME_BYTES &&
    !/[\\\0]/.test(path) &&
    path.split("/").every((segment) => segment !== "" && segment !== "." && segment !== "..")
  if (!valid) throw invalidPathname(pathname)
  return path
}

function checkPrefix(prefix: string | undefined): string {
  if (prefix === undefined || prefix === "" || prefix === "/") return ""
  const path = prefix.replace(/^\//, "")
  checkPathname(path.endsWith("/") ? path.slice(0, -1) : path)
  return path
}

export function checkMetadata(metadata: Record<string, string> | undefined): Record<string, string> {
  const checked: Record<string, string> = {}
  let bytes = 0
  for (const [key, value] of Object.entries(metadata ?? {})) {
    if (!METADATA_KEY.test(key)) throw new DiagnosticError(HAMUR_E5216, { key: JSON.stringify(key) })
    if (typeof value !== "string" || !METADATA_VALUE.test(value)) {
      throw new DiagnosticError(HAMUR_E5217, { key: JSON.stringify(key) })
    }
    bytes += key.length + value.length
    checked[key] = value
  }
  if (bytes > METADATA_BYTES) throw new DiagnosticError(HAMUR_E5218, { bytes, METADATA_BYTES })
  return checked
}

/** One `type/subtype` with optional parameters, canonical; anything else throws. */
export function checkContentType(type: string): string {
  const parsed = parseContentType(type)
  if (!parsed) throw new DiagnosticError(HAMUR_E5219, { type: JSON.stringify(type) })
  return parsed
}

function randomSuffix(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(8))
  return Array.from(bytes, (byte) => (byte % 36).toString(36)).join("")
}

/** `a/photo.jpg` → `a/photo-k3j9x0q2.jpg`: the suffix goes before the last segment's extension. */
export function withRandomSuffix(pathname: string): string {
  const slash = pathname.lastIndexOf("/")
  const dot = pathname.lastIndexOf(".")
  const at = dot > slash + 1 ? dot : pathname.length
  return `${pathname.slice(0, at)}-${randomSuffix()}${pathname.slice(at)}`
}

function normalizeBody(body: BlobBody): Uint8Array | Blob | ReadableStream<Uint8Array> {
  if (typeof body === "string") return encoder.encode(body)
  if (body instanceof ArrayBuffer) return new Uint8Array(body)
  if (body instanceof Uint8Array || body instanceof Blob || body instanceof ReadableStream) return body
  throw new DiagnosticError(HAMUR_E5220, {})
}

/** The pathname rules, the defaults of `put` and `serve` over a driver opened at first use. */
export function createBlobStore(driver: () => Promise<BlobDriver>): BlobStore {
  async function serve(event: HamurEvent, pathname: string, options: BlobServeOptions = {}): Promise<Response> {
    const path = checkPathname(pathname)
    const backend = await driver()
    const request = event.request
    for (let attempt = 1; ; attempt++) {
      const object = await backend.head(path)
      if (!object) throw createError({ status: 404, message: "Blob not found" })
      const headers = new Headers({
        "content-type": object.contentType,
        etag: object.etag,
        "last-modified": object.uploadedAt.toUTCString(),
        "accept-ranges": "bytes",
        "cache-control": options.cacheControl ?? CACHE_CONTROL,
        "content-security-policy": SANDBOX,
        "x-content-type-options": "nosniff",
      })
      const ifNoneMatch = request.headers.get("if-none-match")
      const ifModifiedSince =
        ifNoneMatch === null ? Date.parse(request.headers.get("if-modified-since") ?? "") : Number.NaN
      if (
        matchesETag(ifNoneMatch, object.etag) ||
        Math.floor(object.uploadedAt.getTime() / 1000) <= Math.floor(ifModifiedSince / 1000)
      ) {
        headers.delete("content-type")
        return new Response(null, { status: 304, headers })
      }
      const ranged = request.method === "GET" && !request.headers.has("if-range")
      const range = ranged ? parseRange(request.headers.get("range"), object.size) : undefined
      if (range === "unsatisfiable") {
        headers.delete("content-type")
        headers.set("content-range", `bytes */${object.size}`)
        return new Response(null, { status: 416, headers })
      }
      if (range) {
        headers.set("content-range", `bytes ${range.start}-${range.end}/${object.size}`)
        headers.set("content-length", String(range.end - range.start + 1))
      } else {
        headers.set("content-length", String(object.size))
      }
      const status = range ? 206 : 200
      if (request.method === "HEAD") return new Response(null, { status, headers })
      const body = await backend.open(path, object.etag, range)
      if (body === undefined) throw createError({ status: 404, message: "Blob not found" })
      if (body !== "changed") return new Response(body, { status, headers })
      if (attempt === READ_TRIES) throw createError({ status: 503, message: "Blob changed while it was read" })
    }
  }

  return {
    async put(pathname, body, options: BlobPutOptions = {}) {
      let path = checkPathname(pathname)
      if (options.addRandomSuffix) path = checkPathname(withRandomSuffix(path))
      const value = normalizeBody(body)
      const given = options.contentType || (value instanceof Blob && value.type) || ""
      const type = given ? checkContentType(given) : defaultContentType(path)
      return (await driver()).put(path, value, {
        contentType: type,
        customMetadata: checkMetadata(options.customMetadata),
      })
    },
    async get(pathname) {
      return (await driver()).get(checkPathname(pathname))
    },
    async head(pathname) {
      return (await driver()).head(checkPathname(pathname))
    },
    async list(options: BlobListOptions = {}) {
      const limit = options.limit ?? 1000
      if (!Number.isInteger(limit) || limit < 1 || limit > 1000)
        throw new DiagnosticError(HAMUR_E5207, {
          subject: "blob list limit",
          expected: "an integer from 1 to 1000",
          shown: limit,
        })
      return (await driver()).list({
        prefix: checkPrefix(options.prefix),
        limit,
        folded: options.folded === true,
        ...(options.cursor ? { cursor: options.cursor } : {}),
      })
    },
    async delete(pathnames) {
      const paths = (Array.isArray(pathnames) ? pathnames : [pathnames]).map(checkPathname)
      if (paths.length) await (await driver()).delete(paths)
    },
    serve,
    async presign(pathname, options) {
      const path = checkPathname(pathname)
      const { method, expiresIn = 3600, contentType, contentLength } = options
      if (method !== "GET" && method !== "PUT")
        throw new DiagnosticError(HAMUR_E5207, {
          subject: "presign method",
          expected: '"GET" or "PUT"',
          shown: JSON.stringify(method),
        })
      if (method === "GET") {
        const option = contentType !== undefined ? "contentType" : contentLength !== undefined && "contentLength"
        if (option) throw new DiagnosticError(HAMUR_E5221, { option })
        return (await driver()).presign(path, { method, expiresIn })
      }
      if (contentType !== undefined && checkContentType(contentType) !== contentType) {
        throw new DiagnosticError(HAMUR_E5222, {
          contentType: JSON.stringify(contentType),
          checkContentTypeContentType: JSON.stringify(checkContentType(contentType)),
        })
      }
      return (await driver()).presign(path, {
        method,
        expiresIn,
        contentType: contentType ?? defaultContentType(path),
        ...(contentLength === undefined ? {} : { contentLength }),
      })
    },
  }
}
