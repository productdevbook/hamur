import { defineComponent, h, type PropType } from "vue"
import { Link } from "@hamur/adapter-vue"
import { isInternal } from "./internal.ts"

const plain = (tag: string, name: string) =>
  defineComponent({
    name,
    setup(_props, { slots }) {
      return () => h(tag, null, slots.default?.())
    },
  })

export const ProseH1 = plain("h1", "ProseH1")
export const ProseH2 = plain("h2", "ProseH2")
export const ProseH3 = plain("h3", "ProseH3")
export const ProseH4 = plain("h4", "ProseH4")
export const ProseH5 = plain("h5", "ProseH5")
export const ProseH6 = plain("h6", "ProseH6")
export const ProseP = plain("p", "ProseP")
export const ProseUl = plain("ul", "ProseUl")
export const ProseOl = plain("ol", "ProseOl")
export const ProseLi = plain("li", "ProseLi")
export const ProseBlockquote = plain("blockquote", "ProseBlockquote")
export const ProseCode = plain("code", "ProseCode")
export const ProseImg = plain("img", "ProseImg")
export const ProseTable = plain("table", "ProseTable")
export const ProseHr = plain("hr", "ProseHr")
export const ProseStrong = plain("strong", "ProseStrong")
export const ProseEm = plain("em", "ProseEm")

/** An internal `href` is a `Link`, as `MarkdownRenderer` writes it. */
export const ProseA = defineComponent({
  name: "ProseA",
  inheritAttrs: false,
  props: { href: { type: String, default: undefined } },
  setup(props, { attrs, slots }) {
    return () =>
      isInternal(props.href)
        ? h(Link, { ...attrs, to: props.href }, { default: slots.default })
        : h("a", { href: props.href, ...attrs }, slots.default?.())
  },
})

export const ProsePre = defineComponent({
  name: "ProsePre",
  props: {
    language: { type: String, default: undefined },
    filename: { type: String, default: undefined },
    highlights: { type: Array as PropType<number[]>, default: undefined },
    code: { type: String, default: undefined },
  },
  setup(props, { slots }) {
    return () => h("pre", props.filename === undefined ? null : { "data-filename": props.filename }, slots.default?.())
  },
})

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
