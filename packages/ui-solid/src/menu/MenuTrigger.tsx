import { createComponent, merge, untrack, useContext } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { MenuHandle } from '@hamur/ui-dom/menu'
import type { PartProps } from '../internals/Element'
import { useCompositeItem, useCompositeRootContext } from '../internals/composite'
import { useFloatingParentNodeId, useFloatingTree } from '../internals/popups/tree'
import { withProps } from '../internals/withProps'
import { MenubarContext } from './context'
import { MenuInstanceContext, menubarContext, parts } from './MenuRoot'

export interface MenuTriggerState {
  /** Whether the menu is currently disabled. */
  disabled: boolean
  /** Whether the menu is currently open. */
  open: boolean
}

export interface MenuTriggerProps<Payload = unknown> extends PartProps<MenuTriggerState> {
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the component renders a native `<button>` element when replacing it via the `render`
   * prop. Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
  /** The id of the trigger. Also identifies it as the active trigger of a controlled menu. */
  id?: string | undefined
  /** Whether the menu should also open when the trigger is hovered. */
  openOnHover?: boolean | undefined
  /**
   * How long to wait before the menu may be opened on hover. Specified in milliseconds.
   * Requires the `openOnHover` prop.
   * @default 100
   */
  delay?: number | undefined
  /**
   * How long to wait before closing the menu that was opened on hover. Specified in milliseconds.
   * Requires the `openOnHover` prop.
   * @default 0
   */
  closeDelay?: number | undefined
  /** A handle to associate the trigger with a menu. */
  handle?: MenuHandle<Payload> | undefined
  /** A payload to pass to the menu when it is opened. */
  payload?: Payload | undefined
  [attribute: string]: any
}

/**
 * A button that opens the menu.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export function MenuTrigger<Payload = unknown>(props: MenuTriggerProps<Payload>): JSX.Element {
  const root = useContext(MenuInstanceContext)
  const menubar = useContext(MenubarContext)
  if (!root && !untrack(() => props.handle)) {
    throw new Error(
      'Base UI: <Menu.Trigger> must be either used within a <Menu.Root> component or provided with a handle.',
    )
  }
  // The popup hands the arrow keys it does not use to the composite its trigger sits in.
  const relay = useCompositeRootContext()?.relayKeyboardEvent
  const own = relay ? merge(props, { keyboardEventRelay: relay }) : props
  return menubar
    ? MenubarTrigger(own as MenuTriggerProps, menubar)
    : createComponent(parts.Trigger, own as never)
}

/** A trigger of a Menubar's menu: an item of the menubar's composite, with the `menuitem` role. */
function MenubarTrigger(props: MenuTriggerProps, menubar: Record<string, any>): JSX.Element {
  const item = useCompositeItem()
  const tree = useFloatingTree()
  const parentNodeId = useFloatingParentNodeId()
  const link = { type: 'menubar', context: menubarContext(menubar), tree, parentNodeId }
  const composite = untrack(() => item.props()) as Record<string, unknown>
  const extra: PropertyDescriptorMap = {
    role: { value: 'menuitem', enumerable: true },
    menubar: { value: link, enumerable: true },
    disabled: { get: () => Boolean(props.disabled) || Boolean(menubar.disabled), enumerable: true },
    ref: {
      get: () => [item.ref, ...(Array.isArray(props.ref) ? props.ref : [props.ref])],
      enumerable: true,
    },
  }
  for (const key of Object.keys(composite)) {
    if (typeof composite[key] === 'function') {
      // The composite's handlers read the root's state when they run.
      const handler = (event: Event) => {
        untrack(() => (item.props() as Record<string, any>)[key])?.(event)
        const author = props[key]
        if (typeof author === 'function') author(event)
      }
      extra[key] = { value: handler, enumerable: true }
    } else {
      extra[key] = { get: () => (item.props() as Record<string, any>)[key], enumerable: true }
    }
  }
  return createComponent(parts.Trigger, withProps(props, extra) as never)
}
