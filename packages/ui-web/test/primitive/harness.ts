import type {
  ConformancePrimitive,
  PartSpec,
  RendererHarness,
  Slot,
  TreeSpec,
} from '@hamur/ui-behavior-tests/primitive'
import * as kernel from '@hamur/ui-core/primitive/index'
import { RENDER, defineParts } from '../../src/internals/primitive'
import { renderAttributes } from '../../src/server'
import { TAGS } from './conformance'

/** The suite's tests the elements have no spelling for: `render`, `className`. */
export const SKIPPED = [
  "renders each part's attributes, and an absent part not at all",
  "lets the author's value replace the slot's, directly and on a render element",
  "keeps the outer part's value through a part rendered by `render`",
  "lets the author's attribute win over the slot's",
  "merges an element's attributes and handlers, the element's attributes winning",
  "gives a class name function the part's state",
  "keeps the outer part's `data-slot` through `render` on the server and after hydration, with no warning",
  "calls a part's `watchProps` listener once the element shows its evaluation's style and class",
]

const kebab = (name: string) => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)
// A frame too: a part's exit waits one for its animations (`afterAnimations`).
const tick = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve)))

let sequence = 0
/** Each primitive gets its own prefix: a name is defined once per page. */
const prefixes = new WeakMap<ConformancePrimitive, string>()
const prefixOf = (primitive: ConformancePrimitive) => {
  if (!prefixes.has(primitive)) prefixes.set(primitive, `w${(sequence += 1)}`)
  return prefixes.get(primitive)!
}
const tagOf = (primitive: ConformancePrimitive, slot: Slot) =>
  `${prefixOf(primitive)}-conformance${slot === 'root' ? '' : `-${slot}`}`

const defined = new WeakMap<ConformancePrimitive, Map<string, number>>()
/** Defines the elements once per primitive, counting each element's renders by slot and key. */
function define(primitive: ConformancePrimitive) {
  if (defined.has(primitive)) return defined.get(primitive)!
  const counts = new Map<string, number>()
  defined.set(primitive, counts)
  const classes = defineParts(primitive, TAGS, {
    prefix: prefixOf(primitive),
  }) as unknown as Record<string, { prototype: Record<symbol, (...args: unknown[]) => void> }>
  for (const [name, element] of Object.entries(classes)) {
    const slot = name.toLowerCase()
    const render = element.prototype[RENDER]
    element.prototype[RENDER] = function (this: HTMLElement, ...args: unknown[]) {
      const key = this.getAttribute('data-key')
      const at = key === null ? slot : `${slot}:${key}`
      counts.set(at, (counts.get(at) ?? 0) + 1)
      return render.apply(this, args)
    }
  }
  return counts
}

/** The element's attributes for a part: its options as the root's attributes, and the spec's. */
function attributes(slot: Slot, tree: TreeSpec, spec: PartSpec = {}, key?: number) {
  const out: Record<string, string> = {}
  if (slot === 'root') {
    // `checked` is the current value, a property; `defaultChecked` is the attribute `checked`.
    for (const [name, value] of Object.entries(tree.options ?? {})) {
      if (name === 'checked' || value === false || value === undefined) continue
      const option = name.startsWith('default')
        ? name.charAt(7).toLowerCase() + name.slice(8)
        : name
      out[kebab(option)] = value === true ? '' : String(value)
    }
  }
  if (key !== undefined) {
    out.key = String(key)
    out['data-key'] = String(key)
  }
  for (const [name, value] of Object.entries(spec.props ?? {})) out[name] = String(value)
  return out
}

function create(primitive: ConformancePrimitive, tree: TreeSpec) {
  const element = (slot: Slot, spec?: PartSpec, key?: number) => {
    const part = document.createElement(tagOf(primitive, slot))
    const target = TAGS[slot] === 'button' ? document.createElement('button') : part
    if (target !== part) part.append(target)
    for (const [name, value] of Object.entries(attributes(slot, tree, spec, key)))
      (name === 'key' ? part : target).setAttribute(name, value)
    for (const [type, handler] of Object.entries(spec?.on ?? {}))
      target.addEventListener(type, handler)
    return part
  }
  const root = element('root', tree.root)
  if ('checked' in (tree.options ?? {}))
    (root as HTMLElement & { checked?: unknown }).checked = tree.options!.checked
  for (const key of tree.items ?? []) root.append(element('item', {}, key))
  if (tree.trigger) root.append(element('trigger', tree.trigger))
  if (tree.popup) root.append(element('popup', tree.popup))
  return root
}

function view(container: HTMLElement, primitive: ConformancePrimitive) {
  const counts = defined.get(primitive)!
  const root = () =>
    container.querySelector(tagOf(primitive, 'root')) as unknown as Record<string, unknown>
  return {
    container,
    renders: (slot: Slot, key?: number) =>
      counts.get(key === undefined ? slot : `${slot}:${key}`) ?? 0,
    async update(options: Record<string, unknown>) {
      for (const [name, value] of Object.entries(options)) root()[name] = value
      await tick()
    },
    async act(fn: () => void) {
      fn()
      await tick()
    },
    async unmount() {
      container.remove()
      await tick()
    },
  }
}

const markup = (primitive: ConformancePrimitive, tree: TreeSpec) => {
  const options = tree.options as never
  const tag = (slot: Slot, spec: PartSpec | undefined, inner = '', key?: number) => {
    const own = renderAttributes(
      primitive,
      slot,
      options,
      (key === undefined ? {} : { key }) as never,
    )
    const authored = Object.entries(attributes(slot, tree, spec, key))
      .map(([name, value]) => (value === '' ? name : `${name}="${value}"`))
      .join(' ')
    const name = tagOf(primitive, slot)
    return TAGS[slot] === 'button'
      ? `<${name}><button ${own} ${authored}>${inner}</button></${name}>`
      : `<${name} ${authored} ${own}>${inner}</${name}>`
  }
  const items = (tree.items ?? []).map((key) => tag('item', {}, '', key)).join('')
  const trigger = tree.trigger ? tag('trigger', tree.trigger) : ''
  const popup = tree.popup ? tag('popup', tree.popup) : ''
  return tag('root', tree.root, items + trigger + popup)
}

/** The conformance suite's harness over the web renderer: elements in place of components. */
export async function createWebHarness(): Promise<RendererHarness> {
  return {
    kernel,
    async mount(primitive, tree) {
      define(primitive)
      const container = document.createElement('div')
      document.body.append(container)
      container.append(create(primitive, tree))
      return view(container, primitive)
    },
    async renderToString(primitive, tree) {
      return markup(primitive, tree)
    },
    async hydrate(container, primitive) {
      // The server's markup may come from another copy of the primitive: its names are the ones.
      prefixes.set(primitive, container.firstElementChild!.localName.split('-')[0])
      define(primitive)
      return view(container, primitive)
    },
  }
}
