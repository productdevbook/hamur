import { createComponent, createMemo, merge, omit, type Component } from "solid-js"
import { dynamic, type JSX } from "@solidjs/web"
import { Link } from "@hamur/adapter-solid"
import { isInternal } from "./internal.ts"

export type ProseProps = Record<string, unknown> & { children?: JSX.Element }

const elements = new Map<string, Component<Record<string, unknown>>>()

export function element(tag: string): Component<Record<string, unknown>> {
  let made = elements.get(tag)
  if (!made) elements.set(tag, (made = dynamic(() => tag, { static: true }) as Component<Record<string, unknown>>))
  return made
}

const plain =
  (tag: string) =>
  (props: ProseProps): JSX.Element =>
    createComponent(element(tag), props)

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
export function ProseA(props: ProseProps): JSX.Element {
  const rest = omit(props, "href")
  return createMemo(() =>
    isInternal(props.href)
      ? createComponent(
          Link as unknown as Component<Record<string, unknown>>,
          merge(rest, {
            get to() {
              return props.href
            },
          }),
        )
      : createComponent(
          element("a"),
          merge(rest, {
            get href() {
              return props.href
            },
          }),
        ),
  ) as unknown as JSX.Element
}

export function ProsePre(props: ProseProps): JSX.Element {
  const rest = omit(props, "language", "highlights", "code", "filename")
  return createComponent(
    element("pre"),
    merge(rest, {
      get "data-filename"() {
        return typeof props.filename === "string" ? props.filename : undefined
      },
    }),
  )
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
