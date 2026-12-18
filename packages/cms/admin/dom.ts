/** An element of `doc` with attributes and children; `hamur-*` tags are the `@hamur/ui-web` elements `main.ts` defines. */
export function el(
  doc: Document,
  tag: string,
  attributes: Record<string, string | undefined> = {},
  children: Array<Node | string> = [],
): HTMLElement {
  const element = doc.createElement(tag)
  for (const [name, value] of Object.entries(attributes)) if (value !== undefined) element.setAttribute(name, value)
  element.append(...children)
  return element
}

/** A `<button>` inside `<hamur-button>`, which `run` answers. */
export function button(doc: Document, label: string, run: () => void, attributes: Record<string, string> = {}) {
  const native = el(doc, "button", { type: "button", ...attributes }, [label]) as HTMLButtonElement
  native.addEventListener("click", run)
  return { element: el(doc, "hamur-button", {}, [native]), native }
}

/** A `checkedchange` of a `<hamur-switch>` or `<hamur-checkbox>`: the value it changes to. */
export const checkedOf = (event: Event): boolean => Boolean((event as CustomEvent<{ value: unknown }>).detail?.value)
