const BLOCK = new Set([
  ...[
    "html",
    "head",
    "body",
    "title",
    "meta",
    "link",
    "base",
    "script",
    "style",
    "template",
    "noscript",
    "div",
    "p",
    "section",
    "article",
    "header",
    "footer",
    "main",
    "nav",
    "aside",
  ],
  ...[
    "h1",
    "h2",
    "h3",
    "h4",
    "h5",
    "h6",
    "ul",
    "ol",
    "li",
    "dl",
    "dt",
    "dd",
    "table",
    "caption",
    "colgroup",
    "col",
    "thead",
    "tbody",
    "tfoot",
    "tr",
    "th",
    "td",
  ],
  ...["form", "fieldset", "figure", "blockquote", "hr", "details", "summary", "dialog"],
])

const RAW = new Set(["pre", "textarea", "script", "style", "template"])

interface Token {
  text: string
  tag?: string
}

function tagEnd(html: string, from: number): number {
  let quote = ""
  for (let i = from; i < html.length; i++) {
    const char = html[i]!
    if (quote) {
      if (char === quote) quote = ""
    } else if (char === '"' || char === "'") quote = char
    else if (char === ">") return i + 1
  }
  return -1
}

function rawEnd(html: string, lower: string, name: string, from: number): { content: number; end: number } {
  const open = `<${name}`
  const close = `</${name}`
  let depth = 1
  let at = from
  while (true) {
    const closing = lower.indexOf(close, at)
    if (closing === -1) return { content: html.length, end: html.length }
    const nested = name === "template" ? lower.indexOf(open, at) : -1
    if (nested !== -1 && nested < closing && /[\s>/]/.test(lower[nested + open.length] ?? "")) {
      depth++
      at = nested + open.length
      continue
    }
    at = closing + close.length
    if (!/[\s>]/.test(lower[at] ?? ">")) continue
    if (--depth === 0) {
      const end = tagEnd(html, closing)
      return { content: closing, end: end === -1 ? html.length : end }
    }
  }
}

/** Removes a whitespace-only text node with a line break between two tags when one is a block or metadata tag; text in `pre`, `textarea`, `script`, `style` and `template` is never read. */
export function minifyHtml(html: string): string {
  const lower = html.toLowerCase()
  const tokens: Token[] = []
  let text = ""
  const flush = () => {
    if (text) tokens.push({ text })
    text = ""
  }
  let i = 0
  while (i < html.length) {
    const char = html[i]!
    const next = html[i + 1] ?? ""
    if (char !== "<" || !/[a-zA-Z/!]/.test(next)) {
      const stop = html.indexOf("<", i + 1)
      const to = stop === -1 ? html.length : stop
      text += html.slice(i, to)
      i = to
      continue
    }
    if (html.startsWith("<!--", i)) {
      const close = html.indexOf("-->", i + 4)
      const end = close === -1 ? html.length : close + 3
      flush()
      tokens.push({ text: html.slice(i, end), tag: "" })
      i = end
      continue
    }
    const end = tagEnd(html, i + 1)
    if (end === -1) {
      text += html.slice(i)
      break
    }
    const match = /^<(\/?)([a-zA-Z][a-zA-Z0-9-]*|!doctype)/i.exec(html.slice(i, i + 40))
    flush()
    if (!match) {
      tokens.push({ text: html.slice(i, end), tag: "" })
      i = end
      continue
    }
    const name = match[2]!.toLowerCase()
    if (match[1] === "" && RAW.has(name) && !/\/\s*>$/.test(html.slice(i, end))) {
      const stop = rawEnd(html, lower, name, end)
      tokens.push({ text: html.slice(i, end), tag: name })
      if (stop.content > end) tokens.push({ text: html.slice(end, stop.content), tag: "" })
      if (stop.end > stop.content) tokens.push({ text: html.slice(stop.content, stop.end), tag: name })
      i = stop.end
      continue
    }
    tokens.push({ text: html.slice(i, end), tag: name })
    i = end
  }
  flush()

  let out = ""
  for (let index = 0; index < tokens.length; index++) {
    const token = tokens[index]!
    if (token.tag === undefined && /^[\t\n\f\r ]*$/.test(token.text) && /[\r\n]/.test(token.text)) {
      const before = tokens[index - 1]
      const after = tokens[index + 1]
      if (before?.tag !== undefined && after?.tag !== undefined && (BLOCK.has(before.tag) || BLOCK.has(after.tag)))
        continue
    }
    out += token.text
  }
  return out
}
