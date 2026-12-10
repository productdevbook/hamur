import type { VNode } from 'vue'
import type { PartLife, RootCapability } from './primitive'

const LABELLING: Record<string, string> = {
  ariaLabel: 'aria-label',
  ariaLabelledby: 'aria-labelledby',
  'aria-label': 'aria-label',
  'aria-labelledby': 'aria-labelledby',
}

/** The attributes the slot writes itself, from the author's or not at all. */
const HIDDEN = new Set(Object.values(LABELLING))

/** `attrs` without the author's `aria-label` and `aria-labelledby`, which the slot writes itself. */
export const hideLabelling = (attrs: Record<string, any>) =>
  new Proxy(attrs, {
    get: (target, key: string) => (HIDDEN.has(key) ? undefined : target[key]),
    has: (target, key: string) => !HIDDEN.has(key) && key in target,
    ownKeys: (target) => Reflect.ownKeys(target).filter((key) => !HIDDEN.has(key as string)),
    getOwnPropertyDescriptor: (target, key: string) =>
      HIDDEN.has(key) ? undefined : Reflect.getOwnPropertyDescriptor(target, key),
  })

/** `props` with the slot props `ariaLabel` and `ariaLabelledby` read from the author's attributes. */
export const readLabelling = (
  props: Record<string, any>,
  attrs: Record<string, any>,
  own?: (key: string) => unknown,
) =>
  new Proxy(props, {
    get: (target, key: string) => own?.(key) ?? target[key] ?? attrs[LABELLING[key]],
  })

/**
 * The capability of a root the author names with `aria-label` or `aria-labelledby`: the slot's
 * own name (`labels.root`) applies only while it has neither.
 */
export const labelledRoot: RootCapability = {
  props: {},
  setup: (_instance, _props, attrs) => ({
    attrs: hideLabelling,
    props: (props) => readLabelling(props, attrs),
    after: () => [],
  }),
}

/**
 * The text of slot nodes outside `aria-hidden` elements and components of type `skip`: what names
 * a trigger on the server and while hydrating, before its element is read.
 */
export function getSlotText(nodes: unknown, skip?: unknown): string {
  if (typeof nodes === 'string' || typeof nodes === 'number') return String(nodes)
  if (Array.isArray(nodes)) return nodes.map((node) => getSlotText(node, skip)).join('')
  if (nodes && typeof nodes === 'object') {
    const vnode = nodes as VNode
    const hidden = vnode.props?.['aria-hidden']
    if (vnode.type === skip || hidden === true || hidden === 'true') return ''
    const children = vnode.children as unknown
    if (typeof children === 'string' || Array.isArray(children)) return getSlotText(children, skip)
    if (children && typeof (children as { default?: unknown }).default === 'function') {
      return getSlotText((children as { default(): unknown }).default(), skip)
    }
  }
  return ''
}

/**
 * The life of a part that takes `aria-label` and `aria-labelledby` from the author's attributes
 * (they are slot props the primitive reads, which Vue does not declare). With `text`, the part's
 * `text` prop is its default slot's text, read before the part evaluates its slot.
 */
export const labelledLife = (text?: { slot: string; skip?: () => unknown }): PartLife => {
  return (instance, props, attrs) => {
    let content = ''
    return {
      attrs: hideLabelling(attrs),
      props: readLabelling(props, attrs, (key) => (text && key === 'text' ? content : undefined)),
      children: text
        ? (slot) => {
            if (!slot) {
              content = ''
              return slot
            }
            const { state } = instance
              .part(text.slot as never)
              .evaluate({} as never, { read: (cell: { get(): unknown }) => cell.get() } as never)
            const nodes = slot({ state })
            content = getSlotText(nodes, text.skip?.())
            return () => nodes
          }
        : undefined,
    }
  }
}
