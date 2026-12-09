const NATIVE = /^(button|a|input|textarea|select|img|svg|table|thead|tbody|tr|th|td)$/

/**
 * The markup of a web template as the five frameworks write the same part, for the server HTML
 * column (`scripts/ui/ssr-html/ssr-html.ts`): a part element is the slot's own tag (`tags[slot]`), and a
 * wrapper of a native control (`button`, `a`, `input`, `textarea`, `select`, an `img`, an `svg`, a table's elements) is dropped, its child
 * being the part, and a part of no tag (`''`, a popup's root) too. `nameOf(slot)` is the element name of a slot (`hamur-switch`, `hamur-switch-thumb`).
 * `authored` names the attributes the template's author writes on a part for the element to read
 * (an option's default: `checked`, `disabled`): the five have no such attribute, the slot writes
 * what the part shows. `transparent` names the elements the five render nothing for (a provider):
 * their children take their place. `native` names the `data-slot` of the parts whose element is the
 * author's native one: the attributes in `authored` are its options too.
 */
export function fiveMarkup(
  markup: string,
  tags: Record<string, string>,
  nameOf: (slot: string) => string,
  authored: readonly string[] = [],
  transparent: readonly string[] = [],
  native: readonly string[] = [],
): string {
  const slotOf = new Map(Object.keys(tags).map((slot) => [nameOf(slot), slot]))
  const template = document.createElement('template')
  template.innerHTML = markup
  const out = document.createElement('div')
  const convert = (node: Node): Node[] => {
    if (!(node instanceof Element)) return [node.cloneNode(true)]
    const slot = slotOf.get(node.localName)
    const children = [...node.childNodes].flatMap(convert)
    if (transparent.includes(node.localName)) return children
    if (slot === undefined) {
      const copy = node.cloneNode(false) as Element
      // A native part (a table's `<tr data-slot>`) carries its options as attributes, as a part element does.
      if (native.includes(copy.getAttribute('data-slot') ?? ''))
        for (const name of authored) copy.removeAttribute(name)
      copy.append(...children)
      return [copy]
    }
    const tag = tags[slot]
    // A root with no slot (a popup's) renders no element of its own.
    if (!tag || NATIVE.test(tag)) return children
    const element = document.createElement(tag)
    for (const { name, value } of node.attributes)
      if (!authored.includes(name)) element.setAttribute(name, value)
    element.append(...children)
    return [element]
  }
  out.append(...[...template.content.childNodes].flatMap(convert))
  return out.innerHTML
}
