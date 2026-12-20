import { createComponent, createMemo, type Component } from "solid-js"
import { dynamic, type JSX } from "@solidjs/web"
import { formNode, type CmsFormProps, type FormNode } from "../form.ts"

export type { CmsFormProps }

const elements = new Map<string, Component<Record<string, unknown>>>()

function element(tag: string): Component<Record<string, unknown>> {
  let made = elements.get(tag)
  if (!made) elements.set(tag, (made = dynamic(() => tag, { static: true }) as Component<Record<string, unknown>>))
  return made
}

function render(node: FormNode): JSX.Element {
  if (typeof node === "string") return node
  const [tag, attributes, ...children] = node
  const props: Record<string, unknown> = { ...attributes }
  // A getter, so that each child is made inside its parent, in the order hydration claims the nodes.
  if (children.length) Object.defineProperty(props, "children", { get: () => children.map(render), enumerable: true })
  return createComponent(element(tag), props)
}

/** A form of the site, which posts without a script; nothing for one the site does not have. */
export function CmsForm(props: CmsFormProps): JSX.Element {
  return createMemo(() => {
    const node = formNode({ form: props.form, action: props.action, fields: props.fields })
    return node ? render(node) : undefined
  }) as unknown as JSX.Element
}
