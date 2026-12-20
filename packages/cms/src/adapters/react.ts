import { createElement, type ReactNode } from "react"
import { formNode, type CmsFormProps, type FormNode } from "../form.ts"

export type { CmsFormProps }

const NAMES: Readonly<Record<string, string>> = {
  class: "className",
  enctype: "encType",
  minlength: "minLength",
  maxlength: "maxLength",
  tabindex: "tabIndex",
  autocomplete: "autoComplete",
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
