import { createHmac } from "node:crypto"

export const FAKE_AZURE_ACCOUNT = "devaccount"
export const FAKE_AZURE_CONTAINER = "hamur"
export const FAKE_AZURE_KEY = Buffer.from("hamur-azure-blob-fake-account-key").toString("base64")
export const FAKE_AZURE_SAS =
  "sv=2023-11-03&ss=b&srt=sco&sp=rwdlc&se=2099-01-01T00%3A00%3A00Z&sig=c2lnbmF0dXJl%2B%2Fa%3D"

interface Stored {
  bytes: Uint8Array
  modified: Date
  etag: string
}

const xml = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")

/**
 * Azure's Shared Key check, written apart from `azure-shared-key.ts`: the string-to-sign is rebuilt from the raw request
 * line and the headers as they arrived, per "Authorize with Shared Key" (Blob, version 2015-02-21 and later), and the
 * HMAC is compared. Returns the reason a request fails, or `undefined` when its signature is right.
 */
function sharedKeyProblem(request: Request, url: URL, accountName: string, accountKey: string): string | undefined {
  const auth = /^SharedKey ([^:]+):([A-Za-z0-9+/]+=*)$/.exec(request.headers.get("authorization") ?? "")
  if (!auth) return "no SharedKey authorization"
  if (auth[1] !== accountName) return "unknown account"
  const header = (name: string) => request.headers.get(name) ?? ""
  const length = header("content-length") === "0" ? "" : header("content-length")
  const msHeaders = [...request.headers.keys()].filter((name) => name.startsWith("x-ms-")).sort()
  const canonicalHeaders = msHeaders.map((name) => `${name}:${header(name).replace(/\s+/g, " ").trim()}\n`).join("")
  const grouped: Record<string, string[]> = {}
  for (const pair of url.search.slice(1).split("&").filter(Boolean)) {
    const at = pair.indexOf("=")
    const decode = (text: string) => decodeURIComponent(text.replace(/\+/g, "%20"))
    const name = decode(at === -1 ? pair : pair.slice(0, at)).toLowerCase()
    ;(grouped[name] ??= []).push(decode(at === -1 ? "" : pair.slice(at + 1)))
  }
  const canonicalQuery = Object.keys(grouped)
    .sort()
    .map((name) => `\n${name}:${grouped[name]!.sort().join(",")}`)
    .join("")
  const toSign = [
    request.method,
    header("content-encoding"),
    header("content-language"),
    length,
    header("content-md5"),
    header("content-type"),
    request.headers.has("x-ms-date") ? "" : header("date"),
    header("if-modified-since"),
    header("if-match"),
    header("if-none-match"),
    header("if-unmodified-since"),
    header("range"),
    `${canonicalHeaders}/${accountName}${url.pathname}${canonicalQuery}`,
  ].join("\n")
  const expected = createHmac("sha256", Buffer.from(accountKey, "base64")).update(toSign, "utf8").digest("base64")
  return expected === auth[2]
    ? undefined
    : "the MAC signature found in the HTTP request does not match the signature computed from the string-to-sign"
}

/**
 * The Blob REST API on one `Bun.serve`, path-style like Azurite (`/<account>/<container>/<blob>`, so the account name is in the
 * signed resource twice): Put Blob, Get Blob (with `Range` or `x-ms-range`), Delete Blob and List Blobs (`restype=container&comp=list`,
 * `prefix`, `marker`, `maxresults`, `NextMarker`; `pageSize` caps a page). A request is authorized by Shared Key (checked as Azure
 * does) or, when `sas` is set, by exactly that SAS query. A request without `x-ms-version`, with an `x-ms-date` more than 15 minutes
 * off, or a Put Blob without `x-ms-blob-type: BlockBlob` is refused.
 */
export function fakeAzureBlob(options: { pageSize?: number; sas?: boolean } = {}) {
  const blobs = new Map<string, Stored>()
  const counts = { puts: 0, deletes: 0, lists: 0, gets: 0 }
  const requests: Array<{ method: string; path: string; headers: Record<string, string> }> = []
  const failing: number[] = []
  const pageSize = options.pageSize ?? 5000
  const refuse = (status: number, code: string, message: string) =>
    new Response(
      `<?xml version="1.0" encoding="utf-8"?><Error><Code>${code}</Code><Message>${message}\nRequestId:00000000-0000-0000-0000-000000000000\nTime:2026-11-03T00:00:00.0000000Z</Message></Error>`,
      {
        status,
        headers: { "x-ms-error-code": code, "content-type": "application/xml" },
      },
    )
  const server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    async fetch(request) {
      const url = new URL(request.url)
      const body = new Uint8Array(await request.arrayBuffer())
      requests.push({
        method: request.method,
        path: `${url.pathname}${url.search}`,
        headers: Object.fromEntries(request.headers),
      })
      const injected = failing.shift()
      if (injected) return refuse(injected, "ServerBusy", "The server is busy.")
      if (options.sas) {
        const own = new Set(["restype", "comp", "prefix", "marker", "maxresults"])
        const given = [...url.searchParams]
          .filter(([name]) => !own.has(name))
          .map(([name, value]) => `${name}=${value}`)
          .sort()
        const expected = [...new URLSearchParams(FAKE_AZURE_SAS)].map(([name, value]) => `${name}=${value}`).sort()
        if (given.join("&") !== expected.join("&")) {
          return refuse(
            403,
            "AuthenticationFailed",
            "Server failed to authenticate the request. Make sure the value of Authorization header is formed correctly including the signature.",
          )
        }
        if (request.headers.has("authorization"))
          return refuse(400, "MultipleAuthenticationSchemes", "A SAS request must not carry an Authorization header.")
      } else {
        const problem = sharedKeyProblem(request, url, FAKE_AZURE_ACCOUNT, FAKE_AZURE_KEY)
        if (problem) return refuse(403, "AuthenticationFailed", `Server failed to authenticate the request. ${problem}`)
        const date = Date.parse(request.headers.get("x-ms-date") ?? "")
        if (Number.isNaN(date) || Math.abs(Date.now() - date) > 15 * 60_000)
          return refuse(
            403,
            "AuthenticationFailed",
            "The x-ms-date header is not within 15 minutes of the server time.",
          )
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(request.headers.get("x-ms-version") ?? ""))
        return refuse(
          400,
          "MissingRequiredHeader",
          "An HTTP header that's mandatory for this request is not specified.",
        )
      const [, account, container, ...rest] = url.pathname.split("/")
      if (account !== FAKE_AZURE_ACCOUNT)
        return refuse(404, "ResourceNotFound", "The specified resource does not exist.")
      if (container !== FAKE_AZURE_CONTAINER)
        return refuse(404, "ContainerNotFound", "The specified container does not exist.")
      const name = decodeURIComponent(rest.join("/"))

      if (name === "") {
        if (
          request.method !== "GET" ||
          url.searchParams.get("restype") !== "container" ||
          url.searchParams.get("comp") !== "list"
        )
          return refuse(
            400,
            "InvalidQueryParameterValue",
            "Value for one of the query parameters specified in the request URI is invalid.",
          )
        counts.lists++
        const prefix = url.searchParams.get("prefix") ?? ""
        const marker = url.searchParams.get("marker")
        const after = marker === null ? "" : Buffer.from(/^2!\d+!(.*)$/.exec(marker)?.[1] ?? "", "base64").toString()
        const limit = Math.min(Number(url.searchParams.get("maxresults") ?? 5000), pageSize)
        const names = [...blobs.keys()]
          .filter((key) => key.startsWith(prefix) && (marker === null || key > after))
          .sort((a, b) => Buffer.compare(Buffer.from(a), Buffer.from(b)))
        const page = names.slice(0, limit)
        const next =
          names.length > limit ? `2!${page.at(-1)!.length + 8}!${Buffer.from(page.at(-1)!).toString("base64")}` : ""
        const items = page.map((key) => {
          const stored = blobs.get(key)!
          return `<Blob><Name>${xml(key)}</Name><Properties><Last-Modified>${stored.modified.toUTCString()}</Last-Modified><Etag>${stored.etag}</Etag><Content-Length>${stored.bytes.length}</Content-Length><BlobType>BlockBlob</BlobType></Properties></Blob>`
        })
        return new Response(
          `<?xml version="1.0" encoding="utf-8"?><EnumerationResults ServiceEndpoint="${url.origin}/${FAKE_AZURE_ACCOUNT}/" ContainerName="${FAKE_AZURE_CONTAINER}"><Prefix>${xml(prefix)}</Prefix><MaxResults>${limit}</MaxResults><Blobs>${items.join("")}</Blobs><NextMarker>${next}</NextMarker></EnumerationResults>`,
          { headers: { "content-type": "application/xml" } },
        )
      }

      switch (request.method) {
        case "PUT": {
          if (request.headers.get("x-ms-blob-type") !== "BlockBlob")
            return refuse(400, "MissingRequiredHeader", "x-ms-blob-type is required.")
          counts.puts++
          const etag = `"0x${(blobs.size + counts.puts).toString(16).toUpperCase()}"`
          blobs.set(name, { bytes: body, modified: new Date(Math.floor(Date.now() / 1000) * 1000), etag })
          return new Response(null, { status: 201, headers: { etag } })
        }
        case "GET": {
          counts.gets++
          const stored = blobs.get(name)
          if (!stored) return refuse(404, "BlobNotFound", "The specified blob does not exist.")
          const common = {
            "last-modified": stored.modified.toUTCString(),
            etag: stored.etag,
            "x-ms-blob-type": "BlockBlob",
          }
          const range = /^bytes=(\d+)-(\d+)$/.exec(
            request.headers.get("x-ms-range") ?? request.headers.get("range") ?? "",
          )
          if (!range) return new Response(stored.bytes.slice(), { headers: common })
          const start = Number(range[1])
          if (start >= stored.bytes.length)
            return refuse(416, "InvalidRange", "The range specified is invalid for the current size of the resource.")
          const end = Math.min(Number(range[2]), stored.bytes.length - 1)
          return new Response(stored.bytes.slice(start, end + 1), {
            status: 206,
            headers: { ...common, "content-range": `bytes ${start}-${end}/${stored.bytes.length}` },
          })
        }
        case "DELETE": {
          if (!blobs.has(name)) return refuse(404, "BlobNotFound", "The specified blob does not exist.")
          counts.deletes++
          blobs.delete(name)
          return new Response(null, { status: 202 })
        }
      }
      return refuse(405, "UnsupportedHttpVerb", "The resource doesn't support the specified HTTP verb.")
    },
  })
  return {
    endpoint: `http://127.0.0.1:${server.port}/${FAKE_AZURE_ACCOUNT}`,
    blobs,
    counts,
    requests,
    fail: (status: number, times = 1) => void failing.push(...Array.from({ length: times }, () => status)),
    stop: () => server.stop(true),
  }
}
