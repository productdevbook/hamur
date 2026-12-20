import { h, type ComponentChild } from "preact"
import { formNode, type CmsFormProps, type FormNode } from "../form.ts"

export type { CmsFormProps }

function render(node: FormNode): ComponentChild {
  if (typeof node === "string") return node
  const [tag, attributes, ...children] = node
  return h(tag, attributes as {}, ...children.map(render))
}

/** A form of the site, which posts without a script; nothing for one the site does not have. */
export function CmsForm(props: CmsFormProps): ComponentChild {
  const node = formNode(props)
  return node ? render(node) : null
}
