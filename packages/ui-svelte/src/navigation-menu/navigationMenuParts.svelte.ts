import { getContext, setContext } from 'svelte'
import { awakeApi } from '@hamur/ui-core/primitive/index'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { DISMISS_CAPTURE_EVENT_TYPES, DISMISS_CAPTURE_KEYS } from '@hamur/ui-dom/popups/dismiss'
import type { NavigationMenuRuntime } from '@hamur/ui-dom/navigation-menu'
import { watchPre } from '../internals/effects.svelte'
import { usePopupBubbling } from '../internals/portal-bubbling'
import type { Hooked } from '../internals/options.svelte'
import { normalizeProps, useInstance, usePart, useSelect } from '../internals/primitive.svelte'
import { within } from '../internals/primitive-popup.svelte'
import {
  provideFloatingNode,
  useFloatingParentNodeId,
  useFloatingTree,
} from '../internals/tree.svelte'

type Props = Record<string | symbol, any>

const NAME = 'navigation-menu'
const itemKey = Symbol('NavigationMenuItem')
const CAPTURED = ['mousedown', 'pointerdown', 'mouseup', 'touchend', 'touchmove', 'click']

function requireRoot() {
  const instance = useInstance(NAME)
  if (!instance) {
    throw new Error(
      'Base UI: NavigationMenuRootContext is missing. ' +
        'Navigation Menu parts must be placed within <NavigationMenu.Root>.',
    )
  }
  return instance
}

const runtimeOf = (instance: AnyInstance) =>
  awakeApi(instance) as unknown as NavigationMenuRuntime | null

/** The id of the root's floating tree node: its positioner and its contents belong to it. */
export function useNavigationMenuRootOptions(_options: () => Props, uid: string) {
  const nodeId = `${uid}-node`
  return () => ({ renderer: { nodeId } })
}

/** The root's node of the floating tree, and the tag it renders (a `div` when nested). */
export function useNavigationMenuRoot(instance: AnyInstance, uid: string, _options: () => Props) {
  const id = `${uid}-node`
  const tree = useFloatingTree()
  const node = { id, parentId: useFloatingParentNodeId() }
  watchPre(
    () => tree,
    (current) => {
      if (!current || current.nodesRef.current.some((candidate) => candidate.id === id)) {
        return undefined
      }
      current.addNode(node)
      return () => current.removeNode(node)
    },
    { immediate: true },
  )
  provideFloatingNode(() => id)
  const nested = useSelect(instance, (state) => state.nested as boolean)
  return {
    get tag() {
      return nested.value ? 'div' : 'nav'
    },
  }
}

/** The list's dismissal runs in the capture phase, which a slot's events do not. */
export function useNavigationMenuList(slotProps: () => Props, restProps: () => Props): Hooked {
  const instance = requireRoot()
  const authors: Record<string, ((event: Event) => void) | undefined> = {}
  // A press in a popup rendered below the list (a dialog in a content) counts as inside it.
  usePopupBubbling(() =>
    Object.fromEntries(
      DISMISS_CAPTURE_KEYS.map((key) => [
        key,
        (event: Event) => runtimeOf(instance)?.listCapture(DISMISS_CAPTURE_EVENT_TYPES[key], event),
      ]),
    ),
  )
  const handlers = Object.fromEntries(
    CAPTURED.map((type) => [
      `on${type}capture`,
      (event: Event) => {
        runtimeOf(instance)?.listCapture(type, event)
        authors[type]?.(event)
      },
    ]),
  )
  return {
    slot: slotProps,
    rest: () => {
      const own = normalizeProps(restProps())
      for (const type of CAPTURED) authors[type] = own[`on${type}capture`]
      return { ...own, ...handlers }
    },
  }
}

export function useNavigationMenuItemContext() {
  const item = getContext<{ readonly value: unknown } | undefined>(itemKey)
  if (!item) {
    throw new Error(
      'Base UI: NavigationMenuItem parts must be used within a <NavigationMenu.Item>.',
    )
  }
  return item
}

/** An item: its `value`, or an id, keys its trigger, its icon and its content. */
export function useNavigationMenuItem(
  _slotProps: () => Props,
  restProps: () => Props,
  uid: string,
): Hooked {
  requireRoot()
  const value = $derived(restProps().value ?? `base-ui-${uid}`)
  setContext(itemKey, {
    get value() {
      return value
    },
  })
  return {
    slot: () => ({ key: value }),
    rest: () => {
      const { value: _, ...rest } = restProps()
      return rest
    },
  }
}

export function useNavigationMenuIcon(
  _slotProps: () => Props,
  restProps: () => Props,
  _uid: string,
): Hooked {
  const item = useNavigationMenuItemContext()
  return { slot: () => ({ key: item.value }), rest: restProps }
}

/** An arrow is placed by a positioner. */
export function useNavigationMenuArrow(slotProps: () => Props, restProps: () => Props): Hooked {
  requireRoot()
  if (getContext(within(NAME)) !== 'positioner') {
    throw new Error(
      'Base UI: NavigationMenuPositionerContext is missing. ' +
        'NavigationMenuPositioner parts must be placed within <NavigationMenu.Positioner>.',
    )
  }
  return { slot: slotProps, rest: restProps }
}

/** A positioner of the root's node, which the Root registered, in its Portal or in place. */
export function useNavigationMenuPositioner(
  slotProps: () => Props,
  restProps: () => Props,
  options: Parameters<typeof usePart>[4] = {},
) {
  requireRoot()
  const nodeId = useFloatingParentNodeId() ?? undefined
  setContext(within(NAME), 'positioner')
  return usePart(NAME, 'positioner', () => ({ ...slotProps(), nodeId }), restProps, options)
}

/**
 * A trigger's item: the content renders where it is, in the viewport once there is one, and
 * while its item is mounted (or `keepMounted`).
 */
export function useNavigationMenuContent(
  keepMounted: () => boolean | undefined,
  restProps: () => Props,
  ref: (node: HTMLElement | null) => void,
) {
  const instance = requireRoot()
  const item = useNavigationMenuItemContext()
  const mounted = useSelect(instance, (state) => state.contentMounted.has(item.value) as boolean)
  let target = $state.raw<HTMLElement | null>(null)
  let seen = $state.raw(false)
  $effect(() => {
    void mounted.value
    const api = runtimeOf(instance)
    if (!api) return undefined
    const read = () => {
      target = api.viewportTarget()
      seen = api.viewportSeen()
    }
    read()
    return api.subscribeViewport(read)
  })
  const inline = $derived(Boolean(keepMounted()) && !target && !seen)
  const shown = $derived((mounted.value || Boolean(keepMounted())) && (inline || target != null))
  let element: HTMLElement | null = null
  // The element renders in place, so it keeps the component tree's context, and moves into the viewport.
  const place = () => {
    if (element && target && !inline && element.parentNode !== target) target.append(element)
  }
  $effect(place)
  const part = usePart(
    NAME,
    'content',
    () => ({ key: item.value, keepMounted: keepMounted() }),
    restProps,
    {
      ref(node) {
        if (!node) element?.remove()
        element = node
        place()
        ref(node)
      },
    },
  )
  return {
    part,
    get shown() {
      return shown
    },
  }
}

/** A viewport without a positioner is inline: the contents move into its inner element. */
export function useNavigationMenuViewport() {
  const instance = requireRoot()
  const positioned = getContext(within(NAME)) === 'positioner'
  let inner = $state.raw<HTMLElement | null>(null)
  const open = useSelect(instance, (state) => state.open as boolean)
  $effect(() => {
    void open.value
    const api = runtimeOf(instance)
    if (!api || positioned || !inner) return undefined
    const element = inner
    api.setViewportTarget(element)
    return () => api.setViewportTarget(null)
  })
  return {
    positioned,
    target(node: HTMLElement) {
      inner = node
      return () => {
        inner = null
      }
    },
  }
}
