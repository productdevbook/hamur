/**
 * The popup capability of the generic Svelte renderer (01 · The primitive, As built BN-442): what
 * every popup primitive's generated parts share. A Root passes the layer its `renderer` option, a
 * detached Trigger renders with a handle's instance, a Portal renders into its container with the
 * outside focus guards, a Positioner and a Popup check where they are and join the floating tree
 * and the portals' event forwarding, a Viewport keys its content. The runtime does the rest.
 */
import { flushSync, setContext, untrack } from 'svelte'
import { createSubscriber } from 'svelte/reactivity'
import { stoppedAt } from '@hamur/ui-dom/popups/event'
import { DISMISS_CAPTURE_EVENT_TYPES, DISMISS_CAPTURE_KEYS } from '@hamur/ui-dom/popups/dismiss'
import { awakeApi as runtime } from '@hamur/ui-core/primitive/index'
import type { AnyInstance, Primitive } from '@hamur/ui-core/primitive/index'
import { watchPre } from './effects.svelte'
import { useIsHydrating } from './internals.svelte'
import { delegateEventsIn, providePortal, usePortalContext } from './FloatingPortal.svelte'
import { usePopupBubbling, usePortalBubbling } from './portal-bubbling'
import {
  detachedInstance,
  familyOf,
  provideInstance,
  useInstance,
  usePart,
  usePrimitive,
  useSelect,
} from './primitive.svelte'
import type { PartModel } from './primitive.svelte'
import { FloatingTreeStore, provideFloatingTree, useFloatingTree } from './tree.svelte'

type Props = Record<string, any>
type Handle = {
  readonly instance: AnyInstance | null
  subscribeStore(listener: () => void): () => void
  attach(instance: AnyInstance): () => void
  registerTrigger(id: string, element: Element): () => void
}
type PopupCapability = { tree?: boolean; nest?: string }

// Where a part is inside its family's Root: the Portal, then the Positioner.
export const within = (name: string) => `base-ui:within:${name}`
const capabilityOf = (primitive: Primitive) =>
  (primitive.capabilities as { popup?: PopupCapability }).popup
const commit = () => flushSync()
const COMMIT_EVENTS = ['pointerdown', 'mousedown', 'click', 'keydown', 'keyup']
export const componentOf = (primitive: { name: string }) =>
  primitive.name.replace(/(^|[-_ ])(\w)/g, (_, __, letter: string) => letter.toUpperCase())
/** The root's instance, or the error of a part outside its Root. */
export function requireInstance(name: string) {
  const instance = useInstance(name)
  if (!instance) {
    const component = componentOf({ name })
    throw new Error(
      `Base UI: ${component}RootContext is missing. ` +
        `${component} parts must be placed within <${component}.Root>.`,
    )
  }
  return instance
}

/**
 * A Root's instance with the popup layer's `renderer` (the floating tree, the direction, and what
 * `options().renderer` adds), its handle attached before the parts below set up, and its
 * `actionsRef` kept. `options` holds the root's props, `handle` and `actionsRef` among them.
 */
export function usePopupRoot<P extends Primitive>(
  primitive: P,
  options: () => Props,
  uid: string,
  useDirection?: () => { readonly value: unknown },
) {
  const capability = capabilityOf(primitive)
  const inTree = capability?.tree !== false
  const nested = useInstance(familyOf(primitive))
  const outer = nested || !inTree ? useFloatingTree() : null
  const tree = inTree ? (outer ?? new FloatingTreeStore()) : outer
  if (inTree && !nested) provideFloatingTree(tree!)
  const direction = useDirection?.()
  const renderer = {
    flushSync: (fn: () => void) => flushSync(fn),
    tree: tree ?? undefined,
    get rtl() {
      return direction?.value === 'rtl'
    },
    ...(capability?.nest ? { parent: nested ?? undefined } : {}),
    ...untrack(options).renderer,
  }
  // A drawer reports to the nearest provider, which its primitive names `<id>-provider`.
  const provider =
    'provider' in primitive.options ? { provider: useInstance(`${primitive.name}-provider`) } : {}
  const instance = usePrimitive(
    primitive,
    () => ({ ...options(), renderer, ...provider }) as never,
    uid,
  )
  provideInstance(instance)
  watchPre(
    () => options().handle as Handle | undefined,
    (handle) => handle?.attach(instance),
    { immediate: true },
  )
  const payload = useSelect(instance, (state) => state.payload)
  return {
    instance,
    get payload() {
      return payload.value
    },
  }
}

/** A Trigger's part: of the handle's root once one attaches, else of the Root it is in. */
export function usePopupTrigger(
  primitive: Primitive,
  handle: () => Handle | undefined,
  slotProps: () => Props,
  restProps: () => Props,
  options: Parameters<typeof usePart>[4] = {},
): PartModel {
  const family = familyOf(primitive)
  const root = useInstance(family)
  if (!root && !untrack(handle)) {
    const component = componentOf({ name: family })
    throw new Error(
      capabilityOf(primitive)?.nest
        ? `Base UI: <${component}.Trigger> must be used within <${component}.Root> or provided with a handle.`
        : `Base UI: <${component}.Trigger> must be either used within a <${component}.Root> ` +
            'component or provided with a handle.',
    )
  }
  const standby = untrack(handle) ? detachedInstance(primitive) : null
  const subscribe = createSubscriber((update) => handle()?.subscribeStore(update))
  const attached = $derived.by(() => {
    subscribe()
    return handle()?.instance ?? null
  })
  return usePart(family, 'trigger', slotProps, restProps, {
    ...options,
    instance: () => (attached ?? root ?? standby)!,
    // A discrete event commits what it changed before its microtasks run, as React does: the popup's
    // focus waits for the render that shows it. A handle's trigger is known by id before it binds.
    attach: (element) => {
      for (const type of COMMIT_EVENTS) element.addEventListener(type, commit)
      const release = untrack(() => handle()?.registerTrigger(slotProps().key as string, element))
      return () => {
        for (const type of COMMIT_EVENTS) element.removeEventListener(type, commit)
        release?.()
      }
    },
  })
}

export interface PopupPortal {
  readonly part: PartModel
  /** Where the node is rendered: its container, once known. */
  readonly target: Element | null
  /** The portal's element once it is in its container. */
  readonly node: HTMLElement | null
  /** The runtime's outside focus guards while they are rendered. */
  readonly guards: Props | null
  /** The guards' element refs, once the runtime is awake. */
  readonly refs: Props | null
  /** The guard the runtime put after the active trigger, which follows the portal node (React places it there). */
  readonly triggerGuard: Element | null
}

/** A Portal: renders into `container` (an element, a ref, `null` for none), else the enclosing portal or the body. */
export function usePopupPortal(
  name: string,
  uid: string,
  slotProps: () => Props,
  restProps: () => Props,
  options: { ref?: (element: HTMLElement | null) => void; container: () => any },
): PopupPortal {
  const parent = usePortalContext()
  const hydrating = useIsHydrating(uid).value
  let rendered = $state.raw<HTMLElement | null>(null)
  let node = $state.raw<HTMLElement | null>(null)
  let target = $state.raw<Element | null>(null)

  const part = usePart(name, 'portal', slotProps, () => ({ id: `${uid}-portal`, ...restProps() }), {
    ref(element) {
      if (!element) rendered?.remove()
      rendered = element
      options.ref?.(element)
    },
  })
  setContext(within(name), 'portal')
  const live = requireInstance(name)
  const guards = useSelect(live, (state) => state.guards)
  const api = () => runtime(live)
  const refs = () => api()?.portalGuards?.refs
  providePortal({
    get portalNode() {
      return node
    },
    get beforeInsideRef() {
      return refs()?.beforeInsideRef ?? { current: null }
    },
    get afterInsideRef() {
      return refs()?.afterInsideRef ?? { current: null }
    },
    get beforeOutsideRef() {
      return refs()?.beforeOutsideRef ?? { current: null }
    },
    get afterOutsideRef() {
      return refs()?.afterOutsideRef ?? { current: null }
    },
    setFocusManagerState() {},
  })
  usePortalBubbling(() => node)

  function resolve(): Element | null {
    let value = options.container()
    if (value === null) return null
    if (typeof value === 'function') value = value()
    const resolved =
      value && typeof value === 'object' && 'current' in value ? value.current : value
    return resolved ?? parent?.portalNode ?? document.body
  }
  // A known container in the first pass attaches the node with the Root's own refs; an empty
  // container ref waits for the effect, as the ref's owner attaches later.
  untrack(() => {
    const container = options.container()
    if (
      typeof document !== 'undefined' &&
      !hydrating &&
      !(container && typeof container === 'object' && 'current' in container && !container.current)
    ) {
      target = resolve()
    }
  })
  $effect(() => {
    const next = resolve()
    void parent?.portalNode
    if (next !== target) target = next
  })
  // The node renders in place, keeping the component tree's context, and moves to the end of
  // its container once it exists, as a React portal's does.
  let appended: { element: HTMLElement; target: Element } | null = null
  // A guard that mounted with the node comes before it; only a later one follows the node.
  let initialGuard: Element | null = null
  const triggerGuard = () => api()?.store?.context.triggerFocusTargetRef?.current ?? null
  $effect(() => {
    const element = rendered
    const container = target
    if (!element || !container) {
      node = null
      return
    }
    if (
      element.parentNode !== container ||
      appended?.element !== element ||
      appended.target !== container
    ) {
      container.append(element)
      appended = { element, target: container }
    }
    delegateEventsIn(container)
    if (node !== element) initialGuard = triggerGuard()
    node = element
  })
  return {
    part,
    get target() {
      return target
    },
    get node() {
      return node
    },
    get guards() {
      return guards.value && node ? (api()?.portalGuards ?? null) : null
    },
    get refs() {
      return refs() ?? null
    },
    get triggerGuard() {
      const guard = triggerGuard()
      return guard === initialGuard ? null : guard
    },
  }
}

/** A part of a popup with no Positioner (a Dialog's Viewport). */
export function usePlaced(
  name: string,
  slot: string,
  slotProps: () => Props,
  restProps: () => Props,
  options: Parameters<typeof usePart>[4] = {},
) {
  requireInstance(name)
  return usePart(name, slot, slotProps, restProps, options)
}

/** A Popup: its presses reach the popups above it and `onOpenChangeComplete` follows the commit. */
export function usePopupPopup(
  name: string,
  slotProps: () => Props,
  restProps: () => Props,
  options: Parameters<typeof usePart>[4] = {},
) {
  const instance = requireInstance(name)
  const tree = () => runtime(instance)?.reactTreeProps ?? {}
  usePopupBubbling(tree)
  // The navigation keys stay in the popup, as in a React portal's tree: its own delegated handler
  // stops them before the ancestors' delegated ones.
  const keepNavigationKeys = (event: Event) => {
    tree().onKeyDown?.(event)
    if (event.cancelBubble) stoppedAt.set(event, event.currentTarget as Element)
  }
  const part = usePart(name, 'popup', slotProps, restProps, {
    ...options,
    props: () => ({ onkeydown: keepNavigationKeys }),
    // The runtime's dismiss reads these from the component tree, so a press in the popup is inside.
    attach: (element) => {
      const stops = DISMISS_CAPTURE_KEYS.map((key) => {
        const listener = (event: Event) => tree()[key]?.(event)
        element.addEventListener(DISMISS_CAPTURE_EVENT_TYPES[key], listener, true)
        return () => element.removeEventListener(DISMISS_CAPTURE_EVENT_TYPES[key], listener, true)
      })
      return () => stops.forEach((stop) => stop())
    },
  })
  $effect(() => {
    void part.state
    runtime(instance)?.committed()
  })
  return part
}
