import { defineComponent, h, onScopeDispose, shallowRef, type PropType, type VNodeChild } from "vue"
import { useApp, useRuntimeConfig, useHead, useId } from "@hamur/adapter-vue"
import type { SvgNode } from "hamur/adapter"
import { svgAttributes, svgValue } from "../render.ts"
import { iconHead, icons } from "../runtime/index.ts"
import type { IconDefaults, IconCustomize, IconMode, IconProps } from "../types.ts"

export type { IconProps }

function element(node: SvgNode, uid: string): VNodeChild {
  if (typeof node === "string" || Array.isArray(node)) return svgValue(node, uid)
  return h(
    node.tag,
    svgAttributes(node, uid),
    node.children.map((child) => element(child, uid)),
  )
}

/** An icon of a collection by name, drawn as `<svg>` from the sanitised body, or as a `<span>` and one CSS rule; other attributes fall through to it. */
export const Icon = defineComponent({
  name: "Icon",
  inheritAttrs: false,
  props: {
    name: { type: String, required: true },
    size: { type: [String, Number] as PropType<string | number> },
    mode: { type: String as PropType<IconMode> },
    title: { type: String },
    customize: { type: Function as PropType<IconCustomize> },
  },
  setup(props, { attrs }) {
    const app = useApp()
    const config = useRuntimeConfig().public as { icon?: IconDefaults }
    const uid = useId().replace(/[^\w-]/g, "_")
    const answers = shallowRef(icons.version())
    onScopeDispose(icons.subscribe(() => (answers.value = icons.version())))
    const read = () => {
      void answers.value
      return icons.view(
        app,
        {
          name: props.name,
          size: props.size,
          mode: props.mode,
          title: props.title,
          customize: props.customize,
          class: typeof attrs.class === "string" && attrs.class !== "" ? attrs.class : undefined,
          labelled: attrs["aria-label"] != null || attrs["aria-labelledby"] != null,
        },
        config.icon,
      )
    }
    useHead(() => iconHead(read()))
    return () => {
      const view = read()
      const { class: _class, ...rest } = attrs
      const own = { ...view.attrs, ...rest }
      if (view.mode === "css") return h("span", own)
      return h("svg", own, [
        ...(view.title === undefined ? [] : [h("title", view.title)]),
        ...view.nodes.map((node) => element(node, uid)),
      ])
    }
  },
})
