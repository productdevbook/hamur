import { defineComponent, h, type PropType, type VNode } from "vue"
import { formNode, type CmsFormProps, type FormField, type FormNode } from "../form.ts"

export type { CmsFormProps }

function render(node: FormNode): VNode | string {
  if (typeof node === "string") return node
  const [tag, attributes, ...children] = node
  return h(tag, attributes as {}, children.map(render))
}

/** A form of the site, which posts without a script; nothing for one the site does not have. */
export const CmsForm = defineComponent({
  name: "CmsForm",
  props: {
    form: { type: String, required: true },
    action: { type: String },
    fields: { type: Array as PropType<readonly FormField[]> },
  },
  setup(props) {
    return () => {
      const node = formNode(props as CmsFormProps)
      return node ? render(node) : null
    }
  },
})
