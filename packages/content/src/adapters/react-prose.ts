import { createElement, type ReactNode } from "react"
import { Link } from "@hamur/adapter-react"
import { isInternal } from "./internal.ts"

export type ProseProps = Record<string, unknown> & { children?: ReactNode }

const plain =
  (tag: string) =>
  (props: ProseProps): ReactNode =>
    createElement(tag, props)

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
export function ProseA({ href, ...rest }: ProseProps): ReactNode {
  return isInternal(href)
    ? createElement(Link as (props: Record<string, unknown>) => ReactNode, { ...rest, to: href })
    : createElement("a", { href, ...rest })
}

export function ProsePre({
  language: _language,
  highlights: _highlights,
  code: _code,
  filename,
  ...rest
}: ProseProps): ReactNode {
  return createElement("pre", typeof filename === "string" ? { ...rest, "data-filename": filename } : rest)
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
