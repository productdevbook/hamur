import {
  ApplicationRef,
  DestroyRef,
  ElementRef,
  InjectionToken,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core'
import type { Provider, Signal } from '@angular/core'
import { awakeApi } from '@hamur/ui-core/primitive/index'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { navigationMenuPrimitive } from '@hamur/ui-dom/navigation-menu'
import { DISMISS_CAPTURE_EVENT_TYPES, DISMISS_CAPTURE_KEYS } from '@hamur/ui-dom/popups/dismiss'
import type { NavigationMenuRuntime } from '@hamur/ui-dom/navigation-menu'
import { addEventListener } from '@hamur/ui-utils/addEventListener'
import { mergeCleanups } from '@hamur/ui-utils/mergeCleanups'
import { injectDirection } from '../internals/direction'
import { appendNodes } from '../internals/dom'
import { hostAnchors } from '../internals/hostAnchors'
import { createBaseUiId } from '../internals/ids'
import { derived, instanceOf, renderNow, tokenOf } from '../internals/primitive'
import type { PartHooks, Root } from '../internals/primitive'
import { INSIDE_PRESS_SCOPE } from '../internals/insidePressScope'
import { POPUP_POSITIONER } from '../internals/primitive-popup'
import { SSR_STATE, injectSsrState, markAdded, markPlaceholder } from '../internals/ssr'
import { FLOATING_NODE, injectFloatingTree, useFloatingNodeId } from '../internals/tree'

type Owner = { [member: string]: any }

const MISSING_ROOT =
  'Base UI: NavigationMenuRootContext is missing. Navigation Menu parts must be placed within <NavigationMenu.Root>.'
const MISSING_ITEM =
  'Base UI: NavigationMenuItem parts must be used within a <NavigationMenu.Item>.'
const MISSING_POSITIONER =
  'Base UI: NavigationMenuPositionerContext is missing. NavigationMenuPositioner parts must be placed within <NavigationMenu.Positioner>.'

const hostOf = () => inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
const apiOf = (instance: AnyInstance) => awakeApi(instance) as NavigationMenuRuntime | null

function requireRoot(): Root {
  const root = inject(tokenOf(navigationMenuPrimitive), { optional: true })
  if (!root) throw new Error(MISSING_ROOT)
  return root
}

export const injectNavigationMenuPart = (_owner?: object): PartHooks => (requireRoot(), {})

interface ContentPresence {
  present: () => boolean
}
const CONTENT_PRESENCE = new InjectionToken<ContentPresence>('BaseUiNavigationMenuContent')

export const provideNavigationMenuContent: Provider = {
  provide: CONTENT_PRESENCE,
  useFactory: (): ContentPresence => ({ present: () => true }),
}

/** What is inside a content binds with it: the roving group the items join is the content's. */
function injectContentPresence() {
  const content = inject(CONTENT_PRESENCE, { optional: true })
  return () => content?.present() ?? true
}

export function injectNavigationMenuLink(_owner?: object): PartHooks {
  requireRoot()
  return { present: injectContentPresence() }
}

/** The root's floating node, which its positioner and the menus nested in it belong to. */
export const provideNavigationMenuNode: Provider = {
  provide: FLOATING_NODE,
  useFactory: () => ({ id: undefined as string | undefined }),
}

/** What the runtime reads of the renderer: the node, the tree, the direction and the menu above. */
export function injectNavigationMenuRoot(_owner?: object): PartHooks {
  const node = inject(FLOATING_NODE) as { id: string | undefined }
  const getTree = injectFloatingTree()
  node.id = useFloatingNodeId(getTree)
  const enclosing = inject(tokenOf(navigationMenuPrimitive), { optional: true, skipSelf: true })
  const direction = injectDirection()
  const render = renderNow(inject(ApplicationRef))
  const hydrating = untracked(inject(SSR_STATE).hydrating)
  const renderer = {
    flushSync(fn: () => void) {
      fn()
      render()
    },
    hydrating,
    nodeId: node.id,
    get tree() {
      return getTree() ?? undefined
    },
    get rtl() {
      return direction() === 'rtl'
    },
    get parent() {
      return enclosing ? instanceOf(enclosing) : undefined
    },
  }
  return { options: () => ({ renderer }) }
}

/**
 * The list's dismissal runs in the capture phase, which a slot's events do not. React delivers a
 * press inside portaled content (a dialog in a content) to the list above it; the scope hands it
 * the same way.
 */
export function injectNavigationMenuList(_owner?: object): PartHooks {
  const root = requireRoot()
  const scope = inject(INSIDE_PRESS_SCOPE)
  const handlers = Object.fromEntries(
    DISMISS_CAPTURE_KEYS.map((key) => [
      key,
      (event: Event) =>
        apiOf(instanceOf(root))?.listCapture(DISMISS_CAPTURE_EVENT_TYPES[key], event),
    ]),
  )
  scope.floating = handlers
  inject(DestroyRef).onDestroy(() => {
    if (scope.floating === handlers) scope.floating = undefined
  })
  return {
    present: injectContentPresence(),
    bound: (_, element) =>
      mergeCleanups(
        ...DISMISS_CAPTURE_KEYS.map((key) =>
          addEventListener(element, DISMISS_CAPTURE_EVENT_TYPES[key], handlers[key]!, true),
        ),
      ),
  }
}

interface ItemContext {
  value: Signal<unknown>
}
const NAVIGATION_MENU_ITEM = new InjectionToken<ItemContext>('BaseUiNavigationMenuItem')

export const provideNavigationMenuItem: Provider = {
  provide: NAVIGATION_MENU_ITEM,
  useFactory: () => ({}) as ItemContext,
}

export function injectNavigationMenuItem(owner: Owner): PartHooks {
  requireRoot()
  const generated = createBaseUiId()
  const value = computed(() => owner.value() ?? generated)
  inject(NAVIGATION_MENU_ITEM).value = value
  return { props: () => ({ key: value() }) }
}

function itemOf() {
  requireRoot()
  const item = inject(NAVIGATION_MENU_ITEM, { optional: true })
  if (!item) throw new Error(MISSING_ITEM)
  return item.value
}

/** A trigger and its icon are keyed by their item's value. */
export function injectNavigationMenuTrigger(_owner?: object): PartHooks {
  const root = requireRoot()
  const key = itemOf()
  const ssr = injectSsrState()
  const active = derived(root, (instance, tracker) => {
    const state = instance.view(tracker).state as {
      open: boolean
      value: { is(key: unknown): boolean }
    }
    return state.open && state.value.is(key())
  })
  return {
    props: () => ({ key: key() }),
    present: injectContentPresence(),
    // The server has no popup to register its id: the trigger names the id the popup will render; the hydrating render keeps it.
    attrs: () =>
      (root.server || ssr.hydrating()) && active().value
        ? { 'aria-controls': `${root.id}-popup` }
        : {},
  }
}
export const injectNavigationMenuIcon = (_owner?: object): PartHooks => {
  const key = itemOf()
  return { props: () => ({ key: key() }) }
}

export const appendDownMark = (host: HTMLElement) => {
  if (host.childNodes.length === 0) host.textContent = '▼'
}

export const injectNavigationMenuPortalContext = (owner: Owner) => ({
  get keepMounted(): boolean {
    return Boolean(owner.keepMounted())
  },
})

/** The positioner belongs to the root's floating node, as upstream's `nodeId`. */
export function injectNavigationMenuPositioner(_owner?: object): PartHooks {
  requireRoot()
  const node = inject(FLOATING_NODE, { optional: true, skipSelf: true })
  return { props: () => ({ nodeId: node?.id }) }
}

export function injectNavigationMenuArrow(_owner?: object): PartHooks {
  requireRoot()
  if (!inject(POPUP_POSITIONER, { optional: true })) throw new Error(MISSING_POSITIONER)
  return {}
}

/**
 * The viewport shows the content of the open item. Without a positioner it holds the contents in
 * an inner `div`, which the server renders too: it is marked as added, so the hydrating client
 * takes it out and adds its own.
 */
export function injectNavigationMenuViewport(_owner?: object): PartHooks {
  requireRoot()
  const host = hostOf()
  const positioned = inject(POPUP_POSITIONER, { optional: true }) != null
  if (!host.id) host.id = createBaseUiId()
  let wrapper: HTMLElement | null = null
  if (!positioned) {
    const element = (wrapper = markAdded(host.ownerDocument.createElement('div')))
    let adopting = false
    const adopt = () => {
      adopting = true
      for (const node of Array.from(host.childNodes)) {
        if (node !== element && !(node as Element).hasAttribute?.('data-base-ui-focus-guard')) {
          appendNodes(element, node)
        }
      }
      if (element.parentNode !== host) appendNodes(host, element)
      adopting = false
    }
    appendNodes(host, element)
    const destroy = inject(DestroyRef)
    afterNextRender(() => {
      adopt()
      const observer = new MutationObserver(() => adopting || adopt())
      observer.observe(host, { childList: true })
      destroy.onDestroy(() => observer.disconnect())
    })
  }
  return {
    bound: (instance) => {
      const target = wrapper
      if (!target) return undefined
      const cancel = instance.whenAwake(() => apiOf(instance)?.setViewportTarget(target))
      return () => {
        cancel()
        apiOf(instance)?.setViewportTarget(null)
      }
    },
  }
}

/** Moves the host into `container` while it shows, leaving a comment where it was written. */
function useHostPlacement(
  host: HTMLElement,
  where: () => 'inline' | 'portal' | 'none',
  container: () => HTMLElement | null,
) {
  let placeholder: Comment | null = null
  effect(() => {
    const place = where()
    const into = container()
    untracked(() => {
      if (!placeholder) {
        if (!host.parentNode) return
        placeholder = host.ownerDocument.createComment('NavigationMenuContent')
        host.parentNode.insertBefore(placeholder, host)
        hostAnchors.set(host, placeholder)
        markPlaceholder(placeholder, host)
      }
      if (place === 'inline') {
        if (host.parentNode !== placeholder.parentNode) {
          placeholder.parentNode?.insertBefore(host, placeholder.nextSibling)
        }
      } else if (place === 'portal' && into) {
        if (host.parentNode !== into) appendNodes(into, host)
      } else if (host.parentNode) {
        host.remove()
      }
    })
  })
  inject(DestroyRef).onDestroy(() => {
    placeholder?.remove()
    host.remove()
  })
}

/**
 * A content renders while its item is mounted (or `keepMounted`), moved into the viewport; a kept
 * content stays in place, hidden, until a viewport has been seen.
 */
export function injectNavigationMenuContent(owner: Owner): PartHooks {
  const key = itemOf()
  const root = inject(tokenOf(navigationMenuPrimitive))
  const own = inject(CONTENT_PRESENCE)
  const outer = inject(CONTENT_PRESENCE, { optional: true, skipSelf: true })
  const host = hostOf()
  const mounted = derived(root, (instance, tracker) =>
    (instance.view(tracker).state as any).contentMounted.has(key()),
  )
  const version = signal(0)
  const bump = () => {
    try {
      version.update((count) => count + 1)
    } catch {
      queueMicrotask(() => version.update((count) => count + 1))
    }
  }
  effect((onCleanup) => {
    mounted()
    const api = apiOf(untracked(() => instanceOf(root)))
    if (api) onCleanup(api.subscribeViewport(bump))
  })
  const viewport = computed(() => {
    version()
    mounted()
    const api = apiOf(instanceOf(root))
    return api
      ? { element: api.viewportTarget() as HTMLElement | null, seen: api.viewportSeen() }
      : null
  })
  const placement = computed(() => {
    const target = viewport()
    const kept = Boolean(owner.keepMounted())
    if (!mounted().value && !kept) return 'none'
    if (kept && !target?.element && !target?.seen) return 'inline'
    return target?.element ? 'portal' : 'none'
  })
  useHostPlacement(host, placement, () => viewport()?.element ?? null)
  own.present = () => placement() !== 'none' && (outer?.present() ?? true)
  return { props: () => ({ key: key() }), present: own.present }
}
