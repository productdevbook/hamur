import type { MdElement, MdProps } from "../ast.ts"

const ATTRIBUTE = /\s*(?:(\/?>)|([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?)/y
const ENTITY = /&(?:#(\d+)|#x([\da-f]+)|(amp|lt|gt|quot|apos));/gi
const NAMED: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" }

const decode = (value: string): string =>
  value.replace(ENTITY, (match, decimal?: string, hex?: string, name?: string) => {
    if (name) return NAMED[name.toLowerCase()]!
    const point = decimal ? Number(decimal) : Number.parseInt(hex!, 16)
    return point <= 0x10ffff ? String.fromCodePoint(point) : match
  })

/** The attributes of the `<name …>` that starts `text` at `start`, and where its `>` ends. */
function openTag(text: string, start: number, name: string): { props: MdProps; end: number } | undefined {
  if (text.slice(start, start + name.length + 1).toLowerCase() !== `<${name}`) return undefined
  let at = start + name.length + 1
  if (!/[\s>]/.test(text[at] ?? "")) return undefined
  const props: MdProps = {}
  for (;;) {
    ATTRIBUTE.lastIndex = at
    const match = ATTRIBUTE.exec(text)
    if (!match) return undefined
    at = ATTRIBUTE.lastIndex
    const [, close, attribute, double, single, bare] = match
    if (close) return close === ">" ? { props, end: at } : undefined
    const key = attribute!.toLowerCase()
    if (Object.hasOwn(props, key)) continue
    const value = double ?? single ?? bare
    props[key] = value === undefined ? true : decode(value)
  }
}

const skipSpace = (text: string, at: number): number => at + (text.slice(at).length - text.slice(at).trimStart().length)

/**
 * The `pre` node of an HTML string that is one `<pre …>…</pre>`, white space around it aside: the attributes of `pre` are its props, those of
 * a `<code …>` that fills it are the props of its `code`, and what is inside `code` (inside `pre` with no `code`) is an `html` child that has `source` as its text.
 * A `pre` that holds several `code` elements gives no `code`.
 */
export function htmlBlock(html: string, source: string): { props: MdProps; code: MdElement | undefined } | undefined {
  const start = skipSpace(html, 0)
  const pre = openTag(html, start, "pre")
  const close = /<\/pre\s*>\s*$/i.exec(html)
  if (!pre || !close || close.index < pre.end || /<\/pre[\s>]/i.test(html.slice(pre.end, close.index))) return undefined
  const inner = html.slice(pre.end, close.index)
  const codeStart = skipSpace(inner, 0)
  const code = openTag(inner, codeStart, "code")
  const codeClose = /<\/code\s*>\s*$/i.exec(inner)
  const wrapped = code !== undefined && codeClose !== null && codeClose.index >= code.end
  if (wrapped && /<\/code[\s>]/i.test(inner.slice(code.end, codeClose.index)))
    return { props: pre.props, code: undefined }
  const content = wrapped ? inner.slice(code.end, codeClose.index) : inner
  return { props: pre.props, code: ["code", wrapped ? code.props : {}, ["html", { text: source }, content]] }
}
