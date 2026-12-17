const TYPES: Record<string, string> = { woff2: "font/woff2", woff: "font/woff", ttf: "font/ttf", otf: "font/otf" }
const TAG = /<link\b[^>]*>|<style\b[^>]*>/gi
const ENTITIES: Record<string, string> = { "&amp;": "&", "&quot;": '"', "&#39;": "'", "&lt;": "<", "&gt;": ">" }

const unescape = (text: string): string => text.replace(/&(?:amp|quot|#39|lt|gt);/g, (entity) => ENTITIES[entity]!)
const escape = (text: string): string =>
  text.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;")

function attribute(tag: string, name: string): string | undefined {
  const found = new RegExp(`\\s${name}=(?:"([^"]*)"|'([^']*)')`, "i").exec(tag)
  const value = found?.[1] ?? found?.[2]
  return value === undefined ? undefined : unescape(value)
}

function stylesheetURLs(entry: string): string[] {
  const urls: string[] = []
  for (const tag of entry.match(TAG) ?? []) {
    const url =
      tag[1] === "l" || tag[1] === "L"
        ? /\srel=["']?stylesheet\b/i.test(tag)
          ? attribute(tag, "href")
          : undefined
        : attribute(tag, "data-hamur-href")
    if (url) urls.push(url)
  }
  return urls
}

/** `url` without the `dpl` parameter a build for Vercel with skew protection ends it with; the table's keys have none. */
const unpinned = (url: string): string => url.replace(/[?&]dpl=[^&#]*$/, "")

function fontType(url: string): string | undefined {
  return TYPES[/\.([a-z0-9]+)$/i.exec(url.split(/[?#]/)[0]!)?.[1]?.toLowerCase() ?? ""]
}

/** Puts a `<link rel="preload" as="font">` for each font file of the stylesheets in `head`, each URL once, before the first of them. */
export function insertFontPreloads(head: string[], table: Record<string, string[]>): void {
  let first = -1
  const seen = new Set<string>()
  const links: string[] = []
  head.forEach((entry, index) => {
    for (const sheet of stylesheetURLs(entry)) {
      if (first < 0) first = index
      for (const font of table[unpinned(sheet)] ?? []) {
        const type = fontType(font)
        if (!type || seen.has(font)) continue
        seen.add(font)
        links.push(`<link rel="preload" as="font" type="${type}" href="${escape(font)}" crossorigin>`)
      }
    }
  })
  if (links.length) head.splice(first, 0, ...links)
}
