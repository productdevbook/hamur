import type { ImageFormat } from "../types.ts"
import { DiagnosticError } from "hamur/adapter"
import { HAMUR_E6015 } from "hamur/diagnostics/image/HAMUR_E6015"

/** The string option `key` of `image.providers.<provider>.options` without a trailing slash; `fallback` stands in when it is unset. */
export function option(provider: string, options: Record<string, unknown>, key: string, fallback?: string): string {
  const value = options[key] ?? fallback
  if (typeof value !== "string" || value === "") throw new DiagnosticError(HAMUR_E6015, { provider, key })
  return value.replace(/\/+$/, "")
}

/** `url` with `pairs` (`key=value`) after its query, if any. */
export function withQuery(url: string, pairs: string[]): string {
  return pairs.length ? `${url}${url.includes("?") ? "&" : "?"}${pairs.join("&")}` : url
}

/** A `background` modifier as six lower-case hex digits without `#`: `#FFF` is `ffffff`; another value is passed on as written. */
export function hex(color: string): string {
  const digits = color.replace(/^#/, "").toLowerCase()
  if (/^[0-9a-f]{3}$/.test(digits)) return [...digits].map((digit) => digit + digit).join("")
  return /^[0-9a-f]{6}$/.test(digits) ? digits : color
}

/** The name most services give an output format: `jpg` for `jpeg`. */
export const JPG: Record<ImageFormat, string> = { avif: "avif", webp: "webp", jpeg: "jpg", png: "png" }
