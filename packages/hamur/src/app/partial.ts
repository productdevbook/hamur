import { ISLAND_ELEMENT } from "./island-keys.ts"

/** A region of an island page that a swap may replace alone; its `name` is its identity across documents. */
export const PARTIAL_ELEMENT = "hamur-partial"

/** On an ancestor of a link of an island page, the link swaps the document in place; `"false"` turns it off below. */
export const SWAP_ATTRIBUTE = "data-hamur-swap"

const RAW_TEXT: ReadonlySet<string> = new Set([
  "script",
  "style",
  "textarea",
  "title",
  "xmp",
  "iframe",
  "noembed",
  "noframes",
  "noscript",
  "plaintext",
])
const ATTRIBUTE = /([^\s"'>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g

function nameAttribute(attributes: string): string | undefined {
  for (const [, name, double, single, bare] of attributes.matchAll(ATTRIBUTE))
    if (name!.toLowerCase() === "name") return double ?? single ?? bare ?? ""
  return undefined
}

/**
 * The names that two or more partials of an island page's HTML carry, in order: `<hamur-partial name>` elements outside any
 * island's element (an island's markup is its library's) and outside raw-text elements. A swap replaces the body instead of such a name.
 */
export function repeatedPartialNames(html: string): string[] {
  const lower = html.toLowerCase()
  const tag = /<!--[\s\S]*?(?:-->|$)|<(\/?)([a-zA-Z][^\s/>]*)((?:[^>"']|"[^"]*"|'[^']*')*)>/g
  const names: string[] = []
  const repeated: string[] = []
  let islands = 0
  for (let match = tag.exec(html); match; match = tag.exec(html)) {
    const [, close, raw, attributes = ""] = match
    if (raw === undefined) continue
    const name = raw.toLowerCase()
    if (name === ISLAND_ELEMENT) {
      islands = close ? Math.max(0, islands - 1) : islands + 1
      continue
    }
    if (close) continue
    if (RAW_TEXT.has(name)) {
      const end = lower.indexOf(`</${name}`, tag.lastIndex)
      tag.lastIndex = end < 0 ? html.length : end
      continue
    }
    if (name !== PARTIAL_ELEMENT || islands > 0) continue
    const partial = nameAttribute(attributes)
    if (partial === undefined) continue
    if (!names.includes(partial)) names.push(partial)
    else if (!repeated.includes(partial)) repeated.push(partial)
  }
  return repeated
}

/** The dev warning for a partial name `repeatedPartialNames` found. */
export const repeatedPartialWarning = (name: string): string =>
  `Partial name ${JSON.stringify(name)} is used twice; swaps replace the body`
