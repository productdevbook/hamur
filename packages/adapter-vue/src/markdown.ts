import { defineComponent, h, inject, onServerPrefetch, shallowRef, type Component, type PropType } from "vue"
import { documentComponents, documentFiles } from "hamur/adapter/documents"
import list from "#hamur/markdown-components"
import { wholeApp } from "hamur/adapter"
import { AppKey, DocumentWaitsKey } from "./keys.ts"
import { MarkdownTree, type MarkdownTreeProps } from "./markdown-tree.ts"

export interface MarkdownRendererProps extends Omit<MarkdownTreeProps, "components"> {
  /** Components by Markdown component name (kebab case), each in place of its file `app/components/content/<PascalName>.<ext>`; each gets the node's props, its default slot and a slot per named slot. `false` renders with no component. */
  components?: Record<string, Component> | false
}

const files = /* @__PURE__ */ documentFiles(list)

/** Renders the Markdown AST with the component files its names have, loaded before it renders; a new `value` keeps the document on screen until its files are loaded. */
export const MarkdownRenderer = defineComponent({
  name: "MarkdownRenderer",
  props: {
    value: { type: [String, Array, Object] as PropType<MarkdownRendererProps["value"]>, required: true },
    components: { type: [Object, Boolean] as PropType<Record<string, Component> | false>, default: undefined },
    raw: { type: Function as PropType<(html: string) => string>, default: undefined },
  },
  setup(props) {
    const app = wholeApp(inject(AppKey, undefined))
    const waits = inject(DocumentWaitsKey, undefined)
    const read = () => documentComponents(app, props.value, files, props.components)
    // Vue starts a new useId() prefix below a component with this hook, so the browser needs it too.
    onServerPrefetch(() => {
      const { loading } = read()
      if (loading) waits?.push(loading)
      return loading
    })
    const loads = shallowRef(0)
    let waiting: Promise<void> | undefined
    let shown: Pick<MarkdownTreeProps, "value" | "components"> | undefined
    return () => {
      void loads.value
      const { components, loading } = read()
      if (!loading) shown = { value: props.value, components }
      else if (loading !== waiting) {
        waiting = loading
        void loading.then(() => loads.value++)
      }
      return shown ? h(MarkdownTree, { ...shown, raw: props.raw }) : null
    }
  },
})
