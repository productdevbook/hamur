import { jsx, type JSXOutput } from "@qwik.dev/core"
import { formNode, type CmsFormProps, type FormNode } from "../form.ts"

export type { CmsFormProps }

function render(node: FormNode): JSXOutput {
  if (typeof node === "string") return node
  const [tag, attributes, ...children] = node
  return jsx(tag, children.length ? { ...attributes, children: children.map(render) } : { ...attributes })
}

/** A form of the site, which posts without a script; nothing for one the site does not have. */
export function CmsForm(props: CmsFormProps): JSXOutput {
  const node = formNode(props)
  return node ? render(node) : null
}
