/** `value` as a CDN URL ending in `/`, or `undefined` when it is not an absolute `http:`/`https:` URL without `?` or `#`. */
export function cdnURLOf(value: unknown): string | undefined {
  if (typeof value !== "string" || value.includes("?") || value.includes("#")) return undefined
  let url: URL
  try {
    url = new URL(value)
  } catch {
    return undefined
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return undefined
  return url.href.endsWith("/") ? url.href : `${url.href}/`
}

/** `url` with the scheme, host and port of `origin`; its path, query and hash stay, so a `//host` path is never read as a host. */
export function withOrigin(url: URL, origin: string): URL {
  const { protocol, host, port } = new URL(origin)
  url.protocol = protocol
  url.host = host
  url.port = port
  return url
}

export const originError = (name: string, value: unknown): string =>
  `${name} must be an origin such as "https://example.com" (got ${JSON.stringify(value)})`

export const cdnURLError = (name: string, value: unknown): string =>
  `${name} must be an absolute URL such as "https://cdn.example.com/" (got ${JSON.stringify(value)})`

/** `HAMUR_APP_BASE_URL` as a base URL path ending in `/`, or `undefined` when it is not an absolute path. */
export function basePathOf(value: string): string | undefined {
  if (!value.startsWith("/") || value.startsWith("//") || /[?#\\]/.test(value)) return undefined
  const trimmed = value.replace(/^\/+|\/+$/g, "")
  return trimmed ? `/${trimmed}/` : "/"
}

export const basePathError = (name: string, value: unknown): string =>
  `${name} must be a path such as "/docs/" (got ${JSON.stringify(value)})`

/** The prefix of every URL under `buildAssetsDir`: `<cdnURL || baseURL>` without its trailing `/`, then `buildAssetsDir` ending in `/`. */
export function publicPathOf(prefix: string, buildAssetsDir: string): string {
  const dir = buildAssetsDir.replace(/^\/*/, "").replace(/\/*$/, "")
  return `${prefix.replace(/\/*$/, "")}/${dir ? `${dir}/` : ""}`
}
