import { wrapperDocument } from "../document.ts"
import type { RasterJob } from "./job.ts"

const VOID =
  /<(area|base|br|col|embed|hr|img|input|link|meta|source|track|wbr)\b((?:[^>"']|"[^"]*"|'[^']*')*?)\s*\/?>/gi
const AMPERSAND = /&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-f]+);)/gi
const NAMED: Record<string, string> = {
  nbsp: "&#160;",
  copy: "&#169;",
  reg: "&#174;",
  mdash: "&#8212;",
  ndash: "&#8211;",
  hellip: "&#8230;",
  middot: "&#183;",
}

/** HTML as XML: void elements closed, the HTML-only entities above as numbers, any other `&` escaped. */
export function toXhtml(html: string): string {
  return html
    .replace(/&([a-z]+);/gi, (entity, name: string) => NAMED[name.toLowerCase()] ?? entity)
    .replace(AMPERSAND, "&amp;")
    .replace(VOID, "<$1$2/>")
}

/** The image where no browser rasterises it, the wrapper document as XHTML in a `<foreignObject>` of a `width` × `height` `<svg>`. */
export function svgImage(job: RasterJob, origin: string): Uint8Array {
  const document = wrapperDocument({
    html: job.html,
    width: job.width,
    height: job.height,
    origin,
    baseURL: job.baseURL,
  })
    .replace(/^<!doctype html>/i, "")
    .replace("<html>", '<html xmlns="http://www.w3.org/1999/xhtml">')
  const size = `width="${job.width}" height="${job.height}"`
  return new TextEncoder().encode(
    `<svg xmlns="http://www.w3.org/2000/svg" ${size} viewBox="0 0 ${job.width} ${job.height}"><foreignObject x="0" y="0" ${size}>${toXhtml(document)}</foreignObject></svg>`,
  )
}
