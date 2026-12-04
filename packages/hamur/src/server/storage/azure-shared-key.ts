const encoder = new TextEncoder()

export interface AzureSharedKeyRequest {
  method: string
  url: URL
  headers: Headers
  accountName: string
}

const STANDARD_HEADERS = [
  "content-encoding",
  "content-language",
  "content-length",
  "content-md5",
  "content-type",
  "date",
  "if-modified-since",
  "if-match",
  "if-none-match",
  "if-unmodified-since",
  "range",
]

const order = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)

function canonicalizedHeaders(headers: Headers): string {
  return [...headers]
    .map(([name, value]) => [name.toLowerCase(), value.replace(/\s+/g, " ").trim()] as const)
    .filter(([name]) => name.startsWith("x-ms-"))
    .sort(([a], [b]) => order(a, b))
    .map(([name, value]) => `${name}:${value}\n`)
    .join("")
}

function canonicalizedResource(url: URL, accountName: string): string {
  const values = new Map<string, string[]>()
  for (const [name, value] of url.searchParams) {
    const key = name.toLowerCase()
    values.set(key, [...(values.get(key) ?? []), value])
  }
  const query = [...values]
    .sort(([a], [b]) => order(a, b))
    .map(([name, list]) => `\n${name}:${list.sort(order).join(",")}`)
  return `/${accountName}${url.pathname}${query.join("")}`
}

/** The Shared Key string-to-sign of Blob service version 2015-02-21 and later: a zero `Content-Length` is signed as empty, and `x-ms-date` stands in for `Date`. */
export function azureStringToSign({ method, url, headers, accountName }: AzureSharedKeyRequest): string {
  const standard = STANDARD_HEADERS.map((name) => {
    const value = headers.get(name) ?? ""
    return name === "content-length" && value === "0" ? "" : value
  })
  return `${[method.toUpperCase(), ...standard].join("\n")}\n${canonicalizedHeaders(headers)}${canonicalizedResource(url, accountName)}`
}

function fromBase64(text: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(atob(text), (char) => char.charCodeAt(0))
}

/** The value of the `Authorization` header: `SharedKey <account>:<base64 HMAC-SHA256 of the string-to-sign>`. */
export async function azureAuthorization(request: AzureSharedKeyRequest, accountKey: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", fromBase64(accountKey), { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
  ])
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(azureStringToSign(request)))
  return `SharedKey ${request.accountName}:${btoa(String.fromCharCode(...new Uint8Array(signature)))}`
}
