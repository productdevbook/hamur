interface HtmlAttribute {
  name: string
  /** From the space before the name to the end of the value. */
  start: number
  end: number
  valueStart: number
  valueEnd: number
}

interface HtmlToken {
  kind: "text" | "open" | "close" | "comment"
  /** The tag's name, lower-cased. */
  name: string
  start: number
  end: number
  attributes: HtmlAttribute[]
}

const TAG_NAME = /<(\/?)([a-z][^\s/>]*)/iy
const TAG_END = /[\s/]*>/y
const ATTRIBUTE = /[\s/]*([^\s/>][^\s/>=]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>][^\s>]*)))?/y
/** The elements whose content is text up to their own end tag. */
const RAW_TEXT = new Set(["script", "style", "textarea", "title"])

/** The tags, comments and text of `html` in order, by position; a tag that never ends drops the rest, as in a browser. */
function* htmlTokens(html: string): Generator<HtmlToken> {
  const token = (kind: HtmlToken["kind"], start: number, end: number, name = ""): HtmlToken => ({
    kind,
    name,
    start,
    end,
    attributes: [],
  })
  let text = 0
  let at = 0
  while ((at = html.indexOf("<", at)) !== -1) {
    let found: HtmlToken
    TAG_NAME.lastIndex = at
    const tag = TAG_NAME.exec(html)
    if (tag) {
      found = token(tag[1] ? "close" : "open", at, TAG_NAME.lastIndex, tag[2]!.toLowerCase())
      for (;;) {
        TAG_END.lastIndex = found.end
        if (TAG_END.test(html)) {
          found.end = TAG_END.lastIndex
          break
        }
        ATTRIBUTE.lastIndex = found.end
        const match = ATTRIBUTE.exec(html)
        if (!match) {
          if (at > text) yield token("text", text, at)
          return
        }
        const value = match[2] ?? match[3] ?? match[4] ?? ""
        const end = ATTRIBUTE.lastIndex
        const valueEnd = match[2] === undefined && match[3] === undefined ? end : end - 1
        found.attributes.push({
          name: match[1]!.toLowerCase(),
          start: found.end,
          end,
          valueStart: valueEnd - value.length,
          valueEnd,
        })
        found.end = end
      }
    } else if (/[!?/]/.test(html[at + 1] ?? "")) {
      const comment = html.startsWith("<!--", at)
      const close = comment ? html.indexOf("-->", at + 2) : html.indexOf(">", at)
      found = token("comment", at, close === -1 ? html.length : close + (comment ? 3 : 1))
    } else {
      at++
      continue
    }
    if (at > text) yield token("text", text, at)
    yield found
    text = at = found.end
    if (found.kind === "open" && RAW_TEXT.has(found.name)) {
      const end = new RegExp(`</${found.name}(?=[\\s/>])`, "gi")
      end.lastIndex = at
      at = end.exec(html)?.index ?? html.length
    }
  }
  if (html.length > text) yield token("text", text, html.length)
}

/** What the libraries' server renders write for the client alone. */
const HYDRATION = new Set(["_hk", "data-hk", "jsaction", "ng-server-context", "ng-version", "ngh"])
/** Outlook's conditional comments, the one kind a mail client reads. */
const CONDITIONAL = /^<!--(?:\[if\s|<!\[endif\])/i
const PRELOAD = /^(?:module)?preload$/i

export interface MailSite {
  /** `site.url`. */
  origin: string
  /** `app.baseURL`. */
  baseURL: string
}

/** An app path as an absolute URL, below `app.baseURL` whether or not it was written with it. */
function absoluteUrl(value: string, { origin, baseURL }: MailSite): string {
  const path = value.trim()
  if (!/^\/(?!\/)/.test(path)) return value
  const base = baseURL.replace(/\/+$/, "")
  const below = path === base || ["/", "?", "#"].some((next) => path.startsWith(base + next))
  return `${origin}${below ? "" : base}${path}`
}

/** What a mail keeps of a server render: no script, hydration marker or preload, and app paths in `href` and `src` made absolute. */
export function mailHtml(html: string, site: MailSite): string {
  let out = ""
  let inScript = false
  for (const token of htmlTokens(html)) {
    if (inScript || token.name === "script") {
      inScript = token.name === "script" ? token.kind === "open" : true
      continue
    }
    const source = html.slice(token.start, token.end)
    if (token.kind === "comment" && source.startsWith("<!--") && !CONDITIONAL.test(source)) continue
    if (token.kind !== "open") {
      out += source
      continue
    }
    const valueOf = (attribute: HtmlAttribute) => html.slice(attribute.valueStart, attribute.valueEnd)
    if (token.name === "link" && token.attributes.some((item) => item.name === "rel" && PRELOAD.test(valueOf(item))))
      continue
    let at = token.start
    for (const attribute of token.attributes) {
      if (HYDRATION.has(attribute.name)) {
        out += html.slice(at, attribute.start)
        at = attribute.end
      } else if (attribute.name === "href" || attribute.name === "src") {
        out += html.slice(at, attribute.valueStart) + absoluteUrl(valueOf(attribute), site)
        at = attribute.valueEnd
      }
    }
    out += html.slice(at, token.end)
  }
  return out
}

const LATIN_1 =
  "nbsp iexcl cent pound curren yen brvbar sect uml copy ordf laquo not shy reg macr deg plusmn sup2 sup3 acute micro para middot cedil sup1 ordm raquo frac14 frac12 frac34 iquest Agrave Aacute Acirc Atilde Auml Aring AElig Ccedil Egrave Eacute Ecirc Euml Igrave Iacute Icirc Iuml ETH Ntilde Ograve Oacute Ocirc Otilde Ouml times Oslash Ugrave Uacute Ucirc Uuml Yacute THORN szlig agrave aacute acirc atilde auml aring aelig ccedil egrave eacute ecirc euml igrave iacute icirc iuml eth ntilde ograve oacute ocirc otilde ouml divide oslash ugrave uacute ucirc uuml yacute thorn yuml"
const ENTITIES = new Map<string, string>([
  ...LATIN_1.split(" ").map((name, at): [string, string] => [name, String.fromCharCode(160 + at)]),
  ["amp", "&"],
  ["lt", "<"],
  ["gt", ">"],
  ["quot", '"'],
  ["apos", "'"],
  ["hellip", "…"],
  ["mdash", "—"],
  ["ndash", "–"],
  ["lsquo", "‘"],
  ["rsquo", "’"],
  ["sbquo", "‚"],
  ["ldquo", "“"],
  ["rdquo", "”"],
  ["bdquo", "„"],
  ["lsaquo", "‹"],
  ["rsaquo", "›"],
  ["bull", "•"],
  ["euro", "€"],
  ["trade", "™"],
  ["larr", "←"],
  ["uarr", "↑"],
  ["rarr", "→"],
  ["darr", "↓"],
  ["ensp", " "],
  ["emsp", " "],
  ["thinsp", " "],
  ["zwnj", "‌"],
  ["zwj", "‍"],
])
const ENTITY = /&(?:#x([\da-f]+)|#(\d+)|([a-z][a-z\d]*));/gi

function decode(text: string): string {
  return text.replace(ENTITY, (whole, hex?: string, decimal?: string, name?: string) => {
    if (name) return ENTITIES.get(name) ?? whole
    const code = Number.parseInt((hex ?? decimal)!, hex ? 16 : 10)
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : "�"
  })
}

const BLOCKS = new Set(
  "address article aside blockquote body center dd details div dl dt fieldset figcaption figure footer form h1 h2 h3 h4 h5 h6 header hr html li main nav ol p pre section summary table tbody tfoot thead tr ul".split(
    " ",
  ),
)
const DROPPED = new Set(["head", "script", "style"])

type LineEnd = "line" | "bullet" | "space" | "word"

/** The text part of a mail that sets no `text`. */
export function htmlToText(html: string): string {
  let out = ""
  /** What the text so far ends with. */
  let last: LineEnd = "line"
  let dropped: string | undefined
  let link: { href: string | undefined; out: string; last: LineEnd } | undefined

  const write = (source: string) => {
    let text = source.replace(/[ \t\r\n\f]+/g, " ")
    if (last !== "word" && text.startsWith(" ")) text = text.slice(1)
    if (text === "") return
    out += decode(text)
    last = text.endsWith(" ") ? "space" : "word"
  }
  const endLine = () => {
    if (last === "line") return
    out += "\n"
    last = "line"
  }
  const closeLink = () => {
    if (!link) return
    const { href, ...before } = link
    const inner = out
    const text = inner.trim()
    link = undefined
    out = before.out
    if (text === "") {
      last = before.last
      if (href) {
        out += href
        last = "word"
      }
      return
    }
    out += inner.trimEnd() + (!href || href === text ? "" : ` (${href})`)
    const ended = last
    last = "word"
    if (ended === "line") endLine()
    else if (ended === "space") write(" ")
  }

  for (const token of htmlTokens(html)) {
    const { kind, name } = token
    if (dropped) {
      if (name === dropped ? kind === "close" : dropped === "head" && name === "body") dropped = undefined
      continue
    }
    const attribute = (wanted: string) => {
      const found = token.attributes.find((item) => item.name === wanted)
      return found && html.slice(found.valueStart, found.valueEnd)
    }
    if (kind === "text") write(html.slice(token.start, token.end))
    else if (kind === "open" && DROPPED.has(name)) dropped = name
    else if (name === "a") {
      closeLink()
      if (kind === "open") {
        const href = attribute("href")
        link = { href: href === undefined ? undefined : decode(href.trim()), out, last }
        out = ""
      }
    } else if (kind === "open" && name === "img") write(attribute("alt") ?? "")
    else if (kind === "open" && name === "br") {
      out += "\n"
      last = "line"
    } else if (kind === "close" && (name === "td" || name === "th")) write(" ")
    else if (BLOCKS.has(name) && !(kind === "open" && last === "bullet")) {
      endLine()
      if (kind === "open" && name === "li") {
        out += "- "
        last = "bullet"
      }
    }
  }
  closeLink()
  return out
    .split("\n")
    .map((line) => line.trimEnd())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
}
