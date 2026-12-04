import type { CrossOrigin } from "../shared/csp.ts"
import { eventInternals, type HamurEvent } from "./event.ts"

/** The largest `Link` value Hamur writes. */
export const MAX_LINK_BYTES = 8192

export interface EarlyHintsOptions {
  /** One or more `Link` values, such as `</app.css>; rel=preload; as=style`. */
  link: string | string[]
}

export interface PreloadAssets {
  entry: string
  js: string[]
  css: string[]
  routeCss?: string[]
}

const UNSAFE = /[\s<>"\\\u0000-\u001f\u007f]/

/** The `Link` values for a page's stylesheets and module preloads; `bare` leaves out the modules, `inline` names the stylesheets the document writes itself. Later links past `MAX_LINK_BYTES` are dropped. */
export function preloadLinks(
  { entry, js, css, routeCss = [] }: PreloadAssets,
  bare: boolean,
  crossOrigin: CrossOrigin | false = false,
  inline?: Record<string, string>,
): string[] {
  const seen = new Set<string>(inline ? Object.keys(inline) : [])
  const once = (urls: string[]) => urls.filter((url) => url && !UNSAFE.test(url) && !seen.has(url) && seen.add(url))
  const credentials = crossOrigin === "use-credentials" ? "; crossorigin=use-credentials" : "; crossorigin"
  const links = [
    ...once([...css, ...routeCss]).map((url) => `<${url}>; rel=preload; as=style${crossOrigin ? credentials : ""}`),
    ...(bare ? [] : once([entry, ...js])).map((url) => `<${url}>; rel=modulepreload${credentials}`),
  ]
  return capLinks(links, 0)
}

/** The links that fit with `used` bytes of `Link` already written; each costs its length and a `, `. */
export function capLinks(links: string[], used: number): string[] {
  const kept: string[] = []
  let size = used
  for (const link of links) {
    const next = size + link.length + (size > 0 ? 2 : 0)
    if (next > MAX_LINK_BYTES) break
    size = next
    kept.push(link)
  }
  return kept
}

/** Appends `links` to the answer's `Link` header, within `MAX_LINK_BYTES`. */
export function appendLinks(headers: Headers, links: string[]): void {
  const current = headers.get("link")
  const fit = capLinks(links, current?.length ?? 0)
  if (fit.length) headers.set("link", current ? `${current}, ${fit.join(", ")}` : fit.join(", "))
}

/** Sends the `103` where the preset can (node); elsewhere nothing happens. */
export function sendEarlyHints(event: HamurEvent, links: string[]): void {
  const send = eventInternals(event).earlyHints
  const fit = capLinks(links, 0)
  if (send && fit.length) send(fit)
}

/** Sends a `103 Early Hints` with `link` on node, and puts the same `Link` on the final answer on every preset (Cloudflare turns it into a `103`). */
export function writeEarlyHints(event: HamurEvent, hints: EarlyHintsOptions): void {
  const links = [hints.link].flat()
  sendEarlyHints(event, links)
  appendLinks(event.response.headers, links)
}
