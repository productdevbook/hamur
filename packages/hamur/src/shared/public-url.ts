import { fill } from "./diagnostics/row.ts"
import { HAMUR_E2120 } from "./diagnostics/server/HAMUR_E2120.ts"
import { HAMUR_E2121 } from "./diagnostics/server/HAMUR_E2121.ts"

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

/** Whether the CSP source list `sources` lets a request reach `origin`: `*`, the origin itself or its scheme. */
export function sourcesAllow(sources: readonly string[], origin: string): boolean {
  const { protocol } = new URL(origin)
  return sources.some((source) => source === "*" || source === protocol || source.replace(/\/+$/, "") === origin)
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
  fill(HAMUR_E2120.code, HAMUR_E2120.message, { name, value: JSON.stringify(value) })

export const cdnURLError = (name: string, value: unknown): string =>
  fill(HAMUR_E2121.code, HAMUR_E2121.message, { name, value: JSON.stringify(value) })

/** `HAMUR_APP_BASE_URL` as a base URL path ending in `/`, or `undefined` when it is not an absolute path. */
export function basePathOf(value: string): string | undefined {
  if (!value.startsWith("/") || value.startsWith("//") || /[?#\\]/.test(value)) return undefined
  const trimmed = value.replace(/^\/+|\/+$/g, "")
  return trimmed ? `/${trimmed}/` : "/"
}

/** The prefix of every URL under `buildAssetsDir`: `<cdnURL || baseURL>` without its trailing `/`, then `buildAssetsDir` ending in `/`. */
export function publicPathOf(prefix: string, buildAssetsDir: string): string {
  const dir = buildAssetsDir.replace(/^\/*/, "").replace(/\/*$/, "")
  return `${prefix.replace(/\/*$/, "")}/${dir ? `${dir}/` : ""}`
}
