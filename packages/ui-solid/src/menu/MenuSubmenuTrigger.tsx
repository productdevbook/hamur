import { merge, onSettled, untrack, useContext } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { isElementDisabled } from '@hamur/ui-utils/isElementDisabled'
import { warn } from '@hamur/ui-utils/warn'
import type { PartProps } from '../internals/Element'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { MenuInstanceContext, MenuSubmenuContext, usePartKey } from './MenuRoot'

export interface MenuSubmenuTriggerState {
  /** Whether the component should ignore user interaction. */
  disabled: boolean
  /** Whether the item is highlighted. */
  highlighted: boolean
  /** Whether the menu is currently open. */
  open: boolean
}

export interface MenuSubmenuTriggerProps extends PartProps<MenuSubmenuTriggerState> {
  id?: string | undefined
  /**
   * Overrides the text label to use when the item is matched during keyboard text navigation.
   */
  label?: string | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the component renders a native `<button>` element when replacing it via the `render`
   * prop.
   * @default false
   */
  nativeButton?: boolean | undefined
  /**
   * Whether the menu should also open when the trigger is hovered.
   * @default true
   */
  openOnHover?: boolean | undefined
  /**
   * How long to wait before the menu may be opened on hover. Specified in milliseconds.
   * @default 100
   */
  delay?: number | undefined
  /**
   * How long to wait before closing the menu that was opened on hover. Specified in milliseconds.
   * @default 0
   */
  closeDelay?: number | undefined
  [attribute: string]: any
}

/**
 * A menu item that opens a submenu.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export function MenuSubmenuTrigger(props: MenuSubmenuTriggerProps): JSX.Element {
  const submenu = useContext(MenuSubmenuContext)
  const instance = useContext(MenuInstanceContext)
  if (!submenu || !instance) {
    throw new Error('Base UI: <Menu.SubmenuTrigger> must be placed in <Menu.SubmenuRoot>.')
  }
  const key = usePartKey(() => props.id)
  let element: HTMLElement | undefined
  if (process.env.NODE_ENV !== 'production') {
    onSettled(() => {
      const menuDisabled = Boolean((instance.state as { disabled?: boolean }).disabled)
      if (
        element &&
        isElementDisabled(element) &&
        !untrack(() => props.disabled) &&
        !menuDisabled
      ) {
        warn(
          'A disabled element was detected on <Menu.SubmenuTrigger>. To properly disable the trigger, use the `disabled` prop on the component instead of setting it on the rendered element.',
        )
      }
    })
  }
  return usePart(
    instance,
    'submenuTrigger',
    merge(props, {
      key,
      filterGroup: submenu.group ?? undefined,
      get ref() {
        return [(target: HTMLElement) => (element = target), props.ref]
      },
    }) as UsePartProps,
    'div',
  )
}
