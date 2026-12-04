import { indexXml, urlsetXml, type SitemapUrl } from "./xml.ts"

export function mergeUrls(lists: SitemapUrl[][]): SitemapUrl[] {
  const byLoc = new Map<string, SitemapUrl>()
  for (const list of lists) for (const url of list) byLoc.set(url.loc, url)
  return [...byLoc.values()]
}

export const partCount = (total: number, chunkSize: number): number =>
  total > chunkSize ? Math.ceil(total / chunkSize) : 0

export function rootXml(urls: SitemapUrl[], parts: number, partLoc: (part: number) => string): string {
  return parts === 0 ? urlsetXml(urls) : indexXml(Array.from({ length: parts }, (_, index) => partLoc(index + 1)))
}

export function partRange(total: number, chunkSize: number, part: number): [from: number, to: number] | undefined {
  if (!Number.isInteger(part) || part < 1 || part > partCount(total, chunkSize)) return undefined
  return [(part - 1) * chunkSize, Math.min(part * chunkSize, total)]
}

const LIMIT = 52_428_800

function utf8Length(text: string): number {
  let bytes = 0
  for (let index = 0; index < text.length; index++) {
    const code = text.charCodeAt(index)
    bytes += code < 0x80 ? 1 : code < 0x800 ? 2 : 3
    if (code >= 0xd800 && code < 0xdc00 && index + 1 < text.length) {
      index++
      bytes++
    }
  }
  return bytes
}

export function oversize(path: string, xml: string): string | undefined {
  if (xml.length * 3 <= LIMIT) return undefined
  const bytes = utf8Length(xml)
  return bytes > LIMIT
    ? `${path} is ${Math.ceil(bytes / 1_048_576)} MB, over the 50 MB a sitemap may hold; lower seo.sitemap.chunkSize`
    : undefined
}
