/**
 * The `popup` capability on web (02 · Web Components), once for every popup primitive: the root's
 * `renderer` option and its handle, the portal element moved to its container (the outside guards
 * and the `aria-owns` span where it was written while the state's `guards` is set), the
 * positioner's floating tree node, the popup's tree handlers and the viewport's current element. A
 * Positioner written without the portal element stays in place, where the runtime joins it to the
 * top layer (decision 91); a trigger outside its root names it with `for`.
 */
import { awakeApi } from '@hamur/ui-core/primitive/index'
import type { AnyInstance, Primitive } from '@hamur/ui-core/primitive/index'
import { DISMISS_CAPTURE_EVENT_TYPES } from '@hamur/ui-dom/popups/dismiss'
import { FloatingTreeStore } from '@hamur/ui-dom/popups/floatingTree'
import { ownerVisuallyHidden } from '@hamur/ui-dom/popups/portalOwner'
import { at, createGuard } from '@hamur/ui-dom/popups/popupRuntime'
import { defineParts, instanceOf, listen, parentOf, place, reattach } from './primitive'
import type { DefineOptions, Elements, PartHooks, Tags } from './primitive'
import { ELEMENT_PREFIX } from './prefix'

type Props = Record<string, any>

export function bindPickerOpen(picker: HTMLElement, instance: AnyInstance, refresh: () => void) {
  Object.defineProperty(picker, 'open', {
    configurable: true,
    get: () => Boolean((instance.state as Props).open),
    set(open: boolean) {
      instance.wake()
      ;(instance.api as Props).store.set('open', Boolean(open))
    },
  })
  const stop = instance.watch((tracker) => {
    void (instance.view(tracker).state as Props).open
    refresh()
  })
  return () => {
    stop()
    delete (picker as Props).open
  }
}

interface Handle {
  attach(instance: AnyInstance): () => void
}

const PROVIDER = `${ELEMENT_PREFIX}-direction-provider`

/** Where an element sits in the floating tree when that is not where it was written (a navigation content shown in the viewport). */
export const treeParents = new WeakMap<Element, Element>()
const treeParentOf = (element: Element) => treeParents.get(element) ?? parentOf(element)

/** The logical ancestors of `element`, across the portals moved out of them. */
function* ancestors(element: Element) {
  for (let node = treeParentOf(element); node; node = treeParentOf(node)) yield node
}

/** Each root's floating tree, each positioner's node id, each root's moved portals. */
const trees = new WeakMap<Element, FloatingTreeStore>()
const nodes = new WeakMap<Element, string>()
const portals = new WeakMap<Element, Set<Element>>()
const renderers = new WeakMap<Element, Props>()
/** The root each handle is attached to, and the triggers outside a root that name the handle. */
const handleRoots = new WeakMap<Handle, Element>()
const handleParts = new WeakMap<Handle, Set<Element>>()
const ready = new WeakSet<Element>()
const pending = new Set<Handle>()
// Together and in document order, as a framework's effects register them: the first claims an open popup.
const reattachAll = (handle: Handle) => {
  const parts = [...(handleParts.get(handle) ?? [])].filter((part) => part.isConnected)
  parts.sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_PRECEDING ? 1 : -1))
  for (const part of parts) ready.add(part)
  for (const part of parts) reattach(part)
}
const reattachLater = (handle: Handle) => {
  if (pending.has(handle)) return
  pending.add(handle)
  queueMicrotask(() => {
    pending.delete(handle)
    reattachAll(handle)
  })
}
/** Each popup's handlers of the events inside its tree, which a portal moved away from it forwards. */
const treeHandlers = new WeakMap<Element, (readonly [string, (event: Event) => void, boolean])[]>()
const TREE_EVENTS = [...Object.values(DISMISS_CAPTURE_EVENT_TYPES), 'keydown']
const generated = new WeakMap<object, string>()
let sequence = 0
const idOf = (key: object) => {
  let id = generated.get(key)
  if (!id) generated.set(key, (id = `base-ui-p${(sequence += 1)}`))
  return id
}

/**
 * The root's options beside its own: what it gives the popup layer (the enclosing floating tree,
 * the direction), and `onOpenChange` as the `openchange` event, after a callback written as the
 * property.
 */
function rootOptions(
  host: Element,
  inTree: boolean,
  family?: string,
  extra?: (host: Element, renderer: Props) => object,
) {
  let options = renderers.get(host)
  if (!options) {
    let tree: FloatingTreeStore | undefined
    if (inTree) {
      for (const node of ancestors(host)) if ((tree = trees.get(node))) break
      tree ??= new FloatingTreeStore()
      trees.set(host, tree)
    }
    const renderer = {
      flushSync: (fn: () => void) => fn(),
      keepsParts: true,
      tree,
      get rtl() {
        for (const node of ancestors(host))
          if (node.localName === PROVIDER) return (node as Props).direction === 'rtl'
        return false
      },
      // The nearest enclosing root of the family (Dialog, AlertDialog and Drawer are one): a dialog's nesting.
      get parent() {
        if (!family) return undefined
        for (const node of ancestors(host)) {
          const instance = instanceOf(node)
          if ((instance?.primitive.capabilities.popup as Props | undefined)?.nest === family)
            return instance
        }
        return undefined
      },
    }
    if (extra)
      Object.defineProperties(renderer, Object.getOwnPropertyDescriptors(extra(host, renderer)))
    options = {
      renderer,
      onOpenChange(open: boolean, details: unknown) {
        ;(host as Props).onOpenChange?.(open, details)
        host.dispatchEvent(
          new CustomEvent('openchange', { detail: { value: open, details }, composed: true }),
        )
      },
    }
    renderers.set(host, options)
  }
  return options
}

/** What `markOthers` writes on the elements outside the open popups. */
const OUTSIDE_MARKER = 'data-base-ui-inert'

/** The portal element around `host`, which a parent portal has not written its marker on while its children connect. */
const enclosingPortal = (host: Element) => {
  for (let node = host.parentElement; node; node = node.parentElement)
    if (node.hasAttribute('data-base-ui-portal') || node.localName.endsWith('-portal')) return node
  return null
}

/** The portal's container: an element, a selector, `null` for in place, else the enclosing portal or the body. */
function containerOf(host: Element) {
  const property = (host as Props).container
  const own = property !== undefined ? property : (host.getAttribute('container') ?? undefined)
  if (own === null) return null
  const value = own && typeof own === 'object' && 'current' in own ? own.current : own
  if (typeof value === 'string') return host.ownerDocument.querySelector(value)
  if (value) return value as Element
  return enclosingPortal(host) ?? host.ownerDocument.body
}

/** A root removed for good takes its moved portals back; a moved root keeps them. */
export function takePortalsBack(host: Element) {
  queueMicrotask(() => {
    if (host.isConnected) return
    for (const portal of portals.get(host) ?? []) place(portal, null)
    portals.delete(host)
  })
}

/** The portal element: moved to its container, with the outside guards where it was written. */
export const portalHooks: PartHooks = {
  rebind: true,
  attrs: (attrs, instance) => ({ id: idOf(instance), ...attrs }),
  bind(element, instance, { host }) {
    const root = [...ancestors(host)].find((node) => instanceOf(node) === instance)
    if (root) {
      if (!portals.has(root)) portals.set(root, new Set())
      portals.get(root)!.add(host)
    }
    // The guards go where the portal was written, as the five render them where the Portal is.
    const origin = parentOf(host)
    const written = {
      parent: origin,
      next: origin === host.parentElement ? host.nextSibling : null,
    }
    // A closed nested portal stays where it was written: in its parent's portal it would take that popup's outside marking.
    const nested = enclosingPortal(host) !== null
    const settle = () =>
      place(host, nested && host.hasAttribute('hidden') ? null : containerOf(host))
    settle()
    let closed = host.hasAttribute('hidden')
    const hiding = new MutationObserver(() => {
      if (nested) settle()
      const opened = closed && !host.hasAttribute('hidden')
      closed = host.hasAttribute('hidden')
      // The five mount a portal on open: it has no outside marking of a popup opened before it.
      if (opened && host.hasAttribute(OUTSIDE_MARKER))
        for (const name of [OUTSIDE_MARKER, 'aria-hidden', 'inert']) host.removeAttribute(name)
    })
    hiding.observe(host, { attributes: true, attributeFilter: ['hidden'] })
    // An event inside a portal moved out of its popup is inside that popup's tree too, as React's bubbles through portals.
    const forward = (capture: boolean) => (event: Event) => {
      if (parentOf(host) === host.parentElement) return
      for (const node of [...ancestors(host)].reverse())
        for (const [type, fn, own] of treeHandlers.get(node) ?? [])
          if (type === event.type && own === capture) fn(event)
    }
    const forwarded = [true, false].map((capture) => [capture, forward(capture)] as const)
    for (const [capture, fn] of forwarded)
      for (const type of TREE_EVENTS) host.addEventListener(type, fn, capture)
    const doc = element.ownerDocument
    let shown: Element[] = []
    const hide = () => {
      for (const node of shown) node.remove()
      shown = []
    }
    const stop = instance.watch((tracker) => {
      const on = (instance.view(tracker).state as Props).guards
      const api = awakeApi(instance) as Props | undefined
      if (!on || !api || !element.isConnected) return hide()
      if (shown.length) return
      const guards = api.portalGuards
      const guard = (side: 'before' | 'after') => {
        const span: HTMLElement = createGuard(
          doc,
          (event) => guards[`${side}Outside`](at(event, span)),
          'outside',
        )
        guards.refs[`${side}OutsideRef`].current = span
        return span
      }
      const owner = doc.createElement('span')
      if (api.ownerRole) owner.setAttribute('role', api.ownerRole)
      owner.setAttribute('aria-owns', element.id)
      Object.assign(owner.style, ownerVisuallyHidden, { top: '0', left: '0' })
      shown = [guard('before'), owner, guard('after')]
      const { parent, next } = written
      if (!parent?.isConnected) element.after(...shown)
      else if (next?.parentNode === parent) next.before(...shown)
      else parent.append(...shown)
    })
    return () => {
      hiding.disconnect()
      for (const [capture, fn] of forwarded)
        for (const type of TREE_EVENTS) host.removeEventListener(type, fn, capture)
      stop()
      hide()
      if (root) portals.get(root)?.delete(host)
    }
  },
}

function popupHooks(
  primitive: Primitive,
  renderer?: (host: Element, renderer: Props) => object,
): Record<string, PartHooks> {
  const capability = primitive.capabilities.popup as Props | undefined
  const inTree = capability?.tree !== false
  const family = capability?.nest as string | undefined
  const nested = family != null
  return {
    root: {
      options: (host) => rootOptions(host, inTree, family, renderer),
      bind(_element, instance, { host }) {
        let handle: Handle | undefined
        let detach: (() => void) | undefined
        const stop = instance.watch((tracker) => {
          const next = (instance.view(tracker).options as Props).handle as Handle | undefined
          if (next === handle) return
          release()
          handle = next
          detach = handle?.attach(instance)
          if (handle) {
            handleRoots.set(handle, host)
            reattachAll(handle)
          }
        })
        function release() {
          detach?.()
          if (handle && handleRoots.get(handle) === host) {
            handleRoots.delete(handle)
            reattachAll(handle)
          }
          handle = detach = undefined
        }
        return () => {
          stop()
          release()
          takePortalsBack(host)
        }
      },
    },
    // Its key is its id: the author's on the element or the control it wraps, else one per element.
    trigger: {
      options: (host) => ({ key: host.firstElementChild?.id || host.id || idOf(host) }),
      // Outside a root, the root its handle is attached to.
      rootOf(host) {
        const handle = (host as Props).handle as Handle | undefined
        if (!handle) return null
        if (!handleParts.has(handle)) handleParts.set(handle, new Set())
        handleParts.get(handle)!.add(host)
        const root = handleRoots.get(handle)
        if (root && !ready.has(host)) reattachLater(handle)
        return ready.has(host) ? root : null
      },
    },
    portal: portalHooks,
    positioner: {
      options(host) {
        if (!inTree) return {}
        let parentId: string | null = null
        for (const node of ancestors(host)) if ((parentId = nodes.get(node) ?? null)) break
        const nodeId = idOf(host)
        nodes.set(host, nodeId)
        return { nodeId, parentId }
      },
    },
    popup: {
      // The runtime's tree handlers after the author's, as a framework adds them to the popup's props.
      bind(element, instance) {
        const handlers = Object.entries(DISMISS_CAPTURE_EVENT_TYPES).map(
          ([key, type]) =>
            [
              type,
              (event: Event) => (awakeApi(instance) as Props)?.reactTreeProps?.[key]?.(event),
              true,
            ] as const,
        )
        const keydown = (event: Event) =>
          (awakeApi(instance) as Props)?.reactTreeProps?.onKeyDown?.(event)
        const all = [...handlers, ['keydown', keydown, false] as const]
        // The bubbling one joins the parts' route, so a part inside the popup (a command's input) handles the key first.
        const releases = all.map(([type, fn, capture]) => {
          if (!capture) return listen(element, type, fn)
          element.addEventListener(type, fn, true)
          return () => element.removeEventListener(type, fn, true)
        })
        treeHandlers.set(element, all)
        return () => {
          treeHandlers.delete(element)
          for (const release of releases) release()
        }
      },
    },
    // The viewport of a dialog is a container of the popup, not a transition container.
    ...(nested ? {} : { viewport: viewportHooks }),
  }
}

const viewportHooks: PartHooks = {
  // The children are in their `data-current` element before the part binds, so the popup's
  // first measurement sees them as the five render them.
  options(host) {
    if (!currentOf(host)) {
      const current = host.ownerDocument.createElement('div')
      current.setAttribute('data-current', '')
      current.append(...host.childNodes)
      host.append(current)
    }
    return {}
  },
  // The children in a `data-current` element, made again when the state's `viewportKey` changes.
  bind(element, instance) {
    let current = currentOf(element)
    let key: string | undefined
    const stop = instance.watch((tracker) => {
      const state = instance.view(tracker).state as Props
      if (state.viewportKey !== key) {
        key = state.viewportKey
        const next = element.ownerDocument.createElement('div')
        next.setAttribute('data-current', '')
        next.append(...(current ?? element).childNodes)
        if (current) current.replaceWith(next)
        else element.append(next)
        current = next
      }
      current!.toggleAttribute('data-starting-style', Boolean(state.viewportStarting))
    })
    return () => {
      stop()
      current?.replaceWith(...current.childNodes)
    }
  },
}

const currentOf = (element: Element) =>
  (element.querySelector(':scope > [data-current]') as HTMLElement | null) ?? undefined

/** A popup's entry: the element class of each part, its handle class and the handle's factory. */
export type PopupEntry<P extends Primitive, T, H, C> = Elements<P, T> & {
  Handle: H
  createHandle: C
}

export interface PopupOptions extends DefineOptions {
  /** What the root's renderer carries besides the popup layer's (a menu's parent link and id). */
  renderer?: ((host: Element, renderer: Props) => object) | undefined
}

/**
 * `defineParts` for a popup primitive: the `popup` capability's hooks, under the component's own
 * (`parts`), each slot's run after the capability's.
 */
export function definePopup<P extends Primitive, const T extends Tags<P>>(
  primitive: P,
  tags: T,
  { renderer, ...options }: PopupOptions = {},
): Elements<P, T> {
  const own = popupHooks(primitive, renderer)
  const parts: Record<string, PartHooks> = { ...own }
  for (const [slot, hooks] of Object.entries(options.parts ?? {})) {
    const base = own[slot]
    if (!hooks || !base) {
      if (hooks) parts[slot] = hooks
      continue
    }
    parts[slot] = {
      ...base,
      ...hooks,
      options: (host) => ({ ...base.options?.(host), ...hooks.options?.(host) }),
      bind(element, instance, part) {
        const first = base.bind?.(element, instance, part)
        const second = hooks.bind?.(element, instance, part)
        return () => {
          second?.()
          first?.()
        }
      },
    }
  }
  return defineParts(primitive, tags, { ...options, parts })
}
