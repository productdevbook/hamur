import { createError, isHamurError, readBodyBytes, type HamurEvent, type Secret } from "hamur/server"
import { isEnvRef, readSecret, DiagnosticError } from "hamur/server/internal"
import { contentType as defaultContentType } from "hamur/server/http"
import { ensureBlob, type BlobSize } from "../server/ensure.ts"
import type { BlobDriver, BlobObject, BlobUploadedPart } from "../types.ts"
import { invalidUpload, uploadNotFound } from "./driver.ts"
import { checkContentType, checkMetadata, checkPathname, withRandomSuffix } from "./store.ts"
import { HAMUR_E5210 } from "../diagnostics/HAMUR_E5210.ts"
import { HAMUR_E5211 } from "../diagnostics/HAMUR_E5211.ts"
import { HAMUR_E5215 } from "../diagnostics/HAMUR_E5215.ts"

export interface MultipartUploadOptions {
  /** The step, the `:action` param of the route: `create`, `upload`, `complete` or `abort`. */
  action: string
  /** Maps the client's name to the stored pathname, on every step: the app decides where a user may write. */
  pathname?: (name: string) => string
  ensure?: { maxSize?: BlobSize; types?: string[] }
  put?: { addRandomSuffix?: boolean; customMetadata?: Record<string, string> }
  /** Parts go from the browser to storage on presigned `UploadPart` URLs; the `s3` driver only. */
  direct?: boolean
  /** Seconds a direct part URL is valid, default 900. */
  expiresIn?: number
  /** The secret (at least 32 characters) that signs the upload tokens: a value of `#hamur/env/private`, or `env("NAME")`. */
  secret: Secret
}

/** Where the handler runs: the preset of a build (null under `hamur dev`), and its request body limit in bytes. */
export interface MultipartTarget {
  preset: string | null
  bodyLimit: number
}

/** S3's limits: part numbers, and the size of every part but the last. */
const MAX_PARTS = 10_000
const MIN_PART_SIZE = 5 * 1024 * 1024
const MAX_PART_SIZE = 5 * 1024 * 1024 * 1024
const DEFAULT_PART_SIZE = 10 * 1024 * 1024
const MIN_SECRET_LENGTH = 32
/** A token is taken this long after `create`, the age at which `fs` drops an upload folder. */
const TOKEN_LIFETIME_MS = 24 * 60 * 60 * 1000
const TOKEN_LABEL = "hamur blob multipart upload token"

/** A part of at least 5 MiB leaves no room under these presets' request body limits. */
const BODY_LIMITS: Record<string, string> = {
  vercel: "is over the function's 4.5 MB request body",
  netlify: "is within 1 MB of the function's 6 MB request body",
}

const STEP_METHODS: Record<string, string> = { create: "POST", complete: "POST", abort: "DELETE" }

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)
const isCount = (value: unknown): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0
const isPartNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= MAX_PARTS

const encoder = new TextEncoder()
const base64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "")

/** Unpadded base64url in its one canonical form, or undefined: no padding, whitespace or stray trailing bits. */
function fromBase64url(text: string): Uint8Array<ArrayBuffer> | undefined {
  if (!/^[A-Za-z0-9_-]*$/.test(text)) return undefined
  let bytes: Uint8Array<ArrayBuffer>
  try {
    bytes = Uint8Array.from(atob(text.replace(/-/g, "+").replace(/_/g, "/")), (char) => char.charCodeAt(0))
  } catch {
    return undefined
  }
  return base64url(bytes) === text ? bytes : undefined
}

/** What an upload token carries: the stored pathname, the declared size and part size, the backend's id, and when it expires (ms). */
interface Upload {
  pathname: string
  size: number
  partSize: number
  uploadId: string
  expires: number
}

const keys = new Map<string, Promise<CryptoKey>>()

/** The HMAC key of upload tokens, derived from the app's secret with a fixed label so it is not the secret itself. */
function tokenKey(secret: string): Promise<CryptoKey> {
  let key = keys.get(secret)
  if (!key) {
    key = (async () => {
      const root = await crypto.subtle.importKey(
        "raw",
        encoder.encode(secret),
        { name: "HMAC", hash: "SHA-256" },
        false,
        ["sign"],
      )
      const derived = await crypto.subtle.sign("HMAC", root, encoder.encode(TOKEN_LABEL))
      return crypto.subtle.importKey("raw", derived, { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"])
    })()
    keys.set(secret, key)
  }
  return key
}

async function signToken(secret: string, upload: Upload): Promise<string> {
  const payload = base64url(
    encoder.encode(JSON.stringify([upload.pathname, upload.size, upload.partSize, upload.uploadId, upload.expires])),
  )
  const signature = new Uint8Array(await crypto.subtle.sign("HMAC", await tokenKey(secret), encoder.encode(payload)))
  return `${payload}.${base64url(signature)}`
}

/** The upload a token names, when its signature holds, it has not expired and it was made for `pathname`; any other token is not found. */
async function readToken(secret: string, token: unknown, pathname: string): Promise<Upload> {
  if (typeof token !== "string" || token === "") throw invalidUpload()
  const dot = token.lastIndexOf(".")
  const signature = fromBase64url(token.slice(dot + 1))
  const payload = dot < 1 ? undefined : fromBase64url(token.slice(0, dot))
  if (
    !payload ||
    !signature ||
    !(await crypto.subtle.verify("HMAC", await tokenKey(secret), signature, encoder.encode(token.slice(0, dot))))
  )
    throw uploadNotFound()
  const [stored, size, partSize, uploadId, expires] = JSON.parse(new TextDecoder().decode(payload)) as [
    string,
    number,
    number,
    string,
    number,
  ]
  if (stored !== pathname || Date.now() >= expires) throw uploadNotFound()
  return { pathname: stored, size, partSize, uploadId, expires }
}

const partCount = (upload: Pick<Upload, "size" | "partSize">) => Math.max(1, Math.ceil(upload.size / upload.partSize))

/** The bytes part `partNumber` must hold: `partSize` for every part but the last, the rest of `size` for the last. */
const partBytes = (upload: Upload, partNumber: number) =>
  partNumber < partCount(upload) ? upload.partSize : upload.size - (partCount(upload) - 1) * upload.partSize

async function readJson(event: HamurEvent): Promise<Record<string, unknown>> {
  const bytes = await readBodyBytes(event)
  try {
    const value: unknown = JSON.parse(new TextDecoder().decode(bytes ?? new Uint8Array(0)))
    if (isObject(value)) return value
  } catch {}
  throw invalidUpload()
}

/** The secret of `options.secret`; an unset or short value is a 503 logged once per key. */
const warned = new Set<string>()

function uploadSecret(event: HamurEvent, option: MultipartUploadOptions["secret"]): string {
  if (typeof option !== "string" && !isEnvRef(option))
    throw new DiagnosticError(HAMUR_E5215, {
      subject: "handleMultipartUpload secret",
      expected: 'a string or env("NAME")',
    })
  const key = typeof option === "string" ? "secret" : `env ${JSON.stringify(option["~env"])}`
  let value: string | undefined
  try {
    value = readSecret(option, "handleMultipartUpload secret")
  } catch {}
  if (value !== undefined && value.length >= MIN_SECRET_LENGTH) return value
  if (!warned.has(key)) {
    warned.add(key)
    event.log.error(`handleMultipartUpload needs ${key} (at least ${MIN_SECRET_LENGTH} characters)`)
  }
  throw createError({ status: 503, message: "Upload endpoint is not configured" })
}

/**
 * `handleMultipartUpload` over the driver the store opens and the preset the build wrote. Each part must hold
 * exactly its share of the size `create` declared and checked, and `complete` takes exactly the parts 1 – n, so the object
 * that takes the pathname is the one `ensure` allowed; a refused upload never replaces what is there.
 */
export function createMultipartUpload(
  driver: () => Promise<BlobDriver>,
  { preset, bodyLimit }: MultipartTarget,
): (event: HamurEvent, options: MultipartUploadOptions) => Promise<Response> {
  return async function handleMultipartUpload(event, options) {
    const { action, direct = false, expiresIn = 900 } = options
    if (!direct && preset !== null && BODY_LIMITS[preset]) {
      throw new DiagnosticError(HAMUR_E5210, {
        subject: `handleMultipartUpload on the ${preset} preset`,
        requirement: `direct: true: a part of at least 5 MiB ${BODY_LIMITS[preset]}`,
      })
    }
    const backend = await driver()
    if (direct && backend.name !== "s3")
      throw new DiagnosticError(HAMUR_E5211, {
        subject: "handleMultipartUpload direct: true",
        requirement: `the s3 driver (blob.driver is "${backend.name}")`,
      })

    const method =
      action === "upload"
        ? direct
          ? "POST"
          : "PUT"
        : Object.hasOwn(STEP_METHODS, action)
          ? STEP_METHODS[action]
          : undefined
    if (!method) throw createError({ status: 404, message: `Unknown upload step ${JSON.stringify(action)}` })
    if (event.request.method !== method) {
      event.response.headers.set("allow", method)
      throw createError({ status: 405, message: `The upload step ${JSON.stringify(action)} takes ${method}` })
    }

    const secret = uploadSecret(event, options.secret)
    const stored = (name: unknown): string => {
      if (typeof name !== "string") throw invalidUpload()
      let checked: string
      try {
        checked = checkPathname(name)
      } catch (error) {
        throw createError({ status: 400, message: (error as Error).message })
      }
      try {
        return checkPathname(options.pathname ? options.pathname(checked) : checked)
      } catch (error) {
        if (isHamurError(error)) throw error
        throw createError({ status: 500, cause: error })
      }
    }

    if (action === "create") {
      const body = await readJson(event)
      if (typeof body.pathname !== "string" || (body.contentType !== undefined && typeof body.contentType !== "string"))
        throw invalidUpload()
      if (!isCount(body.size)) throw createError({ status: 400, message: "create needs size (the file's bytes)" })
      const size = body.size
      const partSize = body.partSize ?? DEFAULT_PART_SIZE
      if (!isCount(partSize) || partSize < MIN_PART_SIZE || partSize > MAX_PART_SIZE) {
        throw createError({
          status: 400,
          message: `create partSize must be a whole number of bytes from 5 MiB to 5 GiB (got ${JSON.stringify(partSize)})`,
        })
      }
      if (!direct && partSize > bodyLimit) {
        throw createError({
          status: 400,
          message: `create partSize ${partSize} is over the request body limit of ${bodyLimit} bytes${preset ? ` on the ${preset} preset` : ""}; send smaller parts, or use direct: true`,
        })
      }
      if (partCount({ size, partSize }) > MAX_PARTS)
        throw createError({
          status: 400,
          message: `A file of ${size} bytes needs more than ${MAX_PARTS} parts of ${partSize} bytes`,
        })
      let name = body.pathname
      try {
        name = checkPathname(name)
        if (options.put?.addRandomSuffix) name = checkPathname(withRandomSuffix(name))
      } catch (error) {
        throw createError({ status: 400, message: (error as Error).message })
      }
      const pathname = stored(name)
      const given = (body.contentType as string | undefined) || defaultContentType(pathname)
      if (options.ensure) ensureBlob({ size, contentType: given } as BlobObject, options.ensure)
      let contentType: string
      try {
        contentType = checkContentType(given)
      } catch (error) {
        throw createError({ status: 400, message: (error as Error).message })
      }
      const uploadId = await backend.multipart.create(pathname, {
        contentType,
        customMetadata: checkMetadata(options.put?.customMetadata),
      })
      const token = await signToken(secret, {
        pathname,
        size,
        partSize,
        uploadId,
        expires: Date.now() + TOKEN_LIFETIME_MS,
      })
      return Response.json({ pathname: name, uploadId: token, partSize, ...(direct ? { direct: true } : {}) })
    }

    if (action === "abort") {
      const query = event.url.searchParams
      const upload = await readToken(secret, query.get("uploadId"), stored(query.get("pathname")))
      await backend.multipart.abort(upload.pathname, upload.uploadId)
      return new Response(null, { status: 204 })
    }

    if (action === "upload" && !direct) {
      const query = event.url.searchParams
      const upload = await readToken(secret, query.get("uploadId"), stored(query.get("pathname")))
      const partNumber = Number(query.get("partNumber"))
      if (!isPartNumber(partNumber) || partNumber > partCount(upload)) throw invalidUpload()
      const expected = partBytes(upload, partNumber)
      const bytes = (await readBodyBytes(event, { maxBodySize: expected })) ?? new Uint8Array(0)
      if (bytes.length !== expected) throw invalidUpload()
      const etag = await backend.multipart.uploadPart(upload.pathname, upload.uploadId, partNumber, bytes)
      return Response.json({ partNumber, etag })
    }

    const body = await readJson(event)
    const upload = await readToken(secret, body.uploadId, stored(body.pathname))

    if (action === "upload") {
      if (
        !isPartNumber(body.partNumber) ||
        body.partNumber > partCount(upload) ||
        body.size !== partBytes(upload, body.partNumber)
      )
        throw invalidUpload()
      const query = { partNumber: String(body.partNumber), uploadId: upload.uploadId }
      const url = await backend.presign(upload.pathname, { method: "PUT", expiresIn, contentLength: body.size, query })
      return Response.json({ partNumber: body.partNumber, url })
    }

    const parts = body.parts
    if (!Array.isArray(parts) || parts.length !== partCount(upload)) throw invalidUpload()
    const listed: BlobUploadedPart[] = []
    for (const [at, part] of parts.entries()) {
      if (!isObject(part) || part.partNumber !== at + 1 || typeof part.etag !== "string" || part.etag === "")
        throw invalidUpload()
      listed.push({ partNumber: at + 1, etag: part.etag })
    }
    return Response.json(await backend.multipart.complete(upload.pathname, upload.uploadId, listed))
  }
}
