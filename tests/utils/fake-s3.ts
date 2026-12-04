import { createHash, createHmac } from "node:crypto"

const xml = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")

const rfc3986 = (text: string) =>
  encodeURIComponent(text).replace(/[!'()*]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`)
const sha256 = (data: string | Uint8Array) => createHash("sha256").update(data).digest("hex")
const md5 = (data: Uint8Array) => createHash("md5").update(data).digest("hex")

/**
 * The fake's own SigV4 check (S3 header auth), written apart from `sigv4.ts` so the `Bun.S3Client` lane validates it:
 * the reason a request fails, or `undefined` when its signature is right for `accessKeyId`/`secret`.
 */
function sigV4Problem(
  request: Request,
  url: URL,
  body: Uint8Array,
  accessKeyId: string,
  secret: string,
): string | undefined {
  const auth =
    /^AWS4-HMAC-SHA256 Credential=([^/]+)\/(\d{8})\/([^/]+)\/s3\/aws4_request, ?SignedHeaders=([a-z0-9;-]+), ?Signature=([0-9a-f]{64})$/.exec(
      request.headers.get("authorization") ?? "",
    )
  if (!auth) return "no SigV4 header auth"
  const [, key, day, region, signedHeaders, signature] = auth as unknown as string[]
  if (key !== accessKeyId) return "unknown access key"
  const signed = signedHeaders!.split(";")
  for (const name of [
    "host",
    "x-amz-date",
    "x-amz-content-sha256",
    ...(request.headers.has("x-amz-security-token") ? ["x-amz-security-token"] : []),
  ]) {
    if (!signed.includes(name)) return `${name} is not signed`
  }
  for (const [name] of request.headers)
    if (name.startsWith("x-amz-meta-") && !signed.includes(name)) return `${name} is not signed`
  const amzDate = request.headers.get("x-amz-date") ?? ""
  if (amzDate.slice(0, 8) !== day) return "x-amz-date is not the credential day"
  const payload = request.headers.get("x-amz-content-sha256")!
  if (payload !== "UNSIGNED-PAYLOAD" && payload !== sha256(body)) return "x-amz-content-sha256 is not the body's hash"
  return signatureProblem(
    request,
    canonicalUriOf(url.pathname),
    canonicalQueryOf(url.search),
    signed,
    payload,
    amzDate,
    day!,
    region!,
    secret,
    signature!,
  )
}

/** S3's canonical URI: each `/`-separated segment decoded, then RFC 3986 encoded once, whatever the client sent. */
function canonicalUriOf(pathname: string): string {
  return pathname
    .split("/")
    .map((segment) => rfc3986(decodeURIComponent(segment)))
    .join("/")
}

/** S3's canonical query: names and values decoded, RFC 3986 encoded, sorted by name, then by value. */
function canonicalQueryOf(search: string, without?: string): string {
  const order = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)
  return search
    .slice(1)
    .split("&")
    .filter(Boolean)
    .map((pair) => pair.split("=") as [string, string?])
    .filter(([name]) => decodeURIComponent(name) !== without)
    .map(([name, value = ""]) => [rfc3986(decodeURIComponent(name)), rfc3986(decodeURIComponent(value))] as const)
    .sort(([a, x], [b, y]) => order(a, b) || order(x, y))
    .map(([name, value]) => `${name}=${value}`)
    .join("&")
}

function signatureProblem(
  request: Request,
  path: string,
  query: string,
  signed: string[],
  payload: string,
  amzDate: string,
  day: string,
  region: string,
  secret: string,
  signature: string,
): string | undefined {
  const headers = signed
    .map((name) => `${name}:${(request.headers.get(name) ?? "").trim().replace(/\s+/g, " ")}\n`)
    .join("")
  const canonical = [request.method, path, query, headers, signed.join(";"), payload].join("\n")
  const scope = `${day}/${region}/s3/aws4_request`
  const toSign = ["AWS4-HMAC-SHA256", amzDate, scope, sha256(canonical)].join("\n")
  let signing: Buffer = createHmac("sha256", `AWS4${secret}`).update(day).digest()
  for (const part of [region, "s3", "aws4_request"]) signing = createHmac("sha256", signing).update(part).digest()
  return createHmac("sha256", signing).update(toSign).digest("hex") === signature
    ? undefined
    : "signature does not match"
}

/**
 * The fake's check of a presigned URL (S3 query auth): the reason it fails, `"expired"` once `X-Amz-Date` plus `X-Amz-Expires`
 * is before `now`, or `undefined` when the signature is right. Every signed header must be sent with the signed value.
 */
function presignedProblem(
  request: Request,
  url: URL,
  accessKeyId: string,
  secret: string,
  now: number,
): string | undefined {
  const params = url.searchParams
  if (params.get("X-Amz-Algorithm") !== "AWS4-HMAC-SHA256") return "X-Amz-Algorithm is not AWS4-HMAC-SHA256"
  const credential = /^([^/]+)\/(\d{8})\/([^/]+)\/s3\/aws4_request$/.exec(params.get("X-Amz-Credential") ?? "")
  if (!credential) return "X-Amz-Credential is malformed"
  const [, key, day, region] = credential as unknown as string[]
  if (key !== accessKeyId) return "unknown access key"
  const amzDate = params.get("X-Amz-Date") ?? ""
  const date = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/.exec(amzDate)
  if (!date || amzDate.slice(0, 8) !== day) return "X-Amz-Date is not the credential day"
  const expires = Number(params.get("X-Amz-Expires"))
  if (!Number.isInteger(expires) || expires < 1 || expires > 604800) return "X-Amz-Expires must be 1 to 604800"
  const signed = (params.get("X-Amz-SignedHeaders") ?? "").split(";")
  if (!signed.includes("host")) return "host is not signed"
  for (const [name] of request.headers)
    if (name.startsWith("x-amz-meta-") && !signed.includes(name)) return `${name} is not signed`
  const signature = params.get("X-Amz-Signature") ?? ""
  if (!/^[0-9a-f]{64}$/.test(signature)) return "X-Amz-Signature is malformed"
  const problem = signatureProblem(
    request,
    canonicalUriOf(url.pathname),
    canonicalQueryOf(url.search, "X-Amz-Signature"),
    signed,
    "UNSIGNED-PAYLOAD",
    amzDate,
    day!,
    region!,
    secret,
    signature,
  )
  if (problem) return problem
  const signedAt = Date.UTC(
    Number(date[1]),
    Number(date[2]) - 1,
    Number(date[3]),
    Number(date[4]),
    Number(date[5]),
    Number(date[6]),
  )
  return now > signedAt + expires * 1000 ? "expired" : undefined
}

/** What the fake keeps beside an object's bytes: the headers S3 stores with it. */
export interface FakeS3Meta {
  contentType: string
  etag: string
  lastModified: Date
  metadata: Record<string, string>
}

/** The headers a PUT or CreateMultipartUpload stores with the object. */
function storedHeaders(request: Request): Omit<FakeS3Meta, "etag" | "lastModified"> {
  const metadata: Record<string, string> = {}
  for (const [name, value] of request.headers)
    if (name.startsWith("x-amz-meta-")) metadata[name.slice("x-amz-meta-".length)] = value
  return { contentType: request.headers.get("content-type") ?? "binary/octet-stream", metadata }
}

/**
 * A path-style S3 endpoint for bucket `test` (access key `k`, secret `s`): GET (with one `Range` and `If-Match`), PUT, HEAD, DELETE,
 * ListObjectsV2 with at most `pageSize` entries per page (default 2; fewer with `max-keys`), `delimiter` and continuation tokens holding `/`,
 * `+` and `=`, and the multipart steps (`?uploads`, `?partNumber&uploadId`, `?uploadId`), each part's size kept in `parts`;
 * `CompleteMultipartUpload` refuses parts out of order (InvalidPartOrder) and a part not stored with the listed ETag (InvalidPart).
 * Objects keep their `Content-Type`, an MD5 `ETag`, `Last-Modified` and `x-amz-meta-*`. Every request's SigV4 signature is
 * recomputed and a wrong one refused 403 SignatureDoesNotMatch, a presigned URL's (query auth) too, and a presigned URL past its
 * `X-Amz-Expires` at `control.now()` is refused 403 AccessDenied; `control.deny` answers every request with S3's AccessDenied error.
 */
export function fakeS3({ pageSize = 2 }: { pageSize?: number } = {}) {
  const objects = new Map<string, Uint8Array>()
  const meta = new Map<string, FakeS3Meta>()
  const uploads = new Map<
    string,
    { key: string; headers: Omit<FakeS3Meta, "etag" | "lastModified">; parts: Map<number, Uint8Array> }
  >()
  const parts: number[] = []
  const counts = { deletes: 0 }
  const seen: string[] = []
  const control = { deny: false, now: () => Date.now() }
  const error = (status: number, code: string, message: string) =>
    new Response(
      `<?xml version="1.0" encoding="UTF-8"?><Error><Code>${code}</Code><Message>${xml(message)}</Message></Error>`,
      { status, headers: { "content-type": "application/xml" } },
    )
  const objectHeaders = (key: string, size: number) => {
    const own = meta.get(key)!
    return {
      "content-type": own.contentType,
      "content-length": String(size),
      etag: own.etag,
      "last-modified": own.lastModified.toUTCString(),
      ...Object.fromEntries(Object.entries(own.metadata).map(([name, value]) => [`x-amz-meta-${name}`, value])),
    }
  }
  const server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    async fetch(request) {
      const url = new URL(request.url)
      seen.push(`${request.method} ${url.pathname}${url.search}`)
      const body = new Uint8Array(await request.arrayBuffer())
      const presigned = url.searchParams.has("X-Amz-Signature")
      const problem = presigned
        ? presignedProblem(request, url, "k", "s", control.now())
        : sigV4Problem(request, url, body, "k", "s")
      if (problem === "expired") return error(403, "AccessDenied", "Request has expired")
      if (problem) return error(403, "SignatureDoesNotMatch", problem)
      if (presigned)
        for (const name of [...url.searchParams.keys()]) if (name.startsWith("X-Amz-")) url.searchParams.delete(name)
      if (control.deny) return error(403, "AccessDenied", "Access Denied")
      const [, bucket, ...rest] = url.pathname.split("/")
      if (bucket !== "test") return new Response("no bucket", { status: 404 })
      const key = rest.map(decodeURIComponent).join("/")
      const query = url.searchParams
      if (!key && query.get("list-type") === "2") {
        const prefix = query.get("prefix") ?? ""
        const delimiter = query.get("delimiter")
        const entries = new Map<string, boolean>()
        for (const name of [...objects.keys()].filter((item) => item.startsWith(prefix))) {
          const at = delimiter ? name.indexOf(delimiter, prefix.length) : -1
          entries.set(at === -1 ? name : name.slice(0, at + delimiter!.length), at !== -1)
        }
        const sorted = [...entries.keys()].sort()
        const token = query.get("continuation-token")
        const start = token === null ? 0 : Number(/^p\/(\d+)\+x==$/.exec(token)?.[1] ?? Number.NaN)
        if (Number.isNaN(start)) return error(400, "InvalidArgument", "The continuation token provided is incorrect")
        const size = Math.min(pageSize, Number(query.get("max-keys") ?? 1000))
        const page = sorted.slice(start, start + size)
        const truncated = start + size < sorted.length
        const name = (text: string) =>
          query.get("encoding-type") === "url" ? encodeURIComponent(text).replace(/%20/g, "+") : xml(text)
        const contents = page
          .filter((item) => !entries.get(item))
          .map(
            (item) =>
              `<Contents><Key>${name(item)}</Key><Size>${objects.get(item)!.length}</Size><ETag>${xml(meta.get(item)!.etag)}</ETag><LastModified>${meta.get(item)!.lastModified.toISOString()}</LastModified></Contents>`,
          )
          .join("")
        const common = page
          .filter((item) => entries.get(item))
          .map((item) => `<CommonPrefixes><Prefix>${name(item)}</Prefix></CommonPrefixes>`)
          .join("")
        const listing = `<?xml version="1.0" encoding="UTF-8"?><ListBucketResult><Name>test</Name><Prefix>${name(prefix)}</Prefix><KeyCount>${page.length}</KeyCount><MaxKeys>${size}</MaxKeys><IsTruncated>${truncated}</IsTruncated>${truncated ? `<NextContinuationToken>p/${start + size}+x==</NextContinuationToken>` : ""}${contents}${common}</ListBucketResult>`
        return new Response(listing, { headers: { "content-type": "application/xml" } })
      }
      const missing = () => error(404, "NoSuchKey", "The specified key does not exist.")
      const uploadId = query.get("uploadId")
      if (request.method === "POST" && query.has("uploads")) {
        const id = `u${uploads.size + 1}/+=`
        uploads.set(id, { key, headers: storedHeaders(request), parts: new Map() })
        return new Response(
          `<?xml version="1.0" encoding="UTF-8"?><InitiateMultipartUploadResult><Bucket>test</Bucket><Key>${xml(key)}</Key><UploadId>${xml(id)}</UploadId></InitiateMultipartUploadResult>`,
        )
      }
      if (uploadId !== null) {
        const upload = uploads.get(uploadId)
        if (!upload || upload.key !== key) return error(404, "NoSuchUpload", "The specified upload does not exist.")
        if (request.method === "PUT") {
          upload.parts.set(Number(query.get("partNumber")), body)
          parts.push(body.length)
          return new Response(null, { headers: { etag: `"${md5(body)}"` } })
        }
        if (request.method === "DELETE") {
          uploads.delete(uploadId)
          return new Response(null, { status: 204 })
        }
        const listed = [
          ...new TextDecoder().decode(body).matchAll(/<PartNumber>(\d+)<\/PartNumber><ETag>([^<]*)<\/ETag>/g),
        ].map((match) => ({ number: Number(match[1]), etag: match[2]!.replace(/&quot;/g, '"') }))
        if (listed.length === 0 || listed.some(({ number }, at) => at > 0 && number <= listed[at - 1]!.number))
          return error(400, "InvalidPartOrder", "The list of parts was not in ascending order.")
        if (
          listed.some(({ number, etag }) => !upload.parts.has(number) || `"${md5(upload.parts.get(number)!)}"` !== etag)
        ) {
          return error(400, "InvalidPart", "One or more of the specified parts could not be found.")
        }
        const chunks = listed.map(({ number }) => upload.parts.get(number)!)
        const bytes = new Uint8Array(chunks.reduce((total, chunk) => total + chunk.length, 0))
        let at = 0
        for (const chunk of chunks) {
          bytes.set(chunk, at)
          at += chunk.length
        }
        objects.set(key, bytes)
        meta.set(key, {
          ...upload.headers,
          etag: `"${md5(bytes)}-${chunks.length}"`,
          lastModified: new Date(Math.floor(Date.now() / 1000) * 1000),
        })
        uploads.delete(uploadId)
        return new Response(
          `<?xml version="1.0" encoding="UTF-8"?><CompleteMultipartUploadResult><Key>${xml(key)}</Key><ETag>${xml(meta.get(key)!.etag)}</ETag></CompleteMultipartUploadResult>`,
        )
      }
      switch (request.method) {
        case "PUT": {
          objects.set(key, body)
          const etag = `"${md5(body)}"`
          meta.set(key, {
            ...storedHeaders(request),
            etag,
            lastModified: new Date(Math.floor(Date.now() / 1000) * 1000),
          })
          return new Response(null, { status: 200, headers: { etag } })
        }
        case "GET":
        case "HEAD": {
          const object = objects.get(key)
          if (!object) return request.method === "HEAD" ? new Response(null, { status: 404 }) : missing()
          const ifMatch = request.headers.get("if-match")
          if (ifMatch !== null && ifMatch !== meta.get(key)!.etag)
            return error(412, "PreconditionFailed", "At least one of the pre-conditions you specified did not hold")
          const range = request.method === "GET" ? /^bytes=(\d+)-(\d+)$/.exec(request.headers.get("range") ?? "") : null
          if (range) {
            const part = object.subarray(Number(range[1]), Number(range[2]) + 1)
            return new Response(part as Uint8Array<ArrayBuffer>, {
              status: 206,
              headers: {
                ...objectHeaders(key, part.length),
                "content-range": `bytes ${range[1]}-${Number(range[1]) + part.length - 1}/${object.length}`,
              },
            })
          }
          return new Response(request.method === "HEAD" ? null : (object as Uint8Array<ArrayBuffer>), {
            headers: objectHeaders(key, object.length),
          })
        }
        case "DELETE":
          counts.deletes++
          objects.delete(key)
          meta.delete(key)
          return new Response(null, { status: 204 })
      }
      return new Response("bad method", { status: 405 })
    },
  })
  return {
    endpoint: `http://127.0.0.1:${server.port}`,
    objects,
    meta,
    parts,
    uploads,
    counts,
    seen,
    control,
    stop: () => server.stop(true),
  }
}
