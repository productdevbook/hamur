/**
 * The web side of the neutral test layer (`@hamur/ui-behavior-tests/neutral`): turns neutral
 * elements into DOM nodes (`@hamur/ui-web`'s custom elements and native tags) and keeps them
 * up to date, with the flushing helpers the upstream tests need. It imports no package of the
 * repository: a part is any class that extends `HTMLElement`.
 */
import { afterEach, beforeEach, vi } from 'vitest'
import {
  configure,
  fireEvent as domFireEvent,
  screen,
  waitFor as domWaitFor,
} from '@testing-library/dom'
import userEvent from '@testing-library/user-event'
import '@testing-library/jest-dom/vitest'
import './web-jsdom-internals'
import { commitEffects, createHookInstance, disposeEffects, renderWithHooks } from './hooks'
import type { HookInstance } from './hooks'
import { createConverter } from './convert'
import type { NodeAdapter } from './convert'
import { frameSensitiveTests } from './frameSensitive'
import { installNeutralMatchers } from './matchers'

installNeutralMatchers()

// A form whose submit no handler prevented would navigate the test's page and end the run; the
// five's tests run in the same page, so a submit that reaches the window is stopped there.
window.addEventListener('submit', (event) => event.preventDefault())

export { screen }
export const isJSDOM = /jsdom/.test(window.navigator.userAgent)

;(globalThis as { BASE_UI_ANIMATIONS_DISABLED?: boolean }).BASE_UI_ANIMATIONS_DISABLED = true

// Mirrors test/setupVitest.ts, which swaps jsdom's 16ms animation frames for a macrotask so that
// `await user.click()` (which yields a macrotask between steps) sees frame-deferred opens.
if (isJSDOM) {
  globalThis.requestAnimationFrame = (callback) => {
    setTimeout(() => callback(0), 0)
    return 0
  }
}

/** Switches that tests flip for themselves; reset after every test. */
export const harness = { skipFrameWait: false, skipMacrotaskWait: false }

const mounted: Array<() => void> = []

beforeEach(({ task }) => {
  if (frameSensitiveTests.includes(task.name)) {
    harness.skipFrameWait = true
    harness.skipMacrotaskWait = true
  }
})

afterEach(() => {
  harness.skipFrameWait = false
  harness.skipMacrotaskWait = false
  ;(globalThis as { BASE_UI_ANIMATIONS_DISABLED?: boolean }).BASE_UI_ANIMATIONS_DISABLED = true
  vi.resetAllMocks()
  let error: unknown
  while (mounted.length) {
    try {
      mounted.pop()!()
    } catch (caught) {
      error ??= caught
    }
  }
  if (error) {
    throw error
  }
})

/**
 * Resolves once the renderer and the elements have settled: a part writes its options to its
 * instance in a microtask, and the instance's own update follows in another.
 */
export async function flush() {
  for (let i = 0; i < 4; i += 1) {
    await Promise.resolve()
  }
}

configure({
  asyncWrapper: async (callback) => {
    const result = await callback()
    await flush()
    if (!vi.isFakeTimers() && !harness.skipMacrotaskWait) {
      await new Promise((resolve) => {
        setTimeout(resolve, 0)
      })
      if (!isJSDOM && !harness.skipFrameWait) {
        await new Promise((resolve) => {
          requestAnimationFrame(resolve)
          setTimeout(resolve, 40)
        })
      }
    }
    return result
  },
})

/** `@testing-library/react` drains a macrotask after each `waitFor`, which upstream tests rely on. */
export const waitFor: typeof domWaitFor = async (callback, options) => {
  const result = await domWaitFor(callback, options)
  if (!vi.isFakeTimers()) {
    await new Promise((resolve) => {
      setTimeout(resolve, 0)
    })
  }
  return result
}

export async function act(callback: () => unknown) {
  await callback()
  await flush()
}

export function randomStringValue() {
  return `r${Math.random().toString(36).slice(2)}`
}

const BUBBLING_COUNTERPARTS: Record<string, string> = {
  mouseEnter: 'mouseOver',
  mouseLeave: 'mouseOut',
  pointerEnter: 'pointerOver',
  pointerLeave: 'pointerOut',
}

/**
 * `fireEvent.<anything>` from `@testing-library/dom` followed by a flush, as React's `fireEvent`
 * does. React's `onChange` of a text control runs for the `input` and the `change` event, so
 * `fireEvent.change` on one also dispatches `input`.
 */
export const fireEvent: any = new Proxy(
  Object.assign(async (element: Element | Window | Document, event: Event) => {
    const result = domFireEvent(element as Element, event)
    await flush()
    return result
  }, {}),
  {
    get(target, property, receiver) {
      if (property in target) {
        return Reflect.get(target, property, receiver)
      }
      const fire = (domFireEvent as any)[property]
      if (typeof fire !== 'function') {
        return fire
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
          await flush()
          return result
        }
      }
      const bubbling = BUBBLING_COUNTERPARTS[property as string]
      return async (element: Element, init?: object) => {
        const result = fire(element, init)
        if (bubbling) {
          ;(domFireEvent as any)[bubbling](element, init)
        } else if (property === 'focus') {
          domFireEvent.focusIn(element, init)
        } else if (property === 'blur') {
          domFireEvent.focusOut(element, init)
        }
        await flush()
        return result
      }
    },
  },
)

// ---- the nodes ----

const FRAGMENT = Symbol('web.fragment')
const HOST = Symbol('web.host')

interface HostType {
  [HOST]: true
  fn: (props: any) => unknown
}

interface VNode {
  type: unknown
  props: Record<string, any>
  children: unknown[]
  key: unknown
}

const isVNode = (value: unknown): value is VNode =>
  typeof value === 'object' && value !== null && 'children' in value && 'props' in value

const isPart = (type: unknown): type is new () => HTMLElement =>
  typeof type === 'function' && (type as { prototype?: unknown }).prototype instanceof HTMLElement

interface Listener {
  type: string
  listener: EventListener
  capture: boolean
}

/** A node of the tree that is mounted: what it owns in the DOM, and what it rendered. */
interface Instance {
  vnode: VNode | string
  kind: 'text' | 'element' | 'fragment' | 'host'
  /** The node of a text or an element. */
  dom?: Node
  /** The marker after a fragment's or a host's nodes. */
  end?: Comment
  children: Instance[]
  /** The children by slot, with `null` for an empty one. */
  slots?: Array<Instance | null>
  host?: { hooks: HookInstance; fn: (props: any) => unknown; dead: boolean; pending: boolean }
  listeners: Map<string, Listener>
  props: Record<string, any>
}

const UNITLESS = new Set([
  'animationIterationCount',
  'aspectRatio',
  'columnCount',
  'columns',
  'fillOpacity',
  'flex',
  'flexGrow',
  'flexShrink',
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
const PROPERTIES = new Set([
  'value',
  'checked',
  'selected',
  'muted',
  'indeterminate',
  'defaultValue',
  'defaultChecked',
])
const ENUMERATED = new Set(['spellcheck', 'draggable', 'translate', 'contenteditable'])
const EVENT_NAMES: Record<string, string> = {
  doubleclick: 'dblclick',
  focus: 'focusin',
  blur: 'focusout',
}

function writeStyle(element: HTMLElement, before: any, next: any) {
  const style = element.style
  if (typeof next === 'string' || next === null || next === undefined) {
    style.cssText = (next as string | null | undefined) ?? ''
    return
  }
  if (before && typeof before === 'object') {
    for (const name of Object.keys(before)) {
      if (!(name in next)) {
        if (name.startsWith('--')) {
          style.removeProperty(name)
        } else {
          ;(style as any)[name] = ''
        }
      }
    }
  }
  for (const [name, value] of Object.entries(next)) {
    const text =
      typeof value === 'number' && value !== 0 && !name.startsWith('--') && !UNITLESS.has(name)
        ? `${value}px`
        : value == null
          ? ''
          : String(value)
    if (name.startsWith('--')) {
      style.setProperty(name, text)
    } else {
      ;(style as any)[name] = text
    }
  }
}

/** A React handler name as the event it listens to; a part's `on<Key>Change` is its `<key>change`. */
function listenerFor(element: HTMLElement, part: boolean, name: string, handler: Function) {
  const capture = name.endsWith('Capture')
  const bare = capture ? name.slice(2, -7) : name.slice(2)
  const lower = bare.toLowerCase()
  if (part && /^[A-Z][A-Za-z]*Change$/.test(bare)) {
    return {
      type: lower,
      capture,
      // A native event of the same name (`fullscreenchange`) bubbling through the part is not its change.
      listener: ((event: Event) => {
        if (!(event instanceof CustomEvent)) return
        // A change with no details (an Image's loading status) is called with its value alone.
        const { value, details } = event.detail ?? {}
        if (details === undefined) handler(value)
        else handler(value, details)
      }) as EventListener,
    }
  }
  let type = EVENT_NAMES[lower] ?? lower
  if (
    lower === 'change' &&
    (element.tagName === 'TEXTAREA' ||
      (element.tagName === 'INPUT' &&
        !['checkbox', 'radio', 'file'].includes((element as HTMLInputElement).type)))
  ) {
    type = 'input'
  }
  return { type, capture, listener: handler as EventListener }
}

function writeProp(instance: Instance, element: HTMLElement, name: string, before: any, next: any) {
  // A native part's option that is a property (`.onAction`, `.value`), as `nativePart` names it.
  if (name.startsWith('.')) {
    ;(element as any)[name.slice(1)] = next
    return
  }
  const part = isPart((instance.vnode as VNode).type)
  // A callback option (`onFormSubmit`) is the part's property; `on<Key>Change` is its event.
  const callback =
    part && !name.endsWith('Change') && name in element && !(name in HTMLElement.prototype)
  if (/^on[A-Z]/.test(name) && !callback) {
    const held = instance.listeners.get(name)
    if (held) {
      element.removeEventListener(held.type, held.listener, held.capture)
      instance.listeners.delete(name)
    }
    if (typeof next === 'function') {
      const entry = listenerFor(element, part, name, next)
      element.addEventListener(entry.type, entry.listener, entry.capture)
      instance.listeners.set(name, entry)
    }
    return
  }
  if (name === 'className') {
    if (typeof next !== 'function') {
      if (next == null) {
        element.removeAttribute('class')
      } else {
        element.setAttribute('class', String(next))
      }
    }
    return
  }
  if (name === 'style') {
    writeStyle(element, before, next)
    return
  }
  if (name === 'dangerouslySetInnerHTML') {
    // eslint-disable-next-line no-underscore-dangle -- React's prop shape
    element.innerHTML = next?.__html ?? ''
    return
  }
  if (name === 'autoFocus') {
    return
  }
  // An unset `render` (`render={undefined}`) renders the part's own element.
  if (name === 'render' && next != null) {
    throw new Error(
      'Base UI web: a custom element has no `render` prop. Put the native child inside the part, ' +
        'or list the test as a divergence.',
    )
  }
  if (name === 'render') {
    return
  }
  // A `default<Key>` the primitive declares itself (a popup's `defaultOpen`) is an option of its own.
  if (part && /^default[A-Z]/.test(name) && !(name in element)) {
    // A controlled option's attribute is its default: `defaultChecked` is the attribute `checked`.
    const key = name.charAt(7).toLowerCase() + name.slice(8)
    const attribute = key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)
    const observed = (element.constructor as { observedAttributes?: string[] }).observedAttributes
    // A default no attribute holds (a CheckboxGroup's array) is the property, read as the default.
    if (!observed?.includes(attribute) && key in element) {
      // A render's new array of the same values (`defaultValue={['one']}`) is the same default.
      if (before === undefined || !sameContent(before, next)) {
        ;(element as any)[key] = next
      }
      return
    }
    if (next === undefined || next === null || next === false) {
      element.removeAttribute(attribute)
      // A boolean whose default is true (a FocusTrap's `active`) reads false from `"false"`.
      if (next === false && (element as any)[key] === true) {
        element.setAttribute(attribute, 'false')
      }
    } else {
      element.setAttribute(attribute, next === true ? '' : String(next))
    }
    return
  }
  if (part && name in element && !(name in HTMLElement.prototype) && hasSetter(element, name)) {
    ;(element as any)[name] = next
    return
  }
  if (PROPERTIES.has(name) || (!part && name === 'value')) {
    ;(element as any)[name] = next ?? (name === 'value' ? '' : false)
    return
  }
  const attribute =
    name === 'htmlFor'
      ? 'for'
      : name.includes('-') || element.namespaceURI === SVG
        ? name
        : name.toLowerCase()
  const text = /^(aria|data)-/.test(attribute) || ENUMERATED.has(attribute)
  if (next === undefined || next === null || (next === false && !text)) {
    element.removeAttribute(attribute)
  } else {
    element.setAttribute(attribute, next === true && !text ? '' : String(next))
  }
}

function sameContent(a: unknown, b: unknown) {
  if (Object.is(a, b)) {
    return true
  }
  if (typeof a !== 'object' || a === null || typeof b !== 'object' || b === null) {
    return false
  }
  try {
    return JSON.stringify(a) === JSON.stringify(b)
  } catch {
    return false
  }
}

/** Whether the element's property can be written: a form control's `form` is read-only. */
function hasSetter(element: object, name: string) {
  for (let proto = element; proto; proto = Object.getPrototypeOf(proto)) {
    const descriptor = Object.getOwnPropertyDescriptor(proto, name)
    if (descriptor) return Boolean(descriptor.set || descriptor.writable)
  }
  return true
}

function setRef(ref: any, value: Element | null) {
  if (typeof ref === 'function') {
    ref(value)
  } else if (ref && typeof ref === 'object') {
    ref.current = value
  }
}

/** The children as slots: an empty child (`false`, `null`) keeps its slot, as React does, so an unkeyed sibling after it keeps its identity when it appears or goes. */
function normalize(children: unknown[]): Array<VNode | string | null> {
  const out: Array<VNode | string | null> = []
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || typeof child === 'boolean') {
      out.push(null)
      continue
    }
    if (typeof child === 'function') {
      continue
    }
    out.push(isVNode(child) ? child : String(child))
  }
  return out
}

const keyOf = (vnode: VNode | string) => (typeof vnode === 'string' ? null : (vnode.key ?? null))
const typeOf = (vnode: VNode | string) => (typeof vnode === 'string' ? 'text' : vnode.type)

function domNodes(instance: Instance): Node[] {
  return instance.dom ? [instance.dom] : [...instance.children.flatMap(domNodes), instance.end!]
}

const SVG = 'http://www.w3.org/2000/svg'

/** An `<svg>` and the elements inside one are in the SVG namespace, as React and the HTML parser make them. */
const inSvg = (type: string, parent: Node | null) =>
  type === 'svg' || (parent?.namespaceURI === SVG && parent.nodeName !== 'foreignObject')

function create(vnode: VNode | string, parent: Node | null = null): Instance {
  const base = { vnode, children: [], listeners: new Map(), props: {} }
  if (typeof vnode === 'string') {
    return { ...base, kind: 'text', dom: document.createTextNode(vnode) }
  }
  if (vnode.type === FRAGMENT) {
    return { ...base, kind: 'fragment', end: document.createComment('') }
  }
  if ((vnode.type as Partial<HostType>)?.[HOST]) {
    return {
      ...base,
      kind: 'host',
      end: document.createComment(''),
      host: {
        hooks: undefined as unknown as HookInstance,
        fn: (vnode.type as HostType).fn,
        dead: false,
        pending: false,
      },
    }
  }
  const element = isPart(vnode.type)
    ? new vnode.type()
    : inSvg(vnode.type as string, parent)
      ? document.createElementNS(SVG, vnode.type as string)
      : document.createElement(vnode.type as string)
  return { ...base, kind: 'element', dom: element }
}

/** The hosts whose effects wait for the render that holds them to end: as in React, an effect runs once the whole tree is in the document. */
const commits: Instance[] = []
let holding = 0
function hold(run: () => void) {
  holding += 1
  try {
    run()
  } finally {
    holding -= 1
    if (!holding) {
      for (const host of commits.splice(0)) {
        if (!host.host!.dead) {
          commitEffects(host.host!.hooks)
        }
      }
    }
  }
}

const queue = new Set<Instance>()
let scheduled = false
function schedule(instance: Instance) {
  if (instance.host!.pending || instance.host!.dead) {
    return
  }
  instance.host!.pending = true
  queue.add(instance)
  if (!scheduled) {
    scheduled = true
    queueMicrotask(() => {
      scheduled = false
      const batch = [...queue]
      queue.clear()
      hold(() => {
        for (const host of batch) {
          host.host!.pending = false
          if (!host.host!.dead) {
            renderHost(host)
          }
        }
      })
    })
  }
}

let rendering: Instance | undefined

/** The parent of the function component that is rendering: a hook finds the elements around it from there. */
export function hostParent() {
  return rendering?.end?.parentNode ?? null
}

function renderHost(instance: Instance) {
  const state = instance.host!
  const props = (instance.vnode as VNode).props.p
  const before = rendering
  rendering = instance
  let result
  try {
    result = renderWithHooks(state.hooks, () => state.fn(props))
  } finally {
    rendering = before
  }
  reconcile(instance.end!.parentNode!, instance, normalize([converter.node(result)]))
  if (holding) {
    commits.push(instance)
  } else {
    commitEffects(state.hooks)
  }
}

/** Brings `owner`'s children to `next`, in the DOM before the owner's end marker (or last). */
function reconcile(parent: Node, owner: Instance, slots: Array<VNode | string | null>) {
  const previous = owner.children
  const previousSlots = owner.slots ?? previous
  const used = new Set<Instance>()
  const same = (candidate: Instance | null | undefined, vnode: VNode | string) =>
    Boolean(candidate) &&
    !used.has(candidate!) &&
    keyOf(candidate!.vnode) === keyOf(vnode) &&
    typeOf(candidate!.vnode) === typeOf(vnode)
  const placed = slots.map((vnode, index) => {
    if (vnode === null) {
      return null
    }
    // An unkeyed child keeps the place it had from the start of the list, or from its end (a button after a list that grows).
    const fromEnd = previousSlots[previousSlots.length - (slots.length - index)]
    const match =
      (keyOf(vnode) === null && same(previousSlots[index], vnode)
        ? previousSlots[index]
        : undefined) ??
      (keyOf(vnode) === null
        ? same(fromEnd, vnode)
          ? fromEnd
          : undefined
        : previous.find((candidate) => same(candidate, vnode)))
    if (match) {
      used.add(match)
    }
    return match ?? create(vnode, parent.nodeType === Node.ELEMENT_NODE ? parent : null)
  })
  owner.slots = placed
  const next = slots.filter((vnode): vnode is VNode | string => vnode !== null)
  const result = placed.filter((instance): instance is Instance => instance !== null)
  for (const instance of previous) {
    if (!used.has(instance)) {
      unmount(instance)
    }
  }
  owner.children = result
  // Backwards, so each instance goes before the one placed after it.
  let cursor: Node | null = owner.end ?? null
  for (let i = result.length - 1; i >= 0; i -= 1) {
    const instance = result[i]
    const fresh = !used.has(instance)
    if (fresh && instance.end) {
      parent.insertBefore(instance.end, cursor)
    }
    update(instance, next[i], fresh)
    const nodes = domNodes(instance)
    for (let n = nodes.length - 1; n >= 0; n -= 1) {
      // A node its part moved (a portal in its container, an absent part's children put aside)
      // stays where the part keeps it.
      const at = nodes[n].parentNode
      if (at && at !== parent) {
        continue
      }
      // Nodes a part put beside these (the popup's focus guards) stay between them: only an order the
      // list does not have moves a node, as a move disconnects and binds its subtree again.
      if (
        nodes[n].parentNode !== parent ||
        (cursor !== null &&
          !(nodes[n].compareDocumentPosition(cursor) & Node.DOCUMENT_POSITION_FOLLOWING))
      ) {
        parent.insertBefore(nodes[n], cursor)
      }
      // A part that moves itself when it connects (a portal into its container) has left `parent`.
      if (nodes[n].parentNode === parent) {
        cursor = nodes[n]
      }
    }
  }
}

function update(instance: Instance, vnode: VNode | string, fresh: boolean) {
  const before = instance.vnode
  instance.vnode = vnode
  if (instance.kind === 'text') {
    if (before !== vnode) {
      ;(instance.dom as Text).data = vnode as string
    }
    return
  }
  const node = vnode as VNode
  if (instance.kind === 'element') {
    const element = instance.dom as HTMLElement
    const last = instance.props
    const props: Record<string, any> = {}
    for (const name of Object.keys(node.props)) {
      if (name !== 'ref') {
        props[name] = node.props[name]
      }
    }
    for (const name of new Set([...Object.keys(last), ...Object.keys(props)])) {
      if (fresh || !Object.is(last[name], props[name])) {
        writeProp(instance, element, name, last[name], props[name])
      }
    }
    instance.props = props
    reconcile(element, instance, normalize(node.children))
    const ref = node.props.ref
    if (fresh || (before as VNode).props.ref !== ref) {
      if (!fresh) {
        setRef((before as VNode).props.ref, null)
      }
      setRef(ref, element)
    }
    if (fresh && node.props.autoFocus) {
      queueMicrotask(() => element.focus())
    }
    return
  }
  if (instance.kind === 'fragment') {
    reconcile(instance.end!.parentNode!, instance, normalize(node.children))
    return
  }
  if (fresh) {
    instance.host!.hooks = createHookInstance(() => schedule(instance))
  }
  renderHost(instance)
}

function unmount(instance: Instance) {
  for (const child of instance.children) {
    unmount(child)
  }
  if (instance.kind === 'host') {
    instance.host!.dead = true
    disposeEffects(instance.host!.hooks)
  } else if (instance.kind === 'element') {
    setRef((instance.vnode as VNode).props.ref, null)
    for (const held of instance.listeners.values()) {
      ;(instance.dom as HTMLElement).removeEventListener(held.type, held.listener, held.capture)
    }
  }
  const own = instance.dom ?? instance.end
  own?.parentNode?.removeChild(own)
}

/**
 * A part whose element is a native control (`<Toggle>A</Toggle>`) is written as the web author
 * writes it: the part's element around the control (`<hamur-toggle><button>A</button>`). The
 * part's options and change events stay on the part; every other prop, the children and the ref
 * go to the control, which gets the part's attributes and listeners.
 */
function wrapNative(
  type: new () => HTMLElement,
  nativeTag: string,
  props: Record<string, any>,
  children: unknown[],
  key: unknown,
): VNode {
  const own: Record<string, any> = {}
  const native: Record<string, any> = {}
  const observed = (type as { observedAttributes?: string[] }).observedAttributes ?? []
  for (const [name, value] of Object.entries(props)) {
    // A default the part has no attribute for (an Input's `defaultValue`) is the control's own.
    const attribute = name.charAt(7).toLowerCase() + name.slice(8)
    // A wrapper that is not form-associated has no form owner of its own: `form` is the control's.
    const formOwner = name !== 'form' || (type as { formAssociated?: boolean }).formAssociated
    const option =
      (name in type.prototype && !(name in HTMLElement.prototype) && formOwner) ||
      (/^default[A-Z]/.test(name) &&
        observed.includes(attribute.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`))) ||
      // A default no attribute holds (a DataTable's `defaultSort`) that the control has no property for.
      (/^default[A-Z]/.test(name) &&
        attribute in type.prototype &&
        !(name in document.createElement(nativeTag))) ||
      /^on[A-Z][A-Za-z]*Change$/.test(name)
    ;(option ? own : native)[name] = value
  }
  const control: VNode = { type: nativeTag, props: native, children, key: null }
  return { type, props: own, children: [control], key }
}

interface NativePartType {
  tag: string
  dataSlot: string
  options: readonly string[]
}

const isNativePart = (type: unknown): type is NativePartType =>
  typeof type === 'object' && type !== null && 'dataSlot' in type && 'tag' in type

/**
 * A part whose element is the author's native one (a DataTable's `<tr data-slot="data-table-row">`):
 * its options are the element's attributes, `"false"` for a false boolean, and its properties for
 * a value or a callback.
 */
function nativePart(
  type: NativePartType,
  props: Record<string, any>,
  children: unknown[],
  key: unknown,
): VNode {
  const rendered = plainElement(props.render)
  const own: Record<string, any> = { 'data-slot': type.dataSlot }
  for (const [name, value] of Object.entries(props)) {
    if (name === 'render' && rendered) continue
    if (!type.options.includes(name)) own[name] = value
    else if (value === undefined) continue
    else if (name === 'value' || typeof value === 'function' || typeof value === 'object')
      own[`.${name}`] = value
    else own[name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)] = String(value)
  }
  return {
    type: rendered?.type ?? type.tag,
    props: { ...rendered?.props, ...own },
    children,
    key,
  }
}

/** The element a `render` of a plain element with no children of its own renders, if it is one. */
function plainElement(render: unknown): (VNode & { type: string }) | undefined {
  if (typeof render !== 'function') return undefined
  const rendered = render({}) as VNode | undefined
  if (!rendered || typeof rendered.type !== 'string' || rendered.children.length > 0)
    return undefined
  return rendered as VNode & { type: string }
}

const adapter: NodeAdapter = {
  Fragment: FRAGMENT,
  isComponent: (type) => typeof type !== 'function' || isPart(type),
  host(fn) {
    return { [HOST]: true, fn } satisfies HostType
  },
  props: (_type, props) => ({ ...props }),
  h(type, props, children) {
    const { key, children: own, ...rest } = props
    const list = children.length ? children : own === undefined ? [] : [own]
    if (isNativePart(type)) return nativePart(type, rest, list, key ?? null)
    const nativeTag = isPart(type) ? (type as { nativeTag?: string }).nativeTag : undefined
    if (nativeTag) {
      // A `render` of a plain element (`render={<div />}`) is the native child the author writes.
      const rendered = plainElement(rest.render)
      if (rendered) {
        const { render: _, ...own } = rest
        return wrapNative(
          type as new () => HTMLElement,
          rendered.type,
          { ...rendered.props, ...own },
          list,
          key ?? null,
        )
      }
      return wrapNative(type as new () => HTMLElement, nativeTag, rest, list, key ?? null)
    }
    return { type, props: rest, children: list, key: key ?? null } satisfies VNode
  },
}

export const converter = createConverter(adapter)

export interface RenderResult {
  container: HTMLElement
  user: ReturnType<typeof userEvent.setup>
  setProps(next: Record<string, unknown>): Promise<void>
  unmount(): void
}

/** Mounts `factory(props)`, the neutral elements of one test, in a container of the document. */
export async function mount(
  factory: (props: any) => unknown,
  props: Record<string, unknown>,
  options?: { container?: HTMLElement },
): Promise<RenderResult> {
  const container = options?.container ?? document.body.appendChild(document.createElement('div'))
  let current = props
  const root = create({ type: FRAGMENT, props: {}, children: [], key: null })
  container.append(root.end!)
  const render = () => hold(() => reconcile(container, root, normalize([factory(current)])))
  render()
  let done = false
  const unmountTree = () => {
    if (done) {
      return
    }
    done = true
    unmount(root)
    if (!options?.container) {
      container.remove()
    }
  }
  mounted.push(unmountTree)
  await flush()
  // As `@testing-library/react` renders inside `act`: it ends with a macrotask, so a popup's
  // initial focus, queued for the next frame, has landed.
  if (isJSDOM && !vi.isFakeTimers() && !harness.skipMacrotaskWait) {
    await new Promise((resolve) => {
      setTimeout(resolve, 0)
    })
  }
  // A browser's frame is real: an open dialog waits for it, or a test that moves focus right after the render is pulled into the popup.
  if (
    !isJSDOM &&
    !vi.isFakeTimers() &&
    !harness.skipFrameWait &&
    document.querySelector('[role="dialog"]')
  ) {
    await new Promise((resolve) => {
      requestAnimationFrame(resolve)
      setTimeout(resolve, 40)
    })
  }
  return {
    container,
    user: userEvent.setup(),
    async setProps(next) {
      current = { ...current, ...next }
      render()
      await flush()
    },
    unmount: unmountTree,
  }
}
