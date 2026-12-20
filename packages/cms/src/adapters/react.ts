import { createElement, type ReactNode } from "react"
import { commentsNode, type CmsCommentsProps } from "../comments.ts"
import { formNode, type CmsFormProps, type FormNode } from "../form.ts"

export type { CmsCommentsProps, CmsFormProps }

const NAMES: Readonly<Record<string, string>> = {
  class: "className",
  enctype: "encType",
  minlength: "minLength",
  maxlength: "maxLength",
  tabindex: "tabIndex",
  autocomplete: "autoComplete",
  datetime: "dateTime",
}

function render(node: FormNode): ReactNode {
  if (typeof node === "string") return node
  const [tag, attributes, ...children] = node
  const props: {} = Object.fromEntries(Object.entries(attributes).map(([name, value]) => [NAMES[name] ?? name, value]))
  return createElement(tag, props, ...children.map(render))
}

/** A form of the site, which posts without a script; nothing for one the site does not have. */
export function CmsForm(props: CmsFormProps): ReactNode {
  const node = formNode(props)
  return node ? render(node) : null
}

/** The comments of an entry and the form that leaves one, which posts without a script, from what `useComments` gave; nothing where there are none and none can be sent. */
export function CmsComments(props: CmsCommentsProps): ReactNode {
  const node = commentsNode(props)
  return node ? render(node) : null
}
