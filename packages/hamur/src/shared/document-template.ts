export const HEAD_MARKER = "<!--hamur-head-->"
export const BODY_MARKER = "<!--hamur-body-->"

/** A document template cut at its `<html>` and `<body>` tags and its two markers. */
export interface DocumentTemplate {
  /** Text before the `<html>` tag, or before the head marker when there is no `<html>` tag. */
  start: string
  /** The attributes of the `<html>` tag; `undefined` when the template has no such tag. */
  htmlAttrs?: string
  /** From after the `<html>` tag to the head marker. */
  beforeHead: string
  /** From after the head marker to the `<body>` tag. */
  afterHead: string
  bodyAttrs: string
  /** From after the `<body>` tag to the body marker. */
  beforeBody: string
  /** After the body marker. */
  end: string
}

const HTML_TAG = /<html(?=[\s>])((?:[^>"']|"[^"]*"|'[^']*')*)>/i
const HEAD_OPEN = /<head(?=[\s>])((?:[^>"']|"[^"]*"|'[^']*')*)>/i
const HEAD_CLOSE = /<\/head\s*>/i
const BODY_CLOSE = /<\/body\s*>/i
const BODY_OPEN = /<body(?=[\s>])((?:[^>"']|"[^"]*"|'[^']*')*)>/i
const ATTRIBUTE = /([^\s"'<>/=]+)(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+))?/g

/** The template cut into its parts, or `undefined` when the head marker is not inside `<head>` or the body marker not inside `<body>`. */
export function parseDocumentTemplate(source: string): DocumentTemplate | undefined {
  const headMarker = source.indexOf(HEAD_MARKER)
  const bodyMarker = source.indexOf(BODY_MARKER)
  if (
    headMarker === -1 ||
    bodyMarker === -1 ||
    source.indexOf(HEAD_MARKER, headMarker + 1) !== -1 ||
    source.indexOf(BODY_MARKER, bodyMarker + 1) !== -1
  )
    return undefined
  const head = HEAD_OPEN.exec(source)
  const headClose = HEAD_CLOSE.exec(source.slice(headMarker))
  if (!head || head.index + head[0].length > headMarker || !headClose) return undefined
  const headCloseAt = headMarker + headClose.index
  const body = BODY_OPEN.exec(source.slice(headCloseAt))
  if (!body) return undefined
  const bodyStart = headCloseAt + body.index
  const bodyEnd = bodyStart + body[0].length
  const bodyClose = BODY_CLOSE.exec(source.slice(bodyEnd))
  if (bodyEnd > bodyMarker || (bodyClose && bodyEnd + bodyClose.index < bodyMarker)) return undefined
  const html = HTML_TAG.exec(source.slice(0, head.index))
  const htmlEnd = html ? html.index + html[0].length : 0
  return {
    start: html ? source.slice(0, html.index) : source.slice(0, headMarker),
    ...(html ? { htmlAttrs: html[1]! } : {}),
    beforeHead: html ? source.slice(htmlEnd, headMarker) : "",
    afterHead: source.slice(headMarker + HEAD_MARKER.length, bodyStart),
    bodyAttrs: body[1]!,
    beforeBody: source.slice(bodyEnd, bodyMarker),
    end: source.slice(bodyMarker + BODY_MARKER.length),
  }
}

function attributesOf(text: string): Map<string, string> {
  const attributes = new Map<string, string>()
  for (const match of text.matchAll(ATTRIBUTE)) attributes.set(match[1]!.toLowerCase(), match[0])
  return attributes
}

/** `own` (the template tag's attributes) with the rendered `extra` merged in: the template's attributes first, `extra` winning for one name. Each attribute is written with a leading space. */
export function mergeAttributes(own: string, extra: string): string {
  const merged = attributesOf(own)
  if (extra) for (const [name, text] of attributesOf(extra)) merged.set(name, text)
  let out = ""
  for (const text of merged.values()) out += ` ${text}`
  return out
}
