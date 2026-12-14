import { DiagnosticError } from "../../shared/diagnostic-link.ts"
import { HAMUR_E2182 } from "../../shared/diagnostics/server/HAMUR_E2182.ts"
import { HAMUR_E2234 } from "../../shared/diagnostics/server/HAMUR_E2234.ts"
import { HAMUR_E2235 } from "../../shared/diagnostics/server/HAMUR_E2235.ts"
import { HAMUR_E2236 } from "../../shared/diagnostics/server/HAMUR_E2236.ts"
import { HAMUR_E2237 } from "../../shared/diagnostics/server/HAMUR_E2237.ts"

export interface S3Credentials {
  bucket: string
  /** Default `us-east-1`. */
  region?: string
  /** Default `https://s3.<region>.amazonaws.com`; R2, MinIO and other S3 APIs give their own. */
  endpoint?: string
  accessKeyId: string
  secretAccessKey: string
  sessionToken?: string
  /** `<bucket>.<endpoint host>/<key>` instead of `<endpoint>/<bucket>/<key>`. */
  virtualHostedStyle?: boolean
}

export interface S3Request {
  method: string
  /** The object key, `""` for the bucket itself. */
  key: string
  query?: Record<string, string>
  headers?: HeadersInit
  body?: BodyInit | null
}

export interface S3PresignRequest {
  key: string
  method: "GET" | "PUT"
  /** Seconds the URL stays valid, 1 to 604800 (S3's limit). */
  expiresIn: number
  /** Signed, so a `PUT` with another `Content-Type` is refused. */
  contentType?: string
  /** Signed, so a `PUT` of another size is refused. */
  contentLength?: number
  /** Added to the URL and signed, as `partNumber` and `uploadId` for an `UploadPart` URL. */
  query?: Record<string, string>
}

export interface SignV4Input {
  method: string
  url: URL
  headers: Headers
  payloadHash: string
  region: string
  service: string
  accessKeyId: string
  secretAccessKey: string
  date: Date
}

export const UNSIGNED_PAYLOAD = "UNSIGNED-PAYLOAD"

const encoder = new TextEncoder()

const toHex = (buffer: ArrayBuffer) =>
  Array.from(new Uint8Array(buffer), (byte) => byte.toString(16).padStart(2, "0")).join("")

export async function sha256Hex(data: string | Uint8Array): Promise<string> {
  const bytes = typeof data === "string" ? encoder.encode(data) : data
  return toHex(await crypto.subtle.digest("SHA-256", bytes as Uint8Array<ArrayBuffer>))
}

async function hmac(key: Uint8Array | ArrayBuffer, data: string): Promise<ArrayBuffer> {
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    key as Uint8Array<ArrayBuffer>,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  )
  return crypto.subtle.sign("HMAC", cryptoKey, encoder.encode(data))
}

/** RFC 3986 percent-encoding: every byte except `A-Z a-z 0-9 - . _ ~`. */
export function uriEncode(value: string): string {
  return encodeURIComponent(value).replace(/[!'()*]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`)
}

function canonicalQuery(search: string): string {
  return search
    .replace(/^\?/, "")
    .split("&")
    .filter(Boolean)
    .map((pair) => {
      const at = pair.indexOf("=")
      const name = at === -1 ? pair : pair.slice(0, at)
      const value = at === -1 ? "" : pair.slice(at + 1)
      return [uriEncode(decodeURIComponent(name)), uriEncode(decodeURIComponent(value))] as const
    })
    .sort(([a, x], [b, y]) => (a < b ? -1 : a > b ? 1 : x < y ? -1 : x > y ? 1 : 0))
    .map(([name, value]) => `${name}=${value}`)
    .join("&")
}

/**
 * AWS Signature Version 4 with header auth: sets `x-amz-date` on `headers` and returns the `Authorization` value. Every
 * header in `headers` and `host` is signed; the path is used as the URL has it (S3's rule: no second encoding).
 */
export async function signV4(input: SignV4Input): Promise<string> {
  const amzDate = amzDateOf(input.date)
  input.headers.set("x-amz-date", amzDate)
  const { scope, signedHeaders, signature } = await signCanonical({ ...input, amzDate })
  return `AWS4-HMAC-SHA256 Credential=${input.accessKeyId}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`
}

const amzDateOf = (date: Date) =>
  date
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}/, "")

function canonicalHeaders(url: URL, headers: Iterable<[string, string]>) {
  const entries = [["host", url.host], ...[...headers].filter(([name]) => name.toLowerCase() !== "host")]
    .map(([name, value]) => [name!.toLowerCase(), value!.trim().replace(/\s+/g, " ")] as const)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
  return { entries, signedHeaders: entries.map(([name]) => name).join(";") }
}

async function signCanonical(
  input: Omit<SignV4Input, "date" | "headers"> & { headers: Iterable<[string, string]>; amzDate: string },
) {
  const { method, url, payloadHash, region, service, amzDate } = input
  const day = amzDate.slice(0, 8)
  const { entries, signedHeaders } = canonicalHeaders(url, input.headers)
  const canonicalRequest = [
    method.toUpperCase(),
    url.pathname || "/",
    canonicalQuery(url.search),
    entries.map(([name, value]) => `${name}:${value}\n`).join(""),
    signedHeaders,
    payloadHash,
  ].join("\n")
  const scope = `${day}/${region}/${service}/aws4_request`
  const stringToSign = ["AWS4-HMAC-SHA256", amzDate, scope, await sha256Hex(canonicalRequest)].join("\n")
  let key = await hmac(encoder.encode(`AWS4${input.secretAccessKey}`), day)
  for (const part of [region, service, "aws4_request"]) key = await hmac(key, part)
  return { scope, signedHeaders, signature: toHex(await hmac(key, stringToSign)) }
}

/** The URL of an object (or of the bucket for `key` `""`), path-style unless `virtualHostedStyle`, with the query in canonical order. */
export function s3Url(options: S3Credentials, key: string, query: Record<string, string> = {}): URL {
  const segments = key.split("/")
  if (segments.some((segment) => segment === "." || segment === ".."))
    throw new DiagnosticError(HAMUR_E2182, { what: "S3 key", key })
  const url = new URL(options.endpoint || `https://s3.${options.region || "us-east-1"}.amazonaws.com`)
  const root = url.pathname.replace(/\/+$/, "")
  const path = key ? `/${segments.map(uriEncode).join("/")}` : ""
  if (options.virtualHostedStyle) {
    url.hostname = `${options.bucket}.${url.hostname}`
    url.pathname = `${root}${path}` || "/"
  } else {
    url.pathname = `${root}/${uriEncode(options.bucket)}${path}`
  }
  url.search = canonicalQuery(
    Object.entries(query)
      .map(([name, value]) => `${uriEncode(name)}=${uriEncode(value)}`)
      .join("&"),
  )
  url.hash = ""
  return url
}

async function payloadHash(body: BodyInit | null): Promise<string> {
  if (body === null) return sha256Hex("")
  if (typeof body === "string") return sha256Hex(body)
  if (body instanceof URLSearchParams) return sha256Hex(body.toString())
  if (body instanceof ArrayBuffer) return sha256Hex(new Uint8Array(body))
  if (ArrayBuffer.isView(body)) return sha256Hex(new Uint8Array(body.buffer, body.byteOffset, body.byteLength))
  return UNSIGNED_PAYLOAD
}

/**
 * A `Request` for an S3 API signed with SigV4 (header auth), ready for `fetch`. A string or byte body is hashed into
 * `x-amz-content-sha256`; a stream, `Blob` or `FormData` body is sent as `UNSIGNED-PAYLOAD`, and a stream needs a
 * `content-length` header. Web Crypto only, so it runs on every preset.
 */
export async function signS3Request(options: S3Credentials, request: S3Request): Promise<Request> {
  const url = s3Url(options, request.key, request.query)
  const headers = new Headers(request.headers)
  const body = request.body ?? null
  if (body instanceof ReadableStream && !headers.has("content-length")) {
    throw new DiagnosticError(HAMUR_E2234, { method: request.method.toUpperCase(), key: request.key })
  }
  const hash = await payloadHash(body)
  headers.set("x-amz-content-sha256", hash)
  if (options.sessionToken) headers.set("x-amz-security-token", options.sessionToken)
  const method = request.method.toUpperCase()
  const authorization = await signV4({
    method,
    url,
    headers,
    payloadHash: hash,
    region: options.region || "us-east-1",
    service: "s3",
    accessKeyId: options.accessKeyId,
    secretAccessKey: options.secretAccessKey,
    date: new Date(),
  })
  headers.set("authorization", authorization)
  return new Request(url, {
    method,
    headers,
    body,
    ...(body instanceof ReadableStream ? { duplex: "half" } : {}),
  } as RequestInit)
}

const MAX_EXPIRES_IN = 604800

/**
 * A presigned S3 URL (SigV4 query auth, `UNSIGNED-PAYLOAD`) for one `GET` or `PUT` of `key`, valid `expiresIn` seconds.
 * `host` is signed, and `content-type` and `content-length` when given, so the client must send those values. Web Crypto
 * only, so it runs on every preset.
 */
export async function presignS3(options: S3Credentials, request: S3PresignRequest): Promise<string> {
  const { expiresIn, contentLength } = request
  if (!Number.isInteger(expiresIn) || expiresIn < 1 || expiresIn > MAX_EXPIRES_IN) {
    throw new DiagnosticError(HAMUR_E2235, { max: MAX_EXPIRES_IN, got: expiresIn })
  }
  if (contentLength !== undefined && !(Number.isSafeInteger(contentLength) && contentLength >= 0)) {
    throw new DiagnosticError(HAMUR_E2236, { got: contentLength })
  }
  const reserved = Object.keys(request.query ?? {}).find((name) => /^x-amz-/i.test(name))
  if (reserved !== undefined) throw new DiagnosticError(HAMUR_E2237, { name: reserved })
  const headers: [string, string][] = []
  if (request.contentType !== undefined) headers.push(["content-type", request.contentType])
  if (contentLength !== undefined) headers.push(["content-length", String(contentLength)])
  const region = options.region || "us-east-1"
  const amzDate = amzDateOf(new Date())
  const url = s3Url(options, request.key, {
    ...request.query,
    "X-Amz-Algorithm": "AWS4-HMAC-SHA256",
    "X-Amz-Credential": `${options.accessKeyId}/${amzDate.slice(0, 8)}/${region}/s3/aws4_request`,
    "X-Amz-Date": amzDate,
    "X-Amz-Expires": String(expiresIn),
    "X-Amz-SignedHeaders": canonicalHeaders(s3Url(options, request.key), headers).signedHeaders,
    ...(options.sessionToken ? { "X-Amz-Security-Token": options.sessionToken } : {}),
  })
  const { signature } = await signCanonical({
    method: request.method,
    url,
    headers,
    payloadHash: UNSIGNED_PAYLOAD,
    region,
    service: "s3",
    accessKeyId: options.accessKeyId,
    secretAccessKey: options.secretAccessKey,
    amzDate,
  })
  return `${url.href}&X-Amz-Signature=${signature}`
}
