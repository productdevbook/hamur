import { cloneVNode, computed, defineComponent, h } from 'vue'
import type { ComputedRef, PropType, Ref, VNode, VNodeChild } from 'vue'
import {
  ATTRIBUTE_NAMES,
  EVENT_NAMES,
  getStateAttributes,
  mergeClassNames,
  mergeProps,
} from '@hamur/ui-core'
import type { Props, PropsInput, StateAttributesMapping } from '@hamur/ui-core'
import { isHydrating, isServerRendering } from './server'
import { resolveElementTarget, toElement } from './primitive'

export { resolveElementTarget }

export type RenderProp<State> = VNode | ((props: Props, state: State) => VNode)

/** Converts neutral props to what `h()` expects. */
export function toVueProps(props: Props): Props {
  const out: Props = {}
  for (const key of Object.keys(props)) {
    const value = props[key]
    if (key === 'className') {
      out.class = value
    } else if (/^on[A-Z]/.test(key)) {
      // `onKeyDown` would otherwise listen for `key-down`.
      const capture = key.endsWith('Capture')
      const name = capture ? key.slice(0, -7) : key
      out[`on${name[2]}${name.slice(3).toLowerCase()}${capture ? 'Capture' : ''}`] = value
    } else {
      out[ATTRIBUTE_NAMES[key] ?? key] = value
    }
  }
  return out
}

const NEUTRAL_EVENTS: Record<string, string> = {}
for (const name of EVENT_NAMES) {
  NEUTRAL_EVENTS[`on${name[0]}${name.slice(1).toLowerCase()}`] = `on${name}`
}
// The DOM names the event `dblclick`, which the parts listen to as `onDblclick`.
NEUTRAL_EVENTS.onDoubleClick = 'onDblclick'

/** Converts attrs to neutral names, so user handlers merge with ours and pass through getters. */
function fromVueAttrs(attrs: Props): Props {
  const out: Props = {}
  for (const key of Object.keys(attrs)) {
    out[key === 'tabindex' ? 'tabIndex' : (NEUTRAL_EVENTS[key] ?? key)] = attrs[key]
  }
  return out
}

/** Marks where attrs merge in `props`, for getters that must see them. Defaults to the end. */
export const ATTRS: unique symbol = Symbol('attrs')

export interface RenderOptions<State> {
  state?: State | undefined
  attrs: Props
  render?: RenderProp<State> | undefined
  props?: (PropsInput | typeof ATTRS)[] | undefined
  mapping?: StateAttributesMapping<State> | undefined
  ref?: ((element: any) => void) | undefined
  children?: VNodeChild | (() => VNodeChild)
}

// A fresh wrapper on every render makes Vue clear the previous ref (with `null`) and set the new
// one, so a ref that writes to shared state flaps between `null` and the element, re-rendering
// whatever reads that state. Keyed by the ref function so a stable ref stays one wrapper.
const wrappedRefs = new WeakMap<(element: any) => void, (value: any) => void>()
function wrapRef(ref: (element: any) => void) {
  let wrapped = wrappedRefs.get(ref)
  if (!wrapped) {
    wrapped = (value: any) => ref(toElement(value))
    wrappedRefs.set(ref, wrapped)
  }
  return wrapped
}

function withChildren(vnode: VNode, children: VNodeChild) {
  // A `render` function that returns nothing renders nothing, as in React.
  if (vnode == null || vnode.children != null || children == null) {
    return vnode
  }
  const isElement = typeof vnode.type === 'string'
  return h(vnode.type as any, vnode.props, isElement ? (children as any) : () => children)
}

/**
 * Renders a consumer's slot in a component of its own. A Vue slot is a function: a part that
 * renders again calls it again, and every component it returns updates, because Vue cannot tell
 * that the new children are the same (React reuses the `children` elements and skips them). Here
 * the slot runs again only when its function changes (the consumer rendered again) or when
 * something it read changes, including the fields of the state it reads.
 */
const SlotBoundary = /* @__PURE__ */ defineComponent({
  name: 'SlotBoundary',
  inheritAttrs: false,
  props: {
    content: { type: Function as PropType<(state?: any) => VNode[]>, required: true },
    state: {
      type: null as unknown as PropType<Readonly<Ref<Record<string, unknown>>>>,
      default: undefined,
    },
  },
  setup(props) {
    // One computed per field: a slot that reads `state.open` renders again when `open` changes,
    // not when another field does, and a slot that reads no state does not render again for it.
    const fields = new Map<string, ComputedRef<unknown>>()
    const field = (key: string) => {
      let value = fields.get(key)
      if (!value) {
        value = computed(() => props.state!.value[key])
        fields.set(key, value)
      }
      return value.value
    }
    const keys = computed(() => (props.state ? Object.keys(props.state.value).join(',') : ''))

    return () => {
      let state: Record<string, unknown> | undefined
      if (props.state) {
        state = {}
        for (const key of keys.value ? keys.value.split(',') : []) {
          Object.defineProperty(state, key, { enumerable: true, get: () => field(key) })
        }
      }
      const children = props.content(state)
      // One child renders as itself rather than in a fragment, which would add empty text nodes.
      return Array.isArray(children) && children.length === 1 ? children[0] : children
    }
  },
})

/** Renders `slot(state)` in a `SlotBoundary`; `state` is a ref of the part's state. */
export function renderSlotBoundary(
  slot: ((state?: any) => VNode[]) | undefined,
  state?: Readonly<Ref<Record<string, any>>>,
): VNode | undefined {
  return slot ? h(SlotBoundary, { content: slot, state }) : undefined
}

export function renderElement<State extends Record<string, any>>(
  tag: string,
  options: RenderOptions<State>,
) {
  const { state = {} as State, attrs, render, props = [], mapping, ref, children } = options
  // `className` is the only channel for a function: Vue normalizes a `class` function away.
  const { class: classAttr, className: classNameAttr, style: styleAttr, ...listeners } = attrs

  const neutralAttrs = fromVueAttrs(listeners)
  const inputs = props.includes(ATTRS) ? props : [...props, ATTRS]
  const merged = toVueProps(
    mergeProps(
      getStateAttributes(state, mapping),
      ...inputs.map((input) => (input === ATTRS ? neutralAttrs : (input as PropsInput))),
    ),
  )
  const className =
    typeof classNameAttr === 'function' ? classNameAttr(state) : (classNameAttr ?? classAttr)
  const style = typeof styleAttr === 'function' ? styleAttr(state) : styleAttr
  const out: Props = { ...merged, ref: ref && wrapRef(ref) }
  // The server renderer writes `class` and `style` even when empty, where a client render writes
  // neither, so an empty one is left out there, and in the hydration render, which Vue checks
  // against the server's markup (a part may have rendered its style on the server only). Client
  // renders keep them as they were: patching a style to none removes the whole attribute, with
  // what was set on it from outside.
  const omitEmpty = isServerRendering() || isHydrating()
  const mergedClass = mergeClassNames(merged.class, className)
  if (mergedClass || !omitEmpty) {
    out.class = mergedClass
  } else {
    delete out.class
  }
  const mergedStyle = { ...merged.style, ...style }
  if (Object.keys(mergedStyle).length > 0 || !omitEmpty) {
    out.style = mergedStyle
  } else {
    delete out.style
  }

  const content = () => (typeof children === 'function' ? children() : children)

  if (typeof render === 'function') {
    return withChildren(render(out, state), content())
  }
  if (render) {
    // The element's own props win over the part's, as upstream's `mergeProps(props, render.props)`
    // does. `cloneVNode` would let ours win; it already merges class, style and handlers.
    for (const key of Object.keys(render.props ?? {})) {
      if (key !== 'class' && key !== 'style' && key !== 'ref' && !/^on[A-Z]/.test(key)) {
        delete out[key]
      }
    }
    return cloneVNode(withChildren(render, content()), out, true)
  }
  if (tag === 'button') {
    out.type ??= 'button'
  }
  return h(tag, out, content() as any)
}
