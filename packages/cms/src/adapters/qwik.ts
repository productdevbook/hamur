import { jsx, type JSXOutput } from "@qwik.dev/core"
import { commentsNode, type CmsCommentsProps } from "../comments.ts"
import { formNode, type CmsFormProps, type FormNode } from "../form.ts"

export type { CmsCommentsProps, CmsFormProps }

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

/** The comments of an entry and the form that leaves one, which posts without a script, from what `useComments` gave; nothing where there are none and none can be sent. */
export function CmsComments(props: CmsCommentsProps): JSXOutput {
  const node = commentsNode(props)
  return node ? render(node) : null
}
