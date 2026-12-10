'use client'
import * as React from 'react'
import { isElementDisabled } from '@hamur/ui-utils/isElementDisabled'
import { warn } from '@hamur/ui-utils/warn'
import { SafeReact } from '@hamur/ui-utils/safeReact'
import { useMergedRefs } from '@hamur/ui-utils/useMergedRefs'
import { usePart } from '../../internals/primitive'
import type { BaseUIComponentProps, NonNativeButtonProps } from '../../internals/types'
import { MenuInstanceContext, MenuSubmenuContext, usePartKey } from '../root/MenuRoot'

function MenuSubmenuTriggerPart(
  props: MenuSubmenuTrigger.Props & React.RefAttributes<HTMLElement>,
) {
  const submenu = React.useContext(MenuSubmenuContext)
  const instance = React.useContext(MenuInstanceContext)
  if (!submenu || !instance) {
    throw new Error('Base UI: <Menu.SubmenuTrigger> must be placed in <Menu.SubmenuRoot>.')
  }
  const key = usePartKey(props.id)
  const elementRef = React.useRef<HTMLElement | null>(null)
  const ref = useMergedRefs(props.ref, elementRef)
  if (process.env.NODE_ENV !== 'production') {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    React.useEffect(() => {
      const element = elementRef.current
      const menuDisabled = Boolean((instance.state as { disabled?: boolean }).disabled)
      if (element && isElementDisabled(element) && !props.disabled && !menuDisabled) {
        const ownerStackMessage = SafeReact.captureOwnerStack?.() || ''
        warn(
          `A disabled element was detected on <Menu.SubmenuTrigger>. To properly disable the trigger, use the \`disabled\` prop on the component instead of setting it on the rendered element.${ownerStackMessage}`,
        )
      }
    })
  }
  const own = { ...props, ref, partKey: key, filterGroup: submenu.group }
  return usePart(instance, 'submenuTrigger', own, 'div')
}

/**
 * A menu item that opens a submenu.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export const MenuSubmenuTrigger =
  MenuSubmenuTriggerPart as unknown as React.ForwardRefExoticComponent<
    Omit<MenuSubmenuTrigger.Props, 'ref'> & React.RefAttributes<HTMLElement>
  >

export interface MenuSubmenuTriggerState {
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
  /**
   * Whether the item is highlighted.
   */
  highlighted: boolean
  /**
   * Whether the menu is currently open.
   */
  open: boolean
}

export interface MenuSubmenuTriggerProps
  extends NonNativeButtonProps, BaseUIComponentProps<'div', MenuSubmenuTriggerState> {
  onClick?: BaseUIComponentProps<'div', MenuSubmenuTriggerState>['onClick'] | undefined
  /**
   * Overrides the text used for keyboard text navigation and filtering.
   * Falls back to the rendered text when not provided.
   */
  label?: string | undefined
  /**
   * @ignore
   */
  id?: string | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * How long to wait before the menu may be opened on hover. Specified in milliseconds.
   *
   * Requires the `openOnHover` prop.
   * @default 100
   */
  delay?: number | undefined
  /**
   * How long to wait before closing the menu that was opened on hover.
   * Specified in milliseconds.
   *
   * Requires the `openOnHover` prop.
   * @default 0
   */
  closeDelay?: number | undefined
  /**
   * Whether the menu should also open when the trigger is hovered.
   * @default true
   */
  openOnHover?: boolean | undefined
}

export namespace MenuSubmenuTrigger {
  export type Props = MenuSubmenuTriggerProps
  export type State = MenuSubmenuTriggerState
}
