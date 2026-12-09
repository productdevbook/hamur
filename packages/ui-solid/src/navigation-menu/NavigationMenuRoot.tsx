import {
  createComponent,
  createUniqueId,
  merge,
  omit,
  onCleanup,
  untrack,
  useContext,
} from 'solid-js'
import type { JSX } from '@solidjs/web'
import { navigationMenuPrimitive, navigationMenuTags } from '@hamur/ui-dom/navigation-menu'
import { instanceContext, usePart, useSelect } from '../internals/primitive'
import type { PartProps } from '../internals/Element'
import { anchoredPopupParts } from '../internals/primitive-popup-anchored'
import {
  FloatingNodeContext,
  useFloatingParentNodeId,
  useFloatingTree,
} from '../internals/popups/tree'
import type { NavigationMenuChangeEventDetails } from './context'

export const parts = anchoredPopupParts(
  navigationMenuPrimitive,
  navigationMenuTags,
  'NavigationMenu',
)

/** The nearest NavigationMenu root; a nested root's parts read their own. */
export const NavigationMenuInstanceContext = instanceContext(navigationMenuPrimitive)

export function useNavigationMenuInstance() {
  const instance = useContext(NavigationMenuInstanceContext)
  if (!instance) {
    throw new Error(
      'Base UI: NavigationMenuRootContext is missing. ' +
        'Navigation Menu parts must be placed within <NavigationMenu.Root>.',
    )
  }
  return instance
}

export interface NavigationMenuRootActions {
  unmount: () => void
  close: () => void
}

export interface NavigationMenuRootState {
  /** If `true`, the popup is open. */
  open: boolean
  /** Whether the navigation menu is nested. */
  nested: boolean
}

export interface NavigationMenuRootProps<Value = any> extends PartProps<NavigationMenuRootState> {
  /**
   * A ref to imperative actions.
   * - `unmount`: Ends the closing phase of the navigation menu popup after an externally
   *   controlled closing animation finishes. Call `preventUnmountOnClose()` in `onValueChange`
   *   first, otherwise the popup completes closing on its own.
   * - `close`: Closes the navigation menu imperatively when called.
   */
  actionsRef?: { current: NavigationMenuRootActions | null } | undefined
  /** Event handler called after any animations complete when the navigation menu is closed. */
  onOpenChangeComplete?: ((open: boolean) => void) | undefined
  /**
   * The controlled value of the navigation menu item that should be currently open. When
   * non-nullish, the menu will be open. When nullish, the menu will be closed.
   * @default null
   */
  value?: Value | null | undefined
  /**
   * The uncontrolled value of the item that should be initially selected.
   * @default null
   */
  defaultValue?: Value | null | undefined
  /** Callback fired when the value changes. */
  onValueChange?:
    | ((value: Value | null, eventDetails: NavigationMenuChangeEventDetails) => void)
    | undefined
  /**
   * How long to wait before opening the navigation popup. Specified in milliseconds.
   * @default 50
   */
  delay?: number | undefined
  /**
   * How long to wait before closing the navigation popup. Specified in milliseconds.
   * @default 50
   */
  closeDelay?: number | undefined
  /**
   * The orientation of the navigation menu.
   * @default 'horizontal'
   */
  orientation?: 'horizontal' | 'vertical' | undefined
  [attribute: string]: any
}

const OPTIONS = [
  'value',
  'defaultValue',
  'onValueChange',
  'onOpenChangeComplete',
  'actionsRef',
  'delay',
  'closeDelay',
  'orientation',
] as const
const nestedOf = (state: { nested: boolean }) => state.nested

function RootElement(props: Record<string, any>) {
  const instance = useNavigationMenuInstance()
  const tree = useFloatingTree()
  const node = untrack(() => props.node) as { id: string; parentId: string | null }
  // A positioner that bound first registered the node already.
  if (tree && !tree.nodesRef.current.some((candidate) => candidate.id === node.id)) {
    tree.addNode(node)
    onCleanup(() => tree.removeNode(node))
  }
  const nested = untrack(useSelect(instance, nestedOf))
  return createComponent(FloatingNodeContext, {
    value: node,
    get children() {
      return usePart(instance, 'root', omit(props, 'node') as never, nested ? 'div' : 'nav')
    },
  })
}

/**
 * Groups all parts of the navigation menu.
 * Renders a `<nav>` element at the root, or `<div>` element when nested.
 *
 * Documentation: [Base UI Navigation Menu](https://base-ui.com/react/components/navigation-menu)
 */
export function NavigationMenuRoot<Value = any>(
  props: NavigationMenuRootProps<Value>,
): JSX.Element {
  const id = `base-ui-${createUniqueId()}`
  const node = { id, parentId: useFloatingParentNodeId() }
  const options: Record<string, unknown> = {}
  for (const name of OPTIONS) {
    Object.defineProperty(options, name, { enumerable: true, get: () => props[name] })
  }
  return createComponent(
    parts.Root,
    merge(options, {
      renderer: { nodeId: id },
      get children() {
        return createComponent(RootElement, merge(omit(props, ...OPTIONS), { node }))
      },
    }) as never,
  )
}
