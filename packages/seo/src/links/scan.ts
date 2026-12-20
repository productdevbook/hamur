export interface ScannedLink {
  href: string
  /** Whether the link has text, an `aria-label`, `aria-labelledby`, a `title` or an `<img alt>`. */
  named: boolean
}

/** A file the page loads: one URL of one attribute. */
export interface ScannedAsset {
  element: string
  attribute: string
  url: string
}

export interface PageScan {
  links: ScannedLink[]
  assets: ScannedAsset[]
  ids: Set<string>
}

const INERT = /<(script|style)\b[\s\S]*?<\/\1\s*>|<!--[\s\S]*?-->/gi
const SCRIPT_OPEN = /^<script\b(?:"[^"]*"|'[^']*'|[^>"'])*>/i
const TAG = /<(\/?)([a-zA-Z][^\s>/]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>/g
const ATTRIBUTE = /([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g
const ENTITY = /&(?:#x([0-9a-f]+)|#(\d+)|([a-z]+));/gi
const NAMED: Record<string, string> = {
  amp: "&",
  quot: '"',
  lt: "<",
  gt: ">",
  apos: "'",
  nbsp: " ",
  copy: "©",
  reg: "®",
  trade: "™",
  hellip: "…",
  mdash: "—",
  ndash: "–",
  lsquo: "‘",
  rsquo: "’",
  ldquo: "“",
  rdquo: "”",
  laquo: "«",
  raquo: "»",
  middot: "·",
  bull: "•",
  times: "×",
}

const ASSET_ATTRIBUTES = new Map([
  ["img", ["src", "srcset"]],
  ["source", ["src", "srcset"]],
  ["video", ["src", "poster"]],
  ["audio", ["src"]],
  ["track", ["src"]],
  ["script", ["src"]],
  ["input", ["src"]],
  ["link", ["href", "imagesrcset"]],
])
const ASSET_RELS = new Set(["stylesheet", "icon", "apple-touch-icon", "manifest", "preload", "modulepreload"])

export function decode(text: string): string {
  return text.replace(ENTITY, (whole, hex?: string, decimal?: string, name?: string) => {
    if (name) return Object.hasOwn(NAMED, name.toLowerCase()) ? NAMED[name.toLowerCase()]! : whole
    const code = Number.parseInt((hex ?? decimal)!, hex ? 16 : 10)
    return code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : ""
  })
}

export function attributes(source: string): Map<string, string> {
  const found = new Map<string, string>()
  for (const [, name, quoted, single, bare] of source.matchAll(ATTRIBUTE)) {
    const key = name!.toLowerCase()
    if (!found.has(key)) found.set(key, decode(quoted ?? single ?? bare ?? ""))
  }
  return found
}

/** The URL of each candidate of a `srcset` (HTML, "parse a srcset attribute"): a URL ends at white space, so a `data:` URL keeps its commas. */
export function srcsetUrls(srcset: string): string[] {
  const urls: string[] = []
  let rest = srcset
  while ((rest = rest.replace(/^[\s,]+/, "")) !== "") {
    const url = /^\S+/.exec(rest)![0]
    rest = rest.slice(url.length)
    urls.push(url.replace(/,+$/, ""))
    if (!url.endsWith(",")) rest = rest.replace(/^(?:\([^)]*\)?|[^,(])*/, "")
  }
  return urls
}

function assetsOf(element: string, attrs: Map<string, string>): ScannedAsset[] {
  if (element === "input" && attrs.get("type")?.trim().toLowerCase() !== "image") return []
  if (element === "link" && !(attrs.get("rel") ?? "").split(/\s+/).some((rel) => ASSET_RELS.has(rel.toLowerCase())))
    return []
  return (ASSET_ATTRIBUTES.get(element) ?? []).flatMap((attribute) => {
    const value = attrs.get(attribute)?.trim()
    if (!value) return []
    return (attribute.endsWith("srcset") ? srcsetUrls(value) : [value]).map((url) => ({ element, attribute, url }))
  })
}

/** The `<a href>` elements of a page with their accessible text, the files the page loads, and every `id` and `<a name>`, by a tag scan. */
export function scanPage(html: string): PageScan {
  const links: ScannedLink[] = []
  const assets: ScannedAsset[] = []
  const ids = new Set<string>()
  const source = html.replace(INERT, (match) => (SCRIPT_OPEN.exec(match)?.[0] ?? "").padEnd(match.length))
  let open: { href: string; named: boolean; text: string } | undefined
  const close = () => {
    if (open) links.push({ href: open.href, named: open.named || open.text.trim() !== "" })
    open = undefined
  }
  let last = 0
  for (const match of source.matchAll(TAG)) {
    if (open) open.text += decode(source.slice(last, match.index!))
    last = match.index! + match[0].length
    const [, closing, rawName, rest] = match
    const name = rawName!.toLowerCase()
    if (closing) {
      if (name === "a") close()
      continue
    }
    const attrs = attributes(rest!)
    const id = attrs.get("id")
    if (id) ids.add(id)
    assets.push(...assetsOf(name, attrs))
    if (name === "a") {
      close()
      const anchor = attrs.get("name")
      if (anchor) ids.add(anchor)
      const href = attrs.get("href")
      if (href !== undefined)
        open = {
          href,
          named: ["aria-label", "aria-labelledby", "title"].some((key) => (attrs.get(key) ?? "").trim() !== ""),
          text: "",
        }
    } else if (name === "img" && open && (attrs.get("alt") ?? "").trim() !== "") {
      open.named = true
    }
  }
  if (open) open.text += decode(source.slice(last))
  close()
  return { links, assets, ids }
}

export type HtmlToken =
  { text: string } | { open: string; attrs: Map<string, string>; selfClosing: boolean } | { close: string }

const DECLARATION = /<![^>]*>|<\?[\s\S]*?\?>/g

/** The tags and text of a page in order, comments, scripts, styles and declarations left out; text is raw, entities not decoded. */
export function tokenize(html: string): HtmlToken[] {
  const source = html.replace(INERT, "").replace(DECLARATION, "")
  const tokens: HtmlToken[] = []
  let last = 0
  const text = (to: number) => {
    if (to > last) tokens.push({ text: source.slice(last, to) })
  }
  for (const match of source.matchAll(TAG)) {
    text(match.index!)
    last = match.index! + match[0].length
    const [, closing, rawName, rest] = match
    const name = rawName!.toLowerCase()
    if (closing) tokens.push({ close: name })
    else tokens.push({ open: name, attrs: attributes(rest!), selfClosing: rest!.trimEnd().endsWith("/") })
  }
  text(source.length)
  return tokens
}
