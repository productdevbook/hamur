import { Link } from "@hamur/adapter-html"
import { isInternal } from "./internal.ts"

export type ProseProps = Record<string, unknown> & { children?: string }

const VOID = new Set(["hr", "img"])
const ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }

export function element(tag: string, props: Record<string, unknown>): string {
  const { children = "", ...attrs } = props
  let open = `<${tag}`
  for (const [name, value] of Object.entries(attrs)) {
    if (value === true) open += ` ${name}`
    else if (typeof value === "string") open += ` ${name}="${value.replace(/[&<>"']/g, (char) => ESCAPES[char]!)}"`
  }
  return VOID.has(tag) ? `${open} />` : `${open}>${String(children)}</${tag}>`
}

const plain =
  (tag: string) =>
  (props: ProseProps): string =>
    element(tag, props)

export const ProseH1 = plain("h1")
export const ProseH2 = plain("h2")
export const ProseH3 = plain("h3")
export const ProseH4 = plain("h4")
export const ProseH5 = plain("h5")
export const ProseH6 = plain("h6")
export const ProseP = plain("p")
export const ProseUl = plain("ul")
export const ProseOl = plain("ol")
export const ProseLi = plain("li")
export const ProseBlockquote = plain("blockquote")
export const ProseCode = plain("code")
export const ProseImg = plain("img")
export const ProseTable = plain("table")
export const ProseHr = plain("hr")
export const ProseStrong = plain("strong")
export const ProseEm = plain("em")

/** An internal `href` is a `Link`, as `MarkdownRenderer` writes it. */
export function ProseA({ href, ...rest }: ProseProps): string {
  return isInternal(href) ? Link({ ...rest, to: href } as Parameters<typeof Link>[0]) : element("a", { href, ...rest })
}

export function ProsePre({
  language: _language,
  highlights: _highlights,
  code: _code,
  filename,
  ...rest
}: ProseProps): string {
  return element("pre", typeof filename === "string" ? { ...rest, "data-filename": filename } : rest)
}

/** The default prose component of each tag, which `ContentRenderer` merges under the app's files and its `components`. */
export const DEFAULTS = {
  a: ProseA,
  h1: ProseH1,
  h2: ProseH2,
  h3: ProseH3,
  h4: ProseH4,
  h5: ProseH5,
  h6: ProseH6,
  p: ProseP,
  ul: ProseUl,
  ol: ProseOl,
  li: ProseLi,
  blockquote: ProseBlockquote,
  pre: ProsePre,
  code: ProseCode,
  img: ProseImg,
  table: ProseTable,
  hr: ProseHr,
  strong: ProseStrong,
  em: ProseEm,
}
