import type { ImageFormat } from "../types.ts"

/** The string option `key` of `image.providers.<provider>.options` without a trailing slash; `fallback` stands in when it is unset. */
export function option(provider: string, options: Record<string, unknown>, key: string, fallback?: string): string {
  const value = options[key] ?? fallback
  if (typeof value !== "string" || value === "")
    throw new Error(`image.providers.${provider}.options.${key} is required`)
  return value.replace(/\/+$/, "")
}

/** `url` with `pairs` (`key=value`) after its query, if any. */
export function withQuery(url: string, pairs: string[]): string {
  return pairs.length ? `${url}${url.includes("?") ? "&" : "?"}${pairs.join("&")}` : url
}

/** The name most services give an output format: `jpg` for `jpeg`. */
export const JPG: Record<ImageFormat, string> = { avif: "avif", webp: "webp", jpeg: "jpg", png: "png" }
