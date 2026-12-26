/**
 * The generic web renderer (02 · Generic renderers, 02 · Web Components): `defineParts` defines a
 * primitive's parts as light-DOM custom elements. It imports core and dom only, never a component.
 *
 * - The root element makes the instance when it connects and destroys it a microtask after a
 *   disconnect with no reconnect. A part finds its root with `closest()`, or by the root's id in
 *   its `for` attribute, and waits for it to upgrade.
 * - A part is evaluated by the instance's `watch`, at most once per update; its attributes are
 *   written to the element (a native control's wrapper: to its first element child), then the
 *   binding runtime gets the part's props (`Unbind.update`, decision 186).
 * - The slot's handlers run from one listener per event type on the part's root node, so the
 *   author's listeners on the part and its ancestors run first (01 · The primitive, rule 9).
 */
import { armRoutedEvent, endRoutedDispatch } from '@hamur/ui-dom/popups/dismiss'
import {
  changeKey,
  createInstance,
  defaultKey,
  isAttributeOption as isAttribute,
  parseAttribute as parse,
} from '@hamur/ui-core/primitive/index'
import type {
  AnyInstance,
  OptionDescriptor,
  OptionDescriptors,
  OptionsOf,
  PartHandle,
  PartResult,
  Primitive,
  PrimitiveOptions,
  SlotName,
  SlotPropsOf,
  SlotRecord,
  Tracker,
} from '@hamur/ui-core/primitive/index'
import { bindPart, capabilitySlots, joinIds, register } from '@hamur/ui-dom/primitive/index'
import { ELEMENT_PREFIX } from './prefix'
import { HTMLBase, SERVER, adoptAttributes, defineServerElement } from '@hamur/ui-dom/server-base'
import { targetsOf, type Unbind } from '@hamur/ui-dom/primitive/index'
import { isTextControl, writeAttributes } from '@hamur/ui-dom/primitive/attributes'
import type { FormControl } from './form'

type Props = Record<string, unknown>
type Listener = (event: Event) => void

/**
 * The slot tags whose part wraps the author's own element (`is=""` is not in WebKit): the native
 * controls, and the elements whose behavior a custom element cannot have (loading an image or a
 * media resource, a label's activation, a form's submission, a fieldset's disabling, an SVG's
 * drawing, a table's layout and its rows and cells).
 */
const NATIVE =
  /^(?:button|a|input|textarea|select|img|label|form|fieldset|svg|video|audio|table|thead|tbody|tr|th|td)$/
/** Events that do not bubble to the root node: a slot's handler for one binds on the element. */
const BUBBLELESS =
  /^(?:focus|blur|mouseenter|mouseleave|pointerenter|pointerleave|scroll|scrollend|toggle|beforetoggle|load|error|invalid|cancel|close)$/

const kebab = (name: string) => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)
const capitalize = (name: string) => name.charAt(0).toUpperCase() + name.slice(1)
const pascal = (name: string) => name.split('-').map(capitalize).join('')

const controlledKeys = (options: OptionDescriptors) =>
  Object.keys(options).filter((key) => options[key].controlled)

const Base = HTMLBase as typeof HTMLElement

function reflect(element: Element, name: string, descriptor: OptionDescriptor, value: unknown) {
  if (value == null || (value === false && descriptor.default !== true))
    element.removeAttribute(name)
  else element.setAttribute(name, value === true ? '' : String(value))
}

/** The descriptors whose value an attribute holds, by attribute name. */
const attributesOf = (descriptors: OptionDescriptors) =>
  Object.keys(descriptors)
    .filter((key) => isAttribute(descriptors[key]))
    .map(kebab)

interface Route {
  readonly targets: Map<EventTarget, Listener[]>
  dispatch?: Listener | undefined
}
const routes = new WeakMap<Node, Map<string, Route>>()

/**
 * While a part's handler runs, the bound parts' new props (their `watchProps`, a component's
 * commit effects) wait until it returns, as a framework runs its effects after it rendered the
 * whole tree: an OTP input shows its new character before the root's commit submits the form.
 */
let handling = 0
const commits = new Map<Unbind, Props>()
function inHandler(run: () => void) {
  handling += 1
  try {
    run()
  } finally {
    handling -= 1
    if (!handling)
      for (const [unbind, props] of commits) {
        commits.delete(unbind)
        unbind.update(props)
      }
  }
}
const unbindPart = (unbind: Unbind | undefined) => {
  if (unbind) commits.delete(unbind)
  unbind?.()
}

/**
 * `bindPart`'s listener for one part and event type. A bubbling type is run by the listener of
 * its root node (the document, or a shadow root that holds the part), which walks the event's
 * path from the target and stops where a handler stopped the propagation. That listener is added
 * by the part's capture listener the first time an event reaches the part, before the event
 * bubbles to the root node, so an asleep instance adds none to the document (rule 12); the
 * capture listener also makes the event preventable before the author's listeners run.
 */
export function listen(element: Element, type: string, listener: Listener) {
  if (BUBBLELESS.test(type)) {
    const own = (event: Event) => inHandler(() => listener(event))
    element.addEventListener(type, own)
    return () => element.removeEventListener(type, own)
  }
  // A detached input stands in for its root in `getRootNode`; its events never reach the document.
  const node = (element.ownerDocument.defaultView ?? window).Node.prototype.getRootNode.call(
    element,
  )
  let byType = routes.get(node)
  if (!byType) routes.set(node, (byType = new Map()))
  let route = byType.get(type)
  if (!route) byType.set(type, (route = { targets: new Map() }))
  const { targets } = route
  const owned = route
  targets.set(element, [...(targets.get(element) ?? []), listener])
  const arm = (event: Event) => {
    armRoutedEvent(event)
    if (owned.dispatch) return
    owned.dispatch = (next) =>
      inHandler(() => {
        try {
          for (const at of next.composedPath()) {
            const fns = targets.get(at)?.slice() ?? []
            // As in React, the element whose handler runs, not the node that holds the one listener.
            if (fns.length)
              Object.defineProperty(next, 'currentTarget', { get: () => at, configurable: true })
            for (const fn of fns) fn(next)
            if (next.cancelBubble || at === node) break
          }
        } finally {
          endRoutedDispatch(next)
        }
      })
    node.addEventListener(type, owned.dispatch)
  }
  element.addEventListener(type, arm, true)
  return () => {
    element.removeEventListener(type, arm, true)
    const left = (targets.get(element) ?? []).filter((fn) => fn !== listener)
    if (left.length) targets.set(element, left)
    else targets.delete(element)
    if (!targets.size && owned.dispatch) {
      node.removeEventListener(type, owned.dispatch)
      owned.dispatch = undefined
    }
  }
}

interface Config {
  readonly primitive: Primitive
  /** The slot the element renders; `undefined` for a root whose primitive has no `root` slot. */
  readonly slot: string | undefined
  readonly root: boolean
  /** The slot's tag is a native control: the element wraps the author's own. */
  readonly wrapper: boolean
  /** The options (a root) and the slot props the element takes as attributes and properties. */
  readonly descriptors: OptionDescriptors
  /** The slot props alone: the part's props. */
  readonly props: OptionDescriptors
  readonly rootTag: string
  /** The names of the elements that are the primitive's root for its parts. */
  readonly roots: readonly string[]
  /** A selector of every part element of the primitive but the root. */
  readonly parts: string
  readonly hooks: PartHooks | undefined
  /** Every slot's hooks: a root binds the author's native elements of its `native` slots with them. */
  readonly partHooks: { readonly [slot: string]: PartHooks | undefined }
  /** The slot a `fieldControl` or `hiddenInput` capability makes the control: its root is one. */
  readonly control: string | undefined
  readonly form: typeof FormControl | undefined
  /** The primitive has `hiddenInput`: the root is the labelable element its input is in the five. */
  readonly hiddenInput: boolean
  /** The slot the part renders inside its element (`PartHooks.inner`), with its tag and hooks. */
  readonly inner: { slot: string; tag: string; hooks: PartHooks | undefined } | undefined
  /** A root element whose primitive has an `id` option: its `id` attribute is that option. */
  readonly idOption: boolean
}

/** A part bound to an instance: what its evaluations write and bind. */
interface Binding {
  readonly instance: AnyInstance
  readonly slot: string
  readonly target: HTMLElement
  readonly handle: PartHandle
  props: Props
  id: string | undefined
  /** The id it writes without the author's: its generated one, when another part refers to it. */
  readonly fallback: string | undefined
  readonly written: Map<string, string>
  adopted: boolean
  hidden: boolean
  /** `bindPart` is running for it. */
  binding: boolean
  /** Its evaluations written so far: one that a nested one followed writes nothing more. */
  renders: number
  readonly hooks: PartHooks | undefined
  /** The attributes the author wrote (`authoredAttributes`): a wrapped control's `type` wins. */
  readonly authored: ReadonlyMap<string, string>
  /** Runs after each evaluation is written (a hidden input's form value). */
  readonly rendered: (() => void) | undefined
  unbind?: Unbind | undefined
  unregister?: (() => void) | undefined
}

const authoredOf = new WeakMap<Element, Map<string, string>>()

/**
 * The attributes the author wrote on an element a part binds, as they were before its first
 * binding: a wrapped control's `type` (kept), `aria-describedby` (joined with the part's) and
 * `aria-labelledby` (a Field control's name).
 */
export function authoredAttributes(element: Element) {
  let map = authoredOf.get(element)
  if (!map) {
    map = new Map()
    for (const name of ['type', 'aria-describedby', 'aria-labelledby']) {
      const value = element.getAttribute(name)
      if (value !== null) map.set(name, value)
    }
    authoredOf.set(element, map)
  }
  return map
}

const writtenBy = new WeakMap<Element, Map<string, string>>()
/** Each element's `id` as its binding left it: a different one is the author's. */
const renderedIds = new WeakMap<Element, string | null>()

/**
 * A binding's record of the attributes it writes on `element`, to tell the author's apart. A part
 * bound again (its element back in the document) keeps its last binding's, so what that wrote and
 * this one does not is removed.
 */
function writtenTo(element: Element) {
  let map = writtenBy.get(element)
  if (!map) writtenBy.set(element, (map = new Map()))
  return map
}

/** The attributes the binding of `element` wrote. */
export const writtenOf = (element: Element) => writtenBy.get(element)

/** The children of each absent part, out of the document until it is present. */
export const stashes = new WeakMap<Element, DocumentFragment>()
const restore = (target: Element) => {
  const stash = stashes.get(target)
  stashes.delete(target)
  if (stash) target.append(stash)
}
/** The elements an absent part hid: a binding made after the element was out of the document does not know it. */
const hiddenByPart = new WeakSet<Element>()
/** Whether `element` has children of its own, in it or put aside while its part is absent. */
export const hasChildren = (element: Element) =>
  element.childNodes.length > 0 || stashes.has(element)

/** Where each element a part moved (a portal in its container) was written. */
const origins = new WeakMap<Element, Element>()
/** The element being moved: its parts neither unbind nor bind again. */
let moving: Element | undefined

/** The parent an element was written in: a moved portal's is the one it left. */
export const parentOf = (element: Element) => origins.get(element) ?? element.parentElement

/** Moves `element` into `container`, or back where it was written for `null`, binding kept. */
export function place(element: Element, container: Element | null) {
  const origin = parentOf(element)
  const into = container ?? origin
  if (SERVER || !into || element.parentElement === into) return
  if (container && origin) origins.set(element, origin)
  else origins.delete(element)
  moving = element
  try {
    into.append(element)
  } finally {
    moving = undefined
  }
}

/**
 * Moves `element` before `before` in `parent`, binding kept (an Item a list puts in its value's
 * order); the focus inside it stays, as a framework's reorder keeps it.
 */
export function moveBefore(parent: Element, element: Element, before: Node | null) {
  if (element.parentNode === parent && element.nextSibling === before) return
  const focused = element.ownerDocument.activeElement
  moving = element
  try {
    parent.insertBefore(element, before)
  } finally {
    moving = undefined
  }
  if (focused instanceof HTMLElement && element.contains(focused) && !focused.matches(':focus'))
    focused.focus({ preventScroll: true })
}

/** The parts that name their root by its id (`for`) before it connects. */
const waiting = new Map<string, Set<PartElement>>()
/** While a property write runs `on<Key>Change`, no event is dispatched: as `input.checked = true`. */
let silent = false
let sequence = 0

/** What each element evaluation calls: exported for the renderer's tests, which count renders. */
export const RENDER: unique symbol = Symbol('render')

class PartElement extends Base {
  #values: Props = {}
  /** Current values of controlled keys written by property, applied at the next flush. */
  #pending: Props | undefined
  #queued = false
  #upgraded = false
  #instance: AnyInstance | undefined
  #ids = ''
  #passing = false
  #teardown: (() => void) | undefined
  /** The slot props the part is bound with. */
  #props: Props | undefined
  #update: ((props: Props) => void) | undefined
  #internals: ElementInternals | undefined
  #form: FormControl | undefined
  #formTeardown: (() => void) | undefined
  /** A disabled `<fieldset>` around a form-associated root (`formDisabledCallback`). */
  #formDisabled = false
  /** The `id` the author wrote on a root whose primitive has an `id` option: that option. */
  #authorId: string | undefined
  /** The watch of the author's `id`: the element's, or the control's a wrapper wraps. */
  #idObserver: MutationObserver | undefined
  /** The binding of a part's own element, and the id it falls back to without the author's. */
  #own: { binding: Binding; fallback: string | undefined; refresh: () => void } | undefined
  #attaching = false

  get #config(): Config {
    return (this.constructor as unknown as { config: Config }).config
  }

  connectedCallback() {
    // A part not bound yet when a move reaches it (inside a portal, or a content put aside) binds now.
    if (moving?.contains(this) && this.#upgraded && (this.#teardown || this.#instance)) return
    if (!this.isConnected) return // An earlier callback of the same insertion took this part out.
    const config = this.#config
    if (!this.#upgraded) {
      this.#upgraded = true
      // A property set before the element upgraded shadows the accessor: it goes through it now.
      for (const key in config.descriptors) {
        if (Object.prototype.hasOwnProperty.call(this, key)) {
          const value = (this as Props)[key]
          delete (this as Props)[key]
          ;(this as Props)[key] = value
        }
      }
    }
    if (config.wrapper || !config.slot) this.style.display = 'contents'
    if (
      (config.idOption || (config.slot && !config.root && !config.wrapper)) &&
      !this.#idObserver
    ) {
      // Not an observed attribute: the compare page reads those as the author's options.
      this.#idObserver = new MutationObserver(() =>
        config.root ? this.#schedule() : this.#idChanged(),
      )
      this.#idObserver.observe(this, {
        attributes: true,
        attributeFilter: ['id'],
        subtree: config.wrapper,
      })
    }
    if (config.root) this.#connectRoot()
    else this.#attach()
  }

  disconnectedCallback() {
    if (moving?.contains(this)) return
    this.#idObserver?.disconnect()
    this.#idObserver = undefined
    this.#formTeardown?.()
    this.#formTeardown = undefined
    this.#detach()
    waiting.get(this.getAttribute('for') ?? '')?.delete(this)
    const instance = this.#instance
    if (!instance) return
    queueMicrotask(() => {
      if (!this.isConnected && this.#instance === instance) {
        this.#instance = undefined
        this.#form = undefined
        instance.destroy()
      }
    })
  }

  attributeChangedCallback(_name: string, before: string | null, after: string | null) {
    if (before !== after) this.#schedule()
  }

  /** A part's own element took an `id` its binding did not write: the part's id follows it. */
  #idChanged() {
    const own = this.#own
    const after = this.getAttribute('id')
    if (!own || after === renderedIds.get(this)) return
    const id = after || own.fallback
    if (id === own.binding.id) return
    own.binding.unregister?.()
    own.binding.unregister = undefined
    own.binding.id = id
    own.refresh()
    this.#schedule()
  }

  #connectRoot() {
    const config = this.#config
    if (config.hooks?.defer?.(this)) return
    if (!this.#instance) {
      this.#ids = this.id || `base-ui-w${(sequence += 1)}`
      this.#instance = createInstance(config.primitive, {
        host: SERVER ? { env: 'server' } : { env: 'browser', document: this.ownerDocument },
        options: this.#options() as never,
      })
    }
    const instance = this.#instance
    instance.keep()
    instance.hydrated()
    if (config.control && config.form) this.#form ??= this.#formControl(instance, config.form)
    // A root that renders no element (a popup's) binds its hooks once connected.
    if (!config.slot && !this.#teardown)
      this.#teardown =
        config.hooks?.bind?.(this, instance, {
          host: this,
          refresh: () => this.#schedule(),
          evaluate: () => ({ present: true, attrs: {} }) as never,
          bindPart: (native, element, props, nativeHooks = config.partHooks[native]) =>
            this.#bindTarget(instance, this.#ids, native, element, props, nativeHooks),
        }) || undefined
    this.#passing = true
    try {
      if (config.slot) this.#attach()
      // The Field link first, so the parts' first render has the Field's ids (a Slider thumb's).
      if (this.#form && !this.#formTeardown) this.#bindForm(this.#form, instance)
      // The parts inside upgrade now, so they bind in this pass whatever order they were defined in.
      this.ownerDocument.defaultView?.customElements.upgrade(this)
      for (const part of config.parts ? this.querySelectorAll(config.parts) : [])
        if (part instanceof PartElement) part.#attach()
      for (const part of (this.id && waiting.get(this.id)) || []) part.#attach()
    } finally {
      this.#passing = false
    }
    instance.commit()
  }

  /** The capability side of a control's root: its detached inputs, its internals and its Field. */
  #formControl(instance: AnyInstance, Control: typeof FormControl) {
    const formAssociated = (this.constructor as { formAssociated?: boolean }).formAssociated
    if (formAssociated) this.#internals ??= this.attachInternals()
    const keys = controlledKeys(instance.primitive.options)
    const target = () => ((this.#config.wrapper && this.firstElementChild) || this) as HTMLElement
    return new Control(
      this,
      target,
      instance,
      this.#internals,
      this.#ids,
      () => JSON.stringify(keys.map((key) => (instance.state as Props)[key])),
      !this.#config.hooks?.groupField,
    )
  }

  #bindForm(form: FormControl, instance: AnyInstance) {
    this.#formTeardown = form.bind((slot, target, rendered) =>
      this.#bindTarget(instance, this.#ids, slot, target, {}, undefined, rendered),
    )
  }

  #rootElement() {
    const config = this.#config
    if (config.root) return this
    const name = this.getAttribute('for')
    let at = parentOf(this)
    while (at && !config.roots.includes(at.localName)) at = parentOf(at)
    return (
      at ??
      this.#config.hooks?.rootOf?.(this) ??
      (name ? (this.getRootNode() as Document | ShadowRoot).getElementById?.(name) : null)
    )
  }

  #attach() {
    if (this.#teardown || this.#attaching || !this.isConnected) return
    const root = this.#rootElement()
    const name = this.getAttribute('for')
    if (!(root instanceof PartElement) || !root.#instance) {
      // A root named by `for` binds the part when it connects; one around it finds it itself.
      if (name) {
        if (!waiting.has(name)) waiting.set(name, new Set())
        waiting.get(name)!.add(this)
      }
      return
    }
    if (name) waiting.get(name)?.delete(this)
    const { wrapper, hooks } = this.#config
    const absent = hooks?.target
      ? () => hooks.target!(this) === null
      : () => wrapper && !this.firstElementChild
    if (absent()) {
      // A wrapper connects before the parser reaches its child.
      const observer = new MutationObserver(() => {
        if (absent()) return
        this.#detach()
        this.#attach()
      })
      observer.observe(this, { childList: true, subtree: Boolean(hooks?.target) })
      this.#teardown = () => observer.disconnect()
      return
    }
    // An observed attribute written while binding runs the element's pending `connectedCallback`.
    this.#attaching = true
    try {
      this.#teardown = this.#bind(root)
    } finally {
      this.#attaching = false
    }
    if (!root.#passing) root.#instance.commit()
  }

  #detach() {
    const teardown = this.#teardown
    this.#teardown = undefined
    this.#update = undefined
    teardown?.()
  }

  #bind(root: PartElement) {
    const instance = root.#instance!
    const { slot, wrapper, hooks, control, inner } = this.#config
    const target = (hooks?.target?.(this) ??
      (wrapper ? this.firstElementChild : this)) as HTMLElement
    const props = (this.#props = this.#partProps())
    const unbind = this.#bindTarget(instance, root.#ids, slot!, target, props, hooks)
    this.#update = unbind.update
    const own: (() => void)[] = []
    if (inner) {
      // The author's own child of the slot's tag, else one the part adds after its children.
      const written = [...target.children].find((child) => child.localName === inner.tag)
      const child = (written ??
        target.ownerDocument.createElementNS(target.namespaceURI, inner.tag)) as HTMLElement
      if (!written) target.append(child)
      const innerUnbind = this.#bindTarget(
        instance,
        root.#ids,
        inner.slot,
        child,
        props,
        inner.hooks,
      )
      this.#update = (next) => {
        unbind.update(next)
        innerUnbind.update(next)
      }
      own.push(() => {
        innerUnbind()
        if (!written) child.remove()
      })
    }
    if (slot === control && root.#form)
      for (const [type, listener] of Object.entries(root.#form.listeners()))
        own.push(listen(target, type, listener))
    if (!own.length) return unbind
    return () => {
      for (const off of own) off()
      unbind()
    }
  }

  #bindTarget(
    instance: AnyInstance,
    ids: string,
    slot: string,
    target: HTMLElement,
    props: Props,
    hooks: PartHooks | undefined,
    rendered?: () => void,
  ) {
    const handle = instance.part(slot as never, props)
    const key = props.key === undefined ? '' : `-${String(props.key)}`
    const fallback = targetsOf(instance.primitive).has(slot) ? `${ids}-${slot}${key}` : undefined
    const binding: Binding = {
      instance,
      slot,
      target,
      handle,
      props,
      id: target.id || fallback,
      fallback,
      written: writtenTo(target),
      adopted: false,
      hidden: false,
      binding: false,
      renders: 0,
      hooks,
      rendered,
      authored: authoredAttributes(target),
    }
    const render = (result: PartResult) => this[RENDER](binding, result)
    let stop = handle.watch(() => binding.props, render)
    const cleanup = hooks?.bind?.(target, instance, {
      host: this,
      refresh: () => this.#schedule(),
      evaluate: (tracker) => handle.evaluate(binding.props, tracker),
      bindPart: (native, element, nativeProps, nativeHooks = this.#config.partHooks[native]) =>
        this.#bindTarget(instance, ids, native, element, nativeProps, nativeHooks),
    })
    const teardown = () => {
      if (this.#own?.binding === binding) this.#own = undefined
      restore(target)
      cleanup?.()
      stop()
      unbindPart(binding.unbind)
      binding.unregister?.()
    }
    // New slot props evaluate the same binding again: its registration and presence stay.
    const update = (next: Props) => {
      binding.props = next
      stop()
      stop = handle.watch(() => binding.props, render)
    }
    /** Writes the evaluation now, before the binding's own watch gets to it. */
    const refresh = () => render(handle.evaluate(binding.props))
    if (target === this && slot === this.#config.slot && !this.#config.root)
      this.#own = { binding, fallback, refresh }
    return Object.assign(teardown, { update, refresh })
  }

  /** Writes an evaluation: the attributes, the presence, the id, then the binding's update. */
  [RENDER](binding: Binding, result: PartResult) {
    const { target, written } = binding
    const { present } = result
    const turn = (binding.renders += 1)
    let attrs = binding.hooks?.attrs?.(result.attrs, binding.instance, target) ?? result.attrs
    // The root of a form-associated control is the labelable element its hidden input is in the five.
    // Unless the Field labels a part the root renders (an OTP field's first input).
    const config = this.#config
    if (this.#internals && config.hiddenInput && binding.slot === config.control && config.root) {
      const { primitive, options } = binding.instance
      const { field } = binding.instance.state as { field?: { controlId?: string } }
      const { fieldControl } = primitive.capabilities as {
        fieldControl?: { labelable(options: unknown): string }
      }
      const labelled = fieldControl?.labelable(options) ?? binding.slot
      if (
        field?.controlId &&
        (labelled === binding.slot || capabilitySlots(primitive).has(labelled))
      )
        attrs = { ...attrs, id: field.controlId }
    }
    const idTarget = config.idOption && binding.slot === config.slot && target === this.#idElement()
    // The author's id is the option, which the root slot renders, or a part (an OTP field's input).
    if (
      idTarget &&
      this.#authorId !== undefined &&
      !written.has('id') &&
      target.getAttribute('id') === this.#authorId
    )
      written.set('id', this.#authorId)
    const { authored } = binding
    if (authored.size) {
      attrs = { ...attrs }
      if (authored.has('type') && target !== this) delete attrs.type
      const describedBy = authored.get('aria-describedby')
      if (describedBy) attrs['aria-describedby'] = joinIds(describedBy, attrs['aria-describedby'])
    }
    const ownId = this.#authorId === undefined ? binding.fallback : attrs.id
    if (idTarget && ownId !== binding.id) {
      binding.unregister?.()
      binding.unregister = undefined
      binding.id = ownId
    }
    if (!present) {
      unbindPart(binding.unbind)
      binding.unregister?.()
      binding.unbind = binding.unregister = undefined
      writeAttributes(target, { type: written.get('type') }, written) // Its own click must not submit.
      renderedIds.set(target, target.getAttribute('id'))
      if (!target.hasAttribute('hidden')) target.setAttribute('hidden', '')
      hiddenByPart.add(target)
      if (!binding.hidden && target.firstChild && !SERVER) {
        // The five render nothing: the children leave with the part and come back with it.
        const stash = target.ownerDocument.createDocumentFragment()
        stash.append(...target.childNodes)
        // A focus manager's mark of a part it made untabbable: restoring it later would undo the part's own `tabindex`. An author's control keeps its mark.
        for (const marked of stash.querySelectorAll('[data-tabindex]'))
          if (marked.localName.startsWith(`${ELEMENT_PREFIX}-`))
            marked.removeAttribute('data-tabindex')
        stashes.set(target, stash)
      }
      binding.hidden = true
      binding.rendered?.()
      return
    }
    const serverHidden = !binding.adopted && target === this && target.hasAttribute('hidden')
    if (hiddenByPart.delete(target) || binding.hidden || serverHidden) {
      if (attrs.hidden === undefined) target.removeAttribute('hidden')
      restore(target)
    }
    binding.hidden = false
    // An id someone else wrote since the last render (the list runtime's position ids) is the part's now.
    if (
      this.#own?.binding === binding &&
      binding.id &&
      target.id &&
      target.id !== binding.id &&
      target.id !== renderedIds.get(target)
    ) {
      binding.unregister?.()
      binding.unregister = undefined
      binding.id = target.id
    }
    binding.unregister ??= register(binding.handle, binding.id)
    // The registration renders the part again when another part refers to it (a Clipboard trigger's own id).
    if (binding.renders !== turn) return
    if (binding.id && target.id !== binding.id && !(idTarget && attrs.id === binding.id))
      target.id = binding.id
    if (!binding.adopted) {
      binding.adopted = true
      adoptAttributes(this, target, attrs, written)
    }
    writeAttributes(target, attrs, written)
    renderedIds.set(target, target.getAttribute('id'))
    if (binding.unbind && binding.hooks?.lateCommit) {
      const { unbind } = binding
      const props = { ...binding.props }
      queueMicrotask(() => {
        if (binding.unbind === unbind) unbind.update(props)
      })
    } else if (binding.unbind && handling) commits.set(binding.unbind, { ...binding.props })
    else if (binding.unbind) binding.unbind.update({ ...binding.props })
    else if (!binding.binding && !SERVER) {
      // A bind that writes what the part reads (a Slider thumb's registration, a Collapsible panel's
      // `beforematch`) renders it again before `bindPart` returns.
      binding.binding = true
      try {
        const { on } = binding.handle.slot
        binding.unbind = bindPart(binding.instance, binding.slot, target, binding.props, {
          presence: !capabilitySlots(binding.instance.primitive).has(binding.slot),
          // A text control's `input` reports every edit: its `change` would commit it again, which
          // React's value tracker keeps `onChange` from doing.
          listen: (element, type, listener) =>
            type === 'change' && on.input && isTextControl(element)
              ? () => {}
              : listen(element, type, listener),
        })
      } finally {
        binding.binding = false
      }
    }
    binding.rendered?.()
  }

  /** The values of `descriptors` from the attributes and properties. */
  #read(descriptors: OptionDescriptors, slotProps: boolean) {
    const out: Props = {}
    for (const key in descriptors) {
      const descriptor = descriptors[key]
      const value = isAttribute(descriptor)
        ? parse(descriptor, this.getAttribute(kebab(key)))
        : undefined
      const own = key in this.#values ? this.#values[key] : value
      if (slotProps || !descriptor.controlled) out[key] = own
      else {
        // A controlled key's attribute is its default (`<input checked>`), with no controlled mode.
        out[defaultKey(key)] = own
        out[changeKey(key)] = (next: unknown, details: unknown) => {
          if (!silent)
            this.dispatchEvent(
              new CustomEvent(`${key.toLowerCase()}change`, {
                detail: { value: next, details },
                composed: true,
              }),
            )
        }
      }
    }
    return out
  }

  /** A part's slot props: its attributes and properties, and what its hooks read around it. */
  #partProps() {
    return { ...this.#read(this.#config.props, true), ...this.#config.hooks?.options?.(this) }
  }

  #options() {
    const { primitive, hooks } = this.#config
    const hooked = hooks?.options?.(this)
    const options = { ...this.#read(primitive.options, false), ...hooked }
    const element = this.#config.idOption ? this.#idElement() : null
    if (element) {
      // An `id` the binding did not write is the author's, the root's `id` option.
      const id = element.getAttribute('id')
      if (id !== renderedIds.get(element)) this.#authorId = id || undefined
    }
    // The author's id, else the one the root's hook gives (a Combobox's, which its list and items derive theirs from).
    if (this.#config.idOption) options.id = this.#authorId ?? hooked?.id
    if (this.#formDisabled && 'disabled' in primitive.options) options.disabled = true
    return options
  }

  /** The element whose `id` is a root's `id` option: the control a wrapper wraps, or itself. */
  #idElement() {
    return this.#config.wrapper ? this.firstElementChild : this
  }

  /** The writes of the task so far, at once: what a form control's validity reads. */
  #settle() {
    if (this.#queued) this.#flush()
  }

  formDisabledCallback(disabled: boolean) {
    if (this.#config.hooks?.disabledByItems) return
    // The element's own `disabled` is its option already; this is a disabled `<fieldset>`.
    const fieldset = disabled && !this.hasAttribute('disabled')
    if (fieldset === this.#formDisabled) return
    this.#formDisabled = fieldset
    this.#schedule()
    this.#settle()
  }

  /** A controller reports the reset itself. Other controls restore their defaults silently. */
  formResetCallback() {
    if (this.#pending) this.#settle()
    if (!this.#instance || this.#form?.held) return
    const { primitive, hooks } = this.#config
    const keys = this.#form?.reset() ?? controlledKeys(primitive.options)
    for (const key of keys) {
      const descriptor = primitive.options[key]
      const value = isAttribute(descriptor)
        ? parse(descriptor, this.getAttribute(kebab(key)))
        : (this.#instance.options as Props)[defaultKey(key)]
      ;(this.#pending ??= {})[key] = value ?? descriptor.default
    }
    if (keys.length) this.#flush()
    hooks?.formReset?.(this)
  }

  /** The browser restores a form's state (back navigation, autofill): the controlled values. */
  formStateRestoreCallback(state: unknown) {
    if (!this.#instance || typeof state !== 'string') return
    const { options } = this.#config.primitive
    const keys = controlledKeys(options)
    let values: unknown[]
    try {
      values = JSON.parse(state)
    } catch {
      return
    }
    keys.forEach((key, index) => ((this.#pending ??= {})[key] = values[index]))
    this.#schedule()
    this.#settle()
  }

  get form() {
    return this.#internals?.form ?? null
  }

  get validity() {
    this.#settle()
    return this.#internals?.validity
  }

  get validationMessage() {
    this.#settle()
    return this.#internals?.validationMessage
  }

  get willValidate() {
    this.#settle()
    return this.#internals?.willValidate
  }

  get labels() {
    return this.#internals?.labels
  }

  checkValidity() {
    this.#settle()
    return this.#internals?.checkValidity()
  }

  reportValidity() {
    this.#settle()
    return this.#internals?.reportValidity()
  }

  #schedule() {
    if (this.#queued) return
    this.#queued = true
    queueMicrotask(() => this.#flush())
  }

  /** The writes of a task in one update: the options, then the controlled keys written by property. */
  #flush() {
    this.#queued = false
    const config = this.#config
    const instance = this.#instance
    if (!config.root) {
      const next = this.#partProps()
      const bound = this.#props
      if (bound && Object.keys(next).some((key) => !Object.is(next[key], bound[key]))) {
        if (this.#update && !config.hooks?.rebind && Object.is(next.key, bound.key)) {
          this.#props = next
          this.#update(next)
        } else {
          this.#detach()
          this.#attach()
        }
      }
      return
    }
    if (!instance) return
    const pending = this.#pending
    this.#pending = undefined
    instance.batch(() => {
      instance.update(this.#options() as never)
      // A wrapping root's slot props (the author's `aria-label` on a DataTable's table) follow too.
      const bound = this.#props
      if (config.wrapper && bound && this.#update) {
        const next = this.#partProps()
        if (Object.keys(next).some((key) => !Object.is(next[key], bound[key]))) {
          this.#props = next
          this.#update(next)
        }
      }
      silent = true
      try {
        const api = instance.api as {
          '~change': (key: string, value: unknown, init: object) => void
        }
        for (const key in pending) {
          const descriptor = config.primitive.options[key]
          const reason = descriptor.reasons?.[0] ?? 'none'
          const value = pending[key]
          // An unset value is the default, as a controlled `undefined` is in the five.
          const next =
            value === undefined || (value === null && descriptor.nullDefault)
              ? descriptor.default
              : value
          api['~change'](key, next, { reason })
        }
      } finally {
        silent = false
      }
    })
  }

  static attach(element: Element, rebind = false) {
    if (!(element instanceof PartElement)) return
    if (!element.#config.root) {
      if (rebind) element.#detach()
      element.#attach()
    } else if (!element.#instance && element.isConnected) element.#connectRoot()
  }

  /** The instance of a root element, once it connected. */
  static instanceOf(element: Element) {
    return element instanceof PartElement ? element.#instance : undefined
  }

  static wrote(element: Element, key: string) {
    return element instanceof PartElement && key in element.#values
  }

  /**
   * The accessors of the options or slot props `descriptors` on a part's prototype. `id` stays the
   * element's own, and so does a form-associated control's `form` (its form owner; the attribute
   * is the option).
   */
  static accessors(proto: object, descriptors: OptionDescriptors, formAssociated: boolean) {
    for (const key in descriptors) {
      const descriptor = descriptors[key]
      if (key === 'id' || (formAssociated && key === 'form')) continue
      const name = kebab(key)
      const attribute = isAttribute(descriptor)
      const initial = (element: PartElement) =>
        key in element.#values
          ? element.#values[key]
          : ((attribute ? parse(descriptor, element.getAttribute(name)) : undefined) ??
            descriptor.default)
      Object.defineProperty(proto, key, {
        configurable: true,
        enumerable: true,
        get(this: PartElement) {
          if (!descriptor.controlled) return initial(this)
          if (this.#pending && key in this.#pending) return this.#pending[key]
          return this.#instance ? (this.#instance.state as Props)[key] : initial(this)
        },
        set(this: PartElement, value: unknown) {
          if (descriptor.controlled && this.#instance) {
            ;(this.#pending ??= {})[key] = value
            this.#schedule()
          } else if (attribute && !descriptor.controlled) reflect(this, name, descriptor, value)
          else {
            this.#values[key] = value
            this.#schedule()
          }
        },
      })
    }
  }
}

/** The instance of a root element (`undefined` before it connects): a provider's, for its parts. */
export const instanceOf = (element: Element) => PartElement.instanceOf(element)
/** Binds a part again, to the root it finds now (a trigger whose handle a root attached). */
export const reattach = (element: Element) => PartElement.attach(element, true)
/** Binds a part that is not bound yet (a cell before its row, which checks it). */
export const attach = (element: Element) => PartElement.attach(element)
/** Whether a property set the option `key` of an element (a value no attribute holds). */
export const wrote = (element: Element, key: string) => PartElement.wrote(element, key)

export type Tags<P extends Primitive> = { readonly [K in SlotName<P>]?: string }

/** The properties of a root: each option but the `defaultX` and `onXChange` of a controlled key. */
export type RootProperties<P extends Primitive> = Omit<
  OptionsOf<PrimitiveOptions<P>>,
  `default${string}` | `on${string}Change`
>
export type RootElement<P extends Primitive> = HTMLElement & RootProperties<P>
export type PartElementOf<P extends Primitive, K extends SlotName<P>> = HTMLElement &
  Partial<SlotPropsOf<P, K>>

export type Elements<P extends Primitive, T> = {
  Root: { new (): RootElement<P>; prototype: RootElement<P> }
} & {
  [K in keyof T & SlotName<P> as K extends 'root' ? never : Capitalize<K>]: {
    new (): PartElementOf<P, K>
    prototype: PartElementOf<P, K>
  }
}

/**
 * What a component adds to a part that the descriptors cannot say, the web counterpart of a
 * framework renderer's part capability, in the component's folder: `bind` runs when the part binds
 * (a value part's text), its return when it unbinds; `attrs` maps each evaluation's attributes
 * before they are written (a style the part adds after the author's).
 */
export interface PartHooks {
  formReset?(host: HTMLElement): void
  /**
   * `host` is the part's own element (`element` is the control it wraps, or itself); `refresh`
   * reads the options again, and what `options` returns with them.
   */
  bind?(
    element: HTMLElement,
    instance: AnyInstance,
    part: {
      readonly host: HTMLElement
      refresh(): void
      /** The part's evaluation for the props it is bound with. */
      evaluate(tracker?: Tracker): PartResult
      /**
       * Binds a native element of a `native` slot with `props` and the slot's hooks (or `hooks`), as
       * a part element binds its own; returns the unbind, whose `update` takes new props.
       */
      bindPart(slot: string, element: HTMLElement, props: Props, hooks?: PartHooks): NativeBinding
    },
  ): (() => void) | void
  /**
   * What the part reads from the parts around it (a Field's Form, a label's scope), over its own
   * options (a root) or slot props (a part); read again on `refresh`.
   */
  options?(host: HTMLElement): Props
  attrs?(
    attrs: Record<string, string | undefined>,
    instance: AnyInstance,
    /** The element the attributes are written to. */
    target: HTMLElement,
  ): Record<string, string | undefined>
  /** Wait for the owner to supply the initial options and call attach. */
  defer?(host: HTMLElement): boolean
  /** The root a part outside one binds to (a trigger's, through its handle). */
  rootOf?(host: HTMLElement): Element | null | undefined
  /** The part binds again on new slot props (its `bind` runs work for the props it binds with). */
  rebind?: boolean
  /**
   * The element the part binds instead of its own, `null` while it is not there yet: a
   * table-layout Virtualizer's `<tbody data-slot="virtualizer">` in the author's table.
   */
  target?(host: HTMLElement): HTMLElement | null | undefined
  /** A group root that is its Field's control through its own link: its root links no control. */
  groupField?: boolean
  disabledByItems?: boolean
  /**
   * The part's commit (its `watchProps`) runs a microtask after its evaluation is written, once the
   * parts inside it read what changed: a Form focuses its first invalid field after the fields
   * render the Form's new errors, as a framework commits a parent after its children.
   */
  lateCommit?: boolean
  /**
   * A slot the part renders inside its element, bound with the part's props, which are the
   * slot's props too (a Slider thumb's `<input type="range">`): the author's child of the slot's
   * tag, else one the part adds as its last child. The slot has no element of its own.
   */
  inner?: string
}

/** A native element's binding (`bindPart`): the unbind, and the update to new props. */
export type NativeBinding = (() => void) & { update(props: Props): void }

export interface DefineOptions {
  /** The elements' prefix: `hamur` gives `hamur-<component>` and `hamur-<component>-<part>`. */
  prefix?: string | undefined
  /** Per slot, what the component adds to its part. */
  parts?: { readonly [slot: string]: PartHooks | undefined } | undefined
  /**
   * The form association of a control (`FormControl`): a primitive with `hiddenInput` or
   * `fieldControl` is form-associated and linked to its Field with it. Apart, so an entry that has
   * no control does not carry it.
   */
  form?: typeof FormControl | undefined
  /**
   * The root of a control with no hidden input is form-associated too (a Slider, whose inputs are
   * its thumbs' own): it gets the form's reset, a disabled `<fieldset>` and the form owner.
   */
  formAssociated?: boolean | undefined
  /** Other elements whose parts bind to this primitive's root (a submenu's root, a context menu's). */
  roots?: readonly string[] | undefined
  /** The root's tag and the tag its parts' names start with, where the primitive's name is not them (a Spotlight's command instance). */
  names?: { readonly root: string; readonly parts: string } | undefined
  /** The slot the root element renders when the primitive has no `root` slot (Presence's `presence`). */
  rootSlot?: string | undefined
  /**
   * Slots with no element of their own: their elements are the author's native ones, which the
   * root's `bind` binds with `bindPart` (a table's rows, which the HTML parser keeps in a
   * `<table>` where it moves a custom element out).
   */
  native?: readonly string[] | undefined
}

/**
 * The elements of a primitive (02 · Web Components): the root, `<prefix>-<component>`, which makes
 * the instance and renders the `root` slot when `tags` has one, and one element per other slot of
 * `tags`, `<prefix>-<component>-<part>`. A slot whose tag is a native control wraps the author's
 * own element. Defines them in the browser (the parts first) and nothing on the server; a name
 * someone else defined first keeps their definition.
 */
export function defineParts<P extends Primitive, const T extends Tags<P>>(
  primitive: P,
  tags: T,
  {
    prefix = ELEMENT_PREFIX,
    parts: hooks = {},
    form,
    formAssociated,
    roots = [],
    names,
    rootSlot,
    native = [],
  }: DefineOptions = {},
): Elements<P, T> {
  const rootTag = names?.root ?? `${prefix}-${kebab(primitive.name)}`
  const partsTag = names?.parts ?? rootTag
  const inners = new Set(Object.values(hooks).map((hook) => hook?.inner))
  const slots = Object.keys(tags).filter(
    (slot) =>
      slot !== 'root' &&
      slot !== rootSlot &&
      !inners.has(slot) &&
      !form?.hidden?.includes(slot) &&
      !native.includes(slot),
  )
  const nameOf = (slot: string) => (slot === 'root' ? rootTag : `${partsTag}-${kebab(slot)}`)
  const parts = slots.map(nameOf).join(',')
  const capabilities = primitive.capabilities as Record<string, Record<string, unknown> | undefined>
  const make = (slot: string | undefined) => {
    const record = slot ? (primitive.slots[slot] as SlotRecord) : undefined
    const root = slot === undefined || slot === 'root' || slot === rootSlot
    const inner = slot ? hooks[slot]?.inner : undefined
    const props = { ...record?.props, ...(inner && (primitive.slots[inner] as SlotRecord).props) }
    const descriptors = { ...(root ? primitive.options : {}), ...props }
    const config: Config = {
      primitive,
      slot,
      root,
      wrapper: NATIVE.test((tags as Record<string, string>)[slot ?? ''] ?? ''),
      descriptors,
      props,
      rootTag,
      roots: [rootTag, ...roots],
      parts,
      hooks: hooks[slot ?? 'root'],
      partHooks: hooks,
      control: (capabilities.fieldControl?.slot ??
        capabilities.hiddenInput?.control ??
        (form?.hidden && 'root')) as string | undefined,
      form,
      hiddenInput: Boolean(capabilities.hiddenInput),
      inner: inner
        ? { slot: inner, tag: (tags as Record<string, string>)[inner], hooks: hooks[inner] }
        : undefined,
      idOption: root && primitive.options.id?.kind === 'id',
    }
    const element = class extends PartElement {
      static config = config
      /** A control with a hidden input in the five: submitted, reset and disabled as one. */
      static formAssociated = root && Boolean(form && (capabilities.hiddenInput || formAssociated))
      static observedAttributes = attributesOf(descriptors)
      /** The tag the five frameworks render the slot as (`div`); none for a provider. */
      static tag = slot ? (tags as Record<string, string>)[slot] : undefined
      /** The native control the element wraps (`button`), which the author writes inside it. */
      static nativeTag = config.wrapper ? (tags as Record<string, string>)[slot ?? ''] : undefined
      /** The element the part renders inside its own when the author wrote none (`input`). */
      static innerTag = config.inner?.tag
    }
    PartElement.accessors(element.prototype, descriptors, element.formAssociated)
    return element
  }
  const classes: Record<string, typeof PartElement> = {}
  for (const slot of slots) classes[capitalize(slot)] = make(slot)
  classes.Root = make('root' in tags ? 'root' : rootSlot)
  for (const slot of [...slots, 'root']) {
    const name = nameOf(slot)
    defineServerElement(name, classes[slot === 'root' ? 'Root' : capitalize(slot)])
    if (typeof customElements === 'undefined') continue
    if (!customElements.get(name))
      customElements.define(name, classes[slot === 'root' ? 'Root' : capitalize(slot)])
    else if (process.env.NODE_ENV !== 'production')
      console.warn(
        `Base UI: <${name}> is already defined, so ${pascal(primitive.name)}'s element was not. ` +
          'The first definition stays: the element works as that one does. ' +
          'Import each component once, or give `defineParts` another `prefix`.',
      )
  }
  return classes as never
}
