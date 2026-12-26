/**
 * The Vue side of the neutral test layer (`@hamur/ui-behavior-tests/neutral`): turns neutral
 * elements into `h()` calls and supplies the Vue flushing helpers the upstream tests need.
 */
import {
  Fragment,
  Suspense,
  cloneVNode,
  defineComponent,
  h,
  isVNode,
  onBeforeUnmount,
  onMounted,
  onUpdated,
  shallowRef,
} from 'vue'
import {
  commitEffects,
  createConverter,
  createHookInstance,
  disposeEffects,
  isElement,
  renderWithHooks,
} from '@hamur/ui-behavior-tests/neutral'
import type { NodeAdapter } from '@hamur/ui-behavior-tests/neutral'
import { Suspense as NeutralSuspense } from '../../../../tests/ui/src/neutral/react'
import { installNeutralMatchers } from '../../../../tests/ui/src/neutral/matchers'
import { fireEvent as domFireEvent } from '@testing-library/dom'
import { beforeEach } from 'vitest'
import * as helpers from '../upstream/helpers'
import { frameSensitiveTests } from '../../../../tests/ui/src/neutral/frameSensitive'

// The helpers register jest-dom's matchers, which would replace the neutral ones.
installNeutralMatchers()

beforeEach(({ task }) => {
  if (frameSensitiveTests.includes(task.name)) {
    helpers.harness.skipFrameWait = true
    helpers.harness.skipMacrotaskWait = true
  }
})

export const { act, flush, isJSDOM, randomStringValue, screen, waitFor } = helpers
export const mount = helpers.render

/**
 * Vue skips a listener attached at or after the time an event reached the first listener on its
 * path (`event._vts`, in milliseconds). It guards against a listener patched in by a render that
 * ran in a microtask between two listeners, which browsers allow for native input only. A
 * script's `dispatchEvent` (every `fireEvent`) runs all listeners with no microtask in between, so
 * Vue attaches nothing during it, yet the guard still skips an ancestor's listener attached in the
 * event's millisecond: an element mounted by the previous event, or any element while fake timers
 * freeze `Date`. React has no such guard. Mark such events as reaching their first listener at the
 * end of time.
 */
const VUE_TIMESTAMP = '_vts'
const dispatchEvent = EventTarget.prototype.dispatchEvent
EventTarget.prototype.dispatchEvent = function dispatchWithoutVueTimestampGuard(event: Event) {
  const marked = event as unknown as Record<string, number | undefined>
  if (!marked[VUE_TIMESTAMP]) {
    marked[VUE_TIMESTAMP] = Number.MAX_SAFE_INTEGER
  }
  return dispatchEvent.call(this, event)
}

const BUBBLING_COUNTERPARTS: Record<string, string> = {
  mouseEnter: 'mouseOver',
  mouseLeave: 'mouseOut',
  pointerEnter: 'pointerOver',
  pointerLeave: 'pointerOut',
}

/**
 * `fireEvent.<anything>` from @testing-library/dom followed by a flush, as React's `fireEvent`
 * does. React's `onChange` of a text control runs for the `input` and the `change` event, so
 * `fireEvent.change` on one also dispatches `input` (what a Vue text control listens to).
 */
export const fireEvent = new Proxy(helpers.fireEvent, {
  get(target, property, receiver) {
    if (property in target) {
      return Reflect.get(target, property, receiver)
    }
    if (property === 'change') {
      return async (element: Element, init?: object) => {
        const result = domFireEvent.change(element, init)
        const type = (element as HTMLInputElement).type
        if (
          (element.tagName === 'INPUT' && !['checkbox', 'radio', 'file'].includes(type)) ||
          element.tagName === 'TEXTAREA'
        ) {
          domFireEvent.input(element, init)
        }
        await helpers.flush()
        return result
      }
    }
    const fire = (domFireEvent as any)[property]
    if (typeof fire !== 'function') {
      return fire
    }
    const bubbling = BUBBLING_COUNTERPARTS[property as string]
    if (bubbling) {
      return async (element: Element, init?: object) => {
        const result = fire(element, init)
        // As @testing-library/react does: React derives `onMouseEnter` of every ancestor from the
        // bubbling `mouseover`, where a native `mouseenter` listener only hears its own element.
        ;(domFireEvent as any)[bubbling](element, init)
        await helpers.flush()
        return result
      }
    }
    return async (...args: unknown[]) => {
      const result = fire(...args)
      await helpers.flush()
      return result
    }
  },
})

/** A component ref resolves to the exposed instance; take its DOM element. */
function elementOf(instance: any): HTMLElement | null {
  if (!instance) {
    return null
  }
  if (instance.rootRef) {
    return instance.rootRef.current
  }
  const el = instance.$el as HTMLElement
  return el?.getAttribute?.('data-testid') === 'base-ui-wrapper'
    ? el.querySelector<HTMLElement>('[data-testid="wrapped"]')
    : el
}

// React's unitless style properties; every other number gets `px` (Vue writes it as given).
const UNITLESS = new Set([
  'animationIterationCount',
  'aspectRatio',
  'columnCount',
  'columns',
  'fillOpacity',
  'flex',
  'flexGrow',
  'flexShrink',
  'flexPositive',
  'flexNegative',
  'flexOrder',
  'fontWeight',
  'gridArea',
  'gridColumn',
  'gridColumnEnd',
  'gridColumnStart',
  'gridRow',
  'gridRowEnd',
  'gridRowStart',
  'lineClamp',
  'lineHeight',
  'opacity',
  'order',
  'orphans',
  'scale',
  'stopOpacity',
  'strokeOpacity',
  'strokeWidth',
  'tabSize',
  'widows',
  'zIndex',
  'zoom',
])

function toVueStyle(style: unknown) {
  if (!style || typeof style !== 'object') {
    return style
  }
  const out: Record<string, unknown> = {}
  for (const [name, value] of Object.entries(style)) {
    out[name] =
      typeof value === 'number' && value !== 0 && !name.startsWith('--') && !UNITLESS.has(name)
        ? `${value}px`
        : value
  }
  return out
}

/**
 * A React handler name as a Vue listener prop of a DOM element. Vue hyphenates the name
 * (`onPointerDown` would listen for `pointer-down`), so the event is written lowercase.
 */
function domEventProp(tag: string, props: Record<string, any>, name: string) {
  const capture = name.endsWith('Capture')
  let event = (capture ? name.slice(2, -7) : name.slice(2)).toLowerCase()
  if (event === 'doubleclick') {
    event = 'dblclick'
  } else if (
    event === 'change' &&
    (tag === 'textarea' || (tag === 'input' && !['checkbox', 'radio', 'file'].includes(props.type)))
  ) {
    // React's `onChange` of a text control fires on every input.
    event = 'input'
  }
  return `on${event[0].toUpperCase()}${event.slice(1)}${capture ? 'Capture' : ''}`
}

// Props that carry nodes: a placeholder, the labels of `items`, a selected value with a `label`.
const CONVERTED_PROPS = new Set([
  'placeholder',
  'items',
  'filteredItems',
  'value',
  'defaultValue',
  'selectedValue',
])

const converted = new WeakMap<object, unknown>()

/**
 * Converts the neutral elements inside a prop value (also in arrays and plain objects). A value
 * with none stays as it is, and one with some converts once, so the same object (an item and the
 * value that selects it) stays the same object.
 */
function convertNodes(value: unknown): unknown {
  if (isElement(value)) {
    return converter.node(value)
  }
  const isArray = Array.isArray(value)
  if (
    !isArray &&
    !(value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype)
  ) {
    return value
  }
  if (converted.has(value as object)) {
    return converted.get(value as object)
  }
  converted.set(value as object, value)
  const entries: Array<[unknown, unknown, string?]> = isArray
    ? (value as unknown[]).map((entry) => [entry, convertNodes(entry)])
    : Object.keys(value as object).map((key) => {
        const entry = (value as Record<string, unknown>)[key]
        return [entry, convertNodes(entry), key]
      })
  let result: unknown = value
  if (entries.some(([before, after]) => before !== after)) {
    result = isArray
      ? entries.map(([, after]) => after)
      : Object.fromEntries(entries.map(([, after, key]) => [key, after]))
  }
  converted.set(value as object, result)
  return result
}

/**
 * A copy of a slot's vnode that has never been mounted. A slot here returns the vnodes converted
 * when its owner rendered, so a part that mounts its content again (a popup opening a second
 * time) gets vnodes that keep the node of their last mount. Vue's hydrating renderer, which every
 * `createApp` uses once a `createSSRApp` has run in the file (the server rendering tests), takes a
 * component vnode with a node for server markup and hydrates it.
 */
function unmounted(node: unknown): unknown {
  if (Array.isArray(node)) {
    return node.map(unmounted)
  }
  if (!isVNode(node)) {
    return node
  }
  const copy = cloneVNode(node)
  copy.el = null
  copy.anchor = null
  copy.component = null
  if (Array.isArray(copy.children)) {
    copy.children = copy.children.map(unmounted) as typeof copy.children
  }
  return copy
}

const adapter: NodeAdapter = {
  Fragment,
  renderTakesNode: true,
  functionChildren: true,
  h(type, props, children) {
    if (type === NeutralSuspense) return h(Suspense, null, { default: () => children })
    const { children: slot, ...rest } = props
    if (typeof slot === 'function') {
      // A function child takes the render state or the item. `Combobox.List` tells a function
      // that takes the item (rendered once for each) from a plain slot by the number of
      // parameters the consumer declared, so the wrapper declares them too.
      const wrapped = (...args: unknown[]) => slot(...args)
      Object.defineProperty(wrapped, 'length', { value: 2 })
      return h(type as any, rest, wrapped)
    }
    if (typeof type === 'string' || type === Fragment) {
      return h(type as any, rest, children.length ? (children as any) : undefined)
    }
    // A component takes its children as the default slot; a function among them (`Treegrid.Body`'s
    // row function next to its Empty) returns neutral elements, which convert when it is called.
    const slotted = children.map((child) =>
      typeof child === 'function' ? (...args: unknown[]) => converter.node(child(...args)) : child,
    )
    return h(type as any, rest, children.length ? () => slotted.map(unmounted) : undefined)
  },
  isComponent: (type) => typeof type !== 'function' || type === NeutralSuspense,
  host(fn) {
    return defineComponent({
      name: fn.name || 'Host',
      props: { p: { type: Object, required: true } },
      setup(props, { slots }) {
        const version = shallowRef(0)
        const instance = createHookInstance(() => {
          version.value += 1
        })
        // Effects of a function component run once its DOM is in place, and again after an update.
        onMounted(() => commitEffects(instance))
        onUpdated(() => commitEffects(instance))
        onBeforeUnmount(() => disposeEffects(instance))
        return () => {
          void version.value
          // As a `render` element, the part adds its children afterwards, as the default slot.
          const p =
            props.p.children === undefined && slots.default
              ? { ...props.p, children: slots.default() }
              : props.p
          return converter.node(renderWithHooks(instance, () => fn(p)))
        }
      },
    })
  },
  props(type, props) {
    const out: Record<string, any> = {}
    for (const [name, value] of Object.entries(props)) {
      if (name === 'className') {
        // A function is a Base UI className; Vue normalizes a `class` function away.
        out[typeof value === 'function' ? 'className' : 'class'] = value
      } else if (name === 'autoFocus' && typeof type === 'string') {
        // React focuses an `autoFocus` element when it mounts; it renders no attribute.
        if (value) {
          out.onVnodeMounted = (vnode: any) => vnode.el?.focus()
        }
      } else if (typeof type === 'string' && /^on[A-Z]/.test(name)) {
        out[domEventProp(type, props, name)] = value
      } else if (name === 'dangerouslySetInnerHTML') {
        // eslint-disable-next-line no-underscore-dangle -- React's prop shape
        out.innerHTML = value?.__html
      } else if (name === 'style') {
        out.style = toVueStyle(value)
      } else if (CONVERTED_PROPS.has(name)) {
        // Select and Combobox take nodes as a prop (a placeholder, the labels of `items`).
        out[name] = convertNodes(value)
      } else if (name === 'htmlFor') {
        out.for = value
      } else if (name === 'ref') {
        if (value === null || value === undefined) {
          continue
        }
        if (typeof type === 'function') {
          // A test-file function component: `ref` is an ordinary prop it forwards (React 19).
          out.ref = value
          continue
        }
        const fn =
          typeof value === 'function'
            ? value
            : (element: unknown) => {
                value.current = element
              }
        if (typeof type === 'string') {
          out.ref = fn
          continue
        }
        // A part that renders its element after mounting (Empty waits for items to register)
        // has no element when Vue sets the component ref, so resolve again as it updates.
        let last: HTMLElement | null | undefined
        const report = (instance: unknown) => {
          const element = elementOf(instance)
          if (element !== last) {
            last = element
            fn(element)
          }
        }
        out.ref = report
        out.onVnodeUpdated = (vnode: any) => {
          if (vnode.component && !vnode.component.isUnmounted) {
            report(vnode.component.exposeProxy ?? vnode.component.proxy)
          }
        }
      } else {
        out[name] = value
      }
    }
    return out
  },
}

export const converter = createConverter(adapter)

/**
 * Upstream's `renderToString(element)` of `createRenderer`: a server render with
 * `vue/server-renderer`, and `hydrate` with `createSSRApp`. Asynchronous, so the loader awaits
 * the calls (`awaitServerRender.mts`).
 */
export function renderToString(element: unknown, options?: { container?: HTMLElement }) {
  return helpers.renderToString(() => converter.node(element as any) as any, {}, options)
}
