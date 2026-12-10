'use client'
import * as React from 'react'
import { navigationMenuPrimitive, navigationMenuTags } from '@hamur/ui-dom/navigation-menu'
import { useIsoLayoutEffect } from '@hamur/ui-utils/useIsoLayoutEffect'
import { useId } from '@hamur/ui-utils/useId'
import { anchoredPopupParts } from '../../internals/primitive-popup-anchored'
import { instanceContext, usePart, useSelect } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'
import type { BaseUIChangeEventDetails } from '../../internals/createBaseUIEventDetails'
import type { REASONS } from '../../internals/reasons'
import {
  FloatingNodeContext,
  useFloatingParentNodeId,
  useFloatingTree,
} from '../../utils/popups/tree/FloatingTree'

const parts = anchoredPopupParts(navigationMenuPrimitive, navigationMenuTags, 'NavigationMenu')

/** The nearest NavigationMenu root; a nested root's parts read their own. */
export const NavigationMenuInstanceContext = instanceContext(navigationMenuPrimitive)

export function useNavigationMenuInstance() {
  const instance = React.useContext(NavigationMenuInstanceContext)
  if (!instance) {
    throw new Error(
      'Base UI: NavigationMenuRootContext is missing. ' +
        'Navigation Menu parts must be placed within <NavigationMenu.Root>.',
    )
  }
  return instance
}

const OPTIONS = new Set([
  'value',
  'defaultValue',
  'onValueChange',
  'onOpenChangeComplete',
  'actionsRef',
  'delay',
  'closeDelay',
  'orientation',
])
const nestedOf = (state: { nested: boolean }) => state.nested

function RootElement(
  props: Record<string, any> & { node: { id: string; parentId: string | null } },
) {
  const { node, ...rest } = props
  const instance = useNavigationMenuInstance()
  const tree = useFloatingTree()
  // A positioner that bound first registered the node already.
  useIsoLayoutEffect(() => {
    if (!tree || tree.nodesRef.current.some((candidate) => candidate.id === node.id)) {
      return undefined
    }
    const own = { id: node.id, parentId: node.parentId }
    tree.addNode(own)
    return () => tree.removeNode(own)
  }, [tree, node])
  const nested = useSelect(instance, nestedOf)
  const element = usePart(instance, 'root', rest, nested ? 'div' : 'nav')
  return <FloatingNodeContext.Provider value={node}>{element}</FloatingNodeContext.Provider>
}

/**
 * Groups all parts of the navigation menu.
 * Renders a `<nav>` element at the root, or `<div>` element when nested.
 *
 * Documentation: [Base UI Navigation Menu](https://base-ui.com/react/components/navigation-menu)
 */
export const NavigationMenuRoot = function NavigationMenuRoot(
  props: NavigationMenuRoot.Props,
): React.JSX.Element {
  const options: Record<string, unknown> = {}
  const rest: Record<string, unknown> = {}
  for (const [name, value] of Object.entries(props)) {
    ;(OPTIONS.has(name) ? options : rest)[name] = value
  }
  const id = useId() as string
  const parentId = useFloatingParentNodeId()
  const node = React.useMemo(() => ({ id, parentId }), [id, parentId])
  const renderer = React.useMemo(() => ({ nodeId: id }), [id])
  return (
    <parts.Root {...options} renderer={renderer}>
      <RootElement {...rest} node={node} />
    </parts.Root>
  )
} as unknown as {
  <Value = any>(
    props: NavigationMenuRoot.Props<Value> & React.RefAttributes<HTMLElement>,
  ): React.JSX.Element
}

export interface NavigationMenuRootState {
  /**
   * If `true`, the popup is open.
   */
  open: boolean
  /**
   * Whether the navigation menu is nested.
   */
  nested: boolean
}

export interface NavigationMenuRootProps<Value = any> extends BaseUIComponentProps<
  'nav',
  NavigationMenuRootState
> {
  /**
   * A ref to imperative actions.
   * - `unmount`: Ends the closing phase of the navigation menu popup after an externally controlled closing animation finishes.
   * Call `preventUnmountOnClose()` in `onValueChange` first, otherwise the navigation menu popup completes closing on its own.
   * Whether it leaves the DOM is decided by `keepMounted` on the portal.
   * - `close`: Closes the navigation menu imperatively when called.
   */
  actionsRef?: React.RefObject<NavigationMenuRoot.Actions | null> | undefined
  /**
   * Event handler called after any animations complete when the navigation menu is closed.
   */
  onOpenChangeComplete?: ((open: boolean) => void) | undefined
  /**
   * The controlled value of the navigation menu item that should be currently open.
   * When non-nullish, the menu will be open. When nullish, the menu will be closed.
   *
   * To render an uncontrolled navigation menu, use the `defaultValue` prop instead.
   * @default null
   */
  value?: Value | null | undefined
  /**
   * The uncontrolled value of the item that should be initially selected.
   *
   * To render a controlled navigation menu, use the `value` prop instead.
   * @default null
   */
  defaultValue?: Value | null | undefined
  /**
   * Callback fired when the value changes.
   */
  onValueChange?:
    | ((value: Value | null, eventDetails: NavigationMenuRoot.ChangeEventDetails) => void)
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
}

export interface NavigationMenuRootActions {
  unmount: () => void
  close: () => void
}

export type NavigationMenuRootChangeEventReason =
  | typeof REASONS.triggerPress
  | typeof REASONS.triggerHover
  | typeof REASONS.outsidePress
  | typeof REASONS.listNavigation
  | typeof REASONS.focusOut
  | typeof REASONS.escapeKey
  | typeof REASONS.linkPress
  | typeof REASONS.imperativeAction
  | typeof REASONS.none

export type NavigationMenuRootChangeEventDetails =
  BaseUIChangeEventDetails<NavigationMenuRoot.ChangeEventReason> & {
    /** Prevents the popup from unmounting until the `unmount` action is called. */
    preventUnmountOnClose: () => void
  }

export namespace NavigationMenuRoot {
  export type State = NavigationMenuRootState
  export type Props<TValue = any> = NavigationMenuRootProps<TValue>
  export type Value<TValue = any> = TValue | null
  export type Actions = NavigationMenuRootActions
  export type ChangeEventReason = NavigationMenuRootChangeEventReason
  export type ChangeEventDetails = NavigationMenuRootChangeEventDetails
}

export { parts as navigationMenuParts }
