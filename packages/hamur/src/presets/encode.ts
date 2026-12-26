import { answerFile } from "../shared/static.ts"
import { requestOf, type RequestInput } from "../shared/request-input.ts"
import { hash } from "node:crypto"
import { constants, createBrotliCompress, createDeflate, createGzip } from "node:zlib"
import * as zlib from "node:zlib"
import type { Transform } from "node:stream"
import type { CompressCoding, CompressOptions } from "../config/types.ts"
import { builtFrom, heldBody, holdBody, isBufferedBody, isReadyBody } from "../server/handler.ts"
import type { AnswerStep, MaybePromise, PlanStep } from "../runtime/handler/compose.ts"
import type { PlatformContext } from "../runtime/handler/platform-steps.ts"
import type { AppHandler } from "./bun.ts"

export const COMPRESSIBLE =
  /^(text\/|application\/(javascript|x-javascript|json|ld\+json|manifest\+json|xml|x-ndjson|wasm|vnd\.ms-fontobject|[\w.-]+\+(json|xml))|image\/(svg\+xml|x-icon|vnd\.microsoft\.icon)|font\/(ttf|otf))/
const NO_BODY = new Set([101, 204, 205, 206, 304])
const utf8 = new TextEncoder()

type Fetch = AppHandler["fetch"]

type Encoder = Transform & { flush(kind: number, callback: () => void): void; flush(callback: () => void): void }

/** The largest whole body compressed in one call; a larger one goes through the stream encoder, off the event loop. */
export const SYNC_COMPRESS_LIMIT = 256 * 1024

function encoder(coding: CompressCoding): Encoder {
  if (coding === "gzip") return createGzip() as Encoder
  if (coding === "deflate") return createDeflate() as Encoder
  if (coding === "zstd") return zlib.createZstdCompress() as Encoder
  return createBrotliCompress({ params: { [constants.BROTLI_PARAM_QUALITY]: 4 } }) as Encoder
}

/** RFC 9110 §12.5.3: the quality of each coding the header lists; a coding it does not list has `*`'s quality, else 0. */
export function acceptedCodings(header: string | null): { quality(coding: string): number } {
  const listed = new Map<string, number>()
  for (const part of (header ?? "").split(",")) {
    const [name, ...params] = part.trim().toLowerCase().split(";")
    if (!name) continue
    let quality = 1
    for (const param of params) {
      const [key, value] = param.split("=").map((piece) => piece.trim())
      if (key === "q") quality = value !== undefined && /^\d(\.\d{0,3})?$/.test(value) ? Number(value) : 0
    }
    listed.set(name, quality)
  }
  return { quality: (coding) => listed.get(coding) ?? listed.get("*") ?? 0 }
}

/** The first of `encodings` the header accepts, or `undefined` for the identity form. */
export function negotiate(header: string | null, encodings: readonly CompressCoding[]): CompressCoding | undefined {
  if (header === null) return undefined
  const accepted = acceptedCodings(header)
  return encodings.find((coding) => accepted.quality(coding) > 0)
}

function appendVary(headers: Headers): void {
  const vary = headers.get("vary")
  if (vary === null) headers.set("vary", "Accept-Encoding")
  else if (vary.trim() !== "*" && !/(^|,)\s*accept-encoding\s*(,|$)/i.test(vary))
    headers.set("vary", `${vary}, Accept-Encoding`)
}

function suffixETag(headers: Headers, coding: string): void {
  const etag = headers.get("etag")
  if (etag !== null && !etag.startsWith("W/") && etag.endsWith('"') && etag.length > 1)
    headers.set("etag", `${etag.slice(0, -1)}-${coding}"`)
}

/** A strong ETag the client got for a compressed form is the handler's own with `-<coding>` removed. */
function strippedETags(header: string, coding: string): string[] {
  return [...header.matchAll(new RegExp(`(W/)?"([^"]*)-${coding}"`, "g"))].map(
    (match) => `${match[1] ?? ""}"${match[2]}"`,
  )
}

export function compressSync(bytes: Uint8Array, coding: CompressCoding): Uint8Array {
  if (coding === "gzip") return zlib.gzipSync(bytes)
  if (coding === "deflate") return zlib.deflateSync(bytes)
  if (coding === "zstd") return zlib.zstdCompressSync(bytes)
  return zlib.brotliCompressSync(bytes, {
    params: { [constants.BROTLI_PARAM_QUALITY]: 4, [constants.BROTLI_PARAM_SIZE_HINT]: bytes.length },
  })
}

export type PackedCache = {
  /** The compressed form of `bytes` in `coding`, from the store when an equal body was compressed before. */
  get(bytes: Uint8Array, coding: CompressCoding): Uint8Array
  readonly size: number
  readonly bytes: number
}

/**
 * Compressed bodies by coding and the SHA-256 of the body: equal bytes and one coding give equal output, whoever
 * asked. The least recently used entry goes first once either bound is passed; a body above `SYNC_COMPRESS_LIMIT`
 * is never stored.
 */
export function packedCache(
  limits: { entries: number; bytes: number },
  compress: (bytes: Uint8Array, coding: CompressCoding) => Uint8Array = compressSync,
): PackedCache {
  const store = new Map<string, Uint8Array>()
  let held = 0
  return {
    get(bytes, coding) {
      if (bytes.length > SYNC_COMPRESS_LIMIT) return compress(bytes, coding)
      const key = `${coding}:${bytes.length}:${hash("sha256", bytes, "hex")}`
      const found = store.get(key)
      if (found !== undefined) {
        store.delete(key)
        store.set(key, found)
        return found
      }
      const made = compress(bytes, coding)
      if (made.byteLength > limits.bytes) return made
      store.set(key, made)
      held += made.byteLength
      for (const [oldest, old] of store) {
        if (store.size <= limits.entries && held <= limits.bytes) break
        store.delete(oldest)
        held -= old.byteLength
      }
      return made
    },
    get size() {
      return store.size
    },
    get bytes() {
      return held
    },
  }
}

/** The `Accept-Encoding` values whose coding a negotiator keeps, and the longest it keeps. */
const NEGOTIATED_MAX = 64
const NEGOTIATED_HEADER_MAX = 256

const packed = packedCache({ entries: 512, bytes: 16 * 1024 * 1024 })

function compressedStream(source: ReadableStream<Uint8Array>, coding: CompressCoding): ReadableStream<Uint8Array> {
  const z = encoder(coding)
  const reader = source.getReader()
  const flushKind = coding === "gzip" || coding === "deflate" ? constants.Z_SYNC_FLUSH : undefined
  let produced = false
  const flush = () =>
    new Promise<void>((resolve) =>
      flushKind === undefined ? z.flush(() => resolve()) : z.flush(flushKind, () => resolve()),
    )
  return new ReadableStream<Uint8Array>({
    start(controller) {
      z.on("data", (chunk: Buffer) => {
        produced = true
        controller.enqueue(new Uint8Array(chunk.buffer, chunk.byteOffset, chunk.byteLength))
      })
      z.on("end", () => controller.close())
      z.on("error", (error) => {
        controller.error(error)
        void reader.cancel(error).catch(() => {})
      })
    },
    async pull() {
      produced = false
      while (!produced) {
        const { done, value } = await reader.read()
        if (done) return void z.end()
        z.write(value)
        await flush()
      }
    },
    cancel(reason) {
      z.destroy()
      return reader.cancel(reason)
    },
  })
}

/** The coding a request's answer may be compressed in: the first of `encodings` it accepts, none for a range or a method but `GET` and `HEAD`. */
function negotiator(encodings: readonly CompressCoding[]): (request: RequestInput) => CompressCoding | undefined {
  const chosen = new Map<string, CompressCoding | undefined>()
  const codingFor = (header: string | null): CompressCoding | undefined => {
    if (header === null || header.length > NEGOTIATED_HEADER_MAX) return negotiate(header, encodings)
    if (chosen.has(header)) return chosen.get(header)
    const coding = negotiate(header, encodings)
    if (chosen.size >= NEGOTIATED_MAX) chosen.delete(chosen.keys().next().value!)
    chosen.set(header, coding)
    return coding
  }
  return ({ method, headers }) =>
    (method === "GET" || method === "HEAD") && !headers.has("range")
      ? codingFor(headers.get("accept-encoding"))
      : undefined
}

/** `request` with the handler's own ETag beside each tag of a compressed form in `if-none-match`; the same object when it has none. */
function withOwnETags(request: Request, coding: CompressCoding): Request {
  const ifNoneMatch = request.headers.get("if-none-match")
  const stripped = ifNoneMatch === null ? [] : strippedETags(ifNoneMatch, coding)
  if (!stripped.length) return request
  const headers = new Headers(request.headers)
  headers.set("if-none-match", [ifNoneMatch, ...stripped].join(", "))
  return new Request(request, { headers })
}

/** `compressionSteps` around one `fetch`, for the files the bun preset holds in memory. */
export function compressing(handler: Pick<AppHandler, "fetch">, options: CompressOptions): { fetch: Fetch } {
  const codingOf = negotiator(options.encodings)
  return {
    async fetch(request, platform) {
      const coding = codingOf(request)
      if (coding === undefined) return handler.fetch(request, platform)
      const response = await handler.fetch(withOwnETags(request, coding), platform)
      return encodeResponse(request, response, coding, options)
    },
  }
}

/**
 * `server.compress` for the bun and node presets. Picks the first of `encodings` the request accepts and
 * compresses a compressible answer of `threshold` bytes or more when its length is known, a whole body of up to
 * `SYNC_COMPRESS_LIMIT` bytes in one call, and a stream at once, chunk by chunk. `declareLength` is for a server
 * that sends a short whole answer chunked unless it has a `content-length`.
 */
export function compressionSteps(
  options: CompressOptions,
  { declareLength = false }: { declareLength?: boolean } = {},
): {
  open: PlanStep<PlatformContext>[]
  finish: AnswerStep<PlatformContext>[]
} {
  const codingOf = negotiator(options.encodings)
  return {
    open: [
      {
        name: "coded etags",
        kind: "before",
        run(ctx) {
          if (!ctx.input.headers.has("if-none-match")) return undefined
          const coding = codingOf(ctx.input)
          if (coding !== undefined) ctx.input = withOwnETags(requestOf(ctx.input), coding)
          return undefined
        },
      },
    ],
    finish: [
      {
        name: "compression",
        segment: "finish",
        run({ native }, response) {
          if (!declareLength && isShort(response, options.threshold) && native.method !== "HEAD") return response
          const coding = codingOf(native)
          return coding === undefined ? response : encodeResponse(native, response, coding, options, declareLength)
        },
      },
    ],
  }
}

function encodeResponse(
  request: RequestInput,
  response: Response,
  coding: CompressCoding,
  options: CompressOptions,
  declareLength = false,
): MaybePromise<Response> {
  if (NO_BODY.has(response.status))
    return response.status === 304 ? suffixedNotModified(request, response, coding) : response
  if (request.method === "HEAD") return headOfCompressed(response, coding, options)
  const built = builtFrom(response)
  const short = built !== undefined && isBelow(built, options.threshold)
  if (short && !declareLength) return response
  if (response.body === null || !mayCompress(response.headers)) return response
  if (!short) return compressed(response, response.body, coding, options)
  if (!response.headers.has("content-length")) response.headers.set("content-length", String(Buffer.byteLength(built)))
  return response
}

/** Whether `response` was built from a body too small to compress, which reading none of its headers tells. */
function isShort(response: Response, threshold: number): boolean {
  const built = builtFrom(response)
  return built !== undefined && isBelow(built, threshold)
}

/** Whether `body` has fewer than `threshold` bytes; UTF-8 takes one to three bytes for each unit of a string. */
function isBelow(body: string | Uint8Array, threshold: number): boolean {
  if (typeof body !== "string") return body.byteLength < threshold
  return body.length * 3 < threshold || (body.length < threshold && Buffer.byteLength(body) < threshold)
}

function mayCompress(headers: Headers): boolean {
  const type = headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() ?? ""
  return (
    !headers.has("content-encoding") &&
    type !== "text/event-stream" &&
    COMPRESSIBLE.test(type) &&
    !/(^|[\s,])no-transform([\s,;=]|$)/i.test(headers.get("cache-control") ?? "")
  )
}

function declaresBelow(headers: Headers, threshold: number): boolean {
  const length = headers.get("content-length")
  return length !== null && Number(length) < threshold
}

/** The headers of an answer whose body goes out in `coding`; its length is known only once it is compressed. */
function markCoded(headers: Headers, coding: CompressCoding): void {
  appendVary(headers)
  headers.set("content-encoding", coding)
  headers.delete("content-length")
  headers.delete("accept-ranges")
  suffixETag(headers, coding)
}

/**
 * RFC 9110 §9.3.2: a `HEAD` answer has the headers of its `GET` without those only the content gives. With no
 * `content-length`, whether `GET` compresses is one of these, and so is which strong ETag it has.
 */
function headOfCompressed(response: Response, coding: CompressCoding, { threshold }: CompressOptions): Response {
  if (!mayCompress(response.headers) || declaresBelow(response.headers, threshold)) return response
  const headers = new Headers(response.headers)
  if (headers.has("content-length")) markCoded(headers, coding)
  else if (!headers.get("etag")?.startsWith("W/")) headers.delete("etag")
  return new Response(null, { status: response.status, statusText: response.statusText, headers })
}

async function compressed(
  response: Response,
  body: ReadableStream<Uint8Array>,
  coding: CompressCoding,
  options: CompressOptions,
): Promise<Response> {
  const headers = new Headers(response.headers)
  const init = { status: response.status, statusText: response.statusText }
  if (declaresBelow(headers, options.threshold)) return response
  let source = body
  let bytes: Uint8Array | undefined
  if (!headers.has("content-length") && (isBufferedBody(response) || isReadyBody(response))) {
    const held = heldBody(response)
    bytes = typeof held === "string" ? utf8.encode(held) : (held ?? new Uint8Array(await response.arrayBuffer()))
    if (bytes.length < options.threshold) {
      headers.set("content-length", String(bytes.length))
      return holdBody(new Response(bytes as BodyInit, { ...init, headers }), bytes)
    }
    if (bytes.length > SYNC_COMPRESS_LIMIT) source = new Blob([bytes as BlobPart]).stream()
  }
  markCoded(headers, coding)
  if (bytes !== undefined && bytes.length <= SYNC_COMPRESS_LIMIT) {
    const encoded = packed.get(bytes, coding)
    headers.set("content-length", String(encoded.byteLength))
    return holdBody(new Response(encoded as BodyInit, { ...init, headers }), encoded)
  }
  return new Response(compressedStream(source, coding), { ...init, headers })
}

/** The 304 of a client that holds the compressed form of a strong tag carries that form, unless the handler already answered with the tag the client sent. */
function suffixedNotModified(request: RequestInput, response: Response, coding: CompressCoding): Response {
  const etag = response.headers.get("etag")
  const sent = request.headers.get("if-none-match")
  if (
    etag === null ||
    sent === null ||
    etag.startsWith("W/") ||
    sent.includes(etag) ||
    !sent.includes(`${etag.slice(0, -1)}-${coding}"`)
  )
    return response
  const headers = new Headers(response.headers)
  appendVary(headers)
  suffixETag(headers, coding)
  return new Response(null, { status: 304, statusText: response.statusText, headers })
}

const revalidates = (request: Request) =>
  request.headers.has("if-none-match") || request.headers.has("if-modified-since")

export function staticEncoder(compress: CompressOptions) {
  return (bytes: Uint8Array<ArrayBuffer>, headers: Headers, etag: string) => {
    const compressed = bytes.length >= compress.threshold && COMPRESSIBLE.test(headers.get("content-type") ?? "")
    if (!compressed) return undefined
    const slow = compressing(
      {
        fetch: (request) =>
          answerFile(request, { size: bytes.length, mtimeMs: 0, open: () => bytes }, new Headers(headers)),
      },
      compress,
    )
    const variants = new Map<CompressCoding, { body: Uint8Array; headers: Headers }>()
    return (request: Request) => {
      const coding =
        request.method === "GET" && !request.headers.has("range") && !revalidates(request)
          ? negotiate(request.headers.get("accept-encoding"), compress.encodings)
          : undefined
      if (coding === undefined) return slow.fetch(request)
      let variant = variants.get(coding)
      if (!variant) {
        const body = compressSync(bytes, coding)
        const sent = new Headers(headers)
        sent.set("vary", "Accept-Encoding")
        sent.set("content-encoding", coding)
        sent.set("content-length", String(body.byteLength))
        sent.delete("accept-ranges")
        sent.set("etag", `${etag.slice(0, -1)}-${coding}"`)
        variants.set(coding, (variant = { body, headers: sent }))
      }
      return new Response(variant.body as BodyInit, { headers: variant.headers })
    }
  }
}
