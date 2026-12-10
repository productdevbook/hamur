'use client'
import * as React from 'react'
import type { MenuHandle } from '@hamur/ui-dom/menu'
import { useMergedRefs } from '@hamur/ui-utils/useMergedRefs'
import { useCompositeRootContext } from '../../internals/composite/root/CompositeRootContext'
import { useCompositeItem } from '../../internals/composite/item/useCompositeItem'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { mergeProps } from '../../merge-props'
import { useMenubarContext } from '../../menubar/MenubarContext'
import { MenuInstanceContext, menuParts, useMenubarLink } from '../root/MenuRoot'

/** A trigger of a Menubar's menu: an item of the menubar's composite, with the `menuitem` role. */
function MenubarTrigger(props: MenuTrigger.Props & React.RefAttributes<HTMLElement>) {
  const { compositeProps, compositeRef } = useCompositeItem()
  const menubar = useMenubarContext()
  const link = useMenubarLink()
  const ref = useMergedRefs(compositeRef, props.ref)
  const disabled = props.disabled || menubar.disabled
  const merged = mergeProps(compositeProps as never, { role: 'menuitem' }, {
    ...props,
    disabled,
    menubar: link,
  } as never)
  return <menuParts.Trigger {...merged} ref={ref} />
}

function MenuTriggerPart(props: MenuTrigger.Props & React.RefAttributes<HTMLElement>) {
  const root = React.useContext(MenuInstanceContext)
  const menubar = useMenubarContext(true)
  // The popup hands the arrow keys it does not use to the composite its trigger sits in.
  const relay = useCompositeRootContext(true)?.relayKeyboardEvent
  if (!root && !props.handle) {
    throw new Error(
      'Base UI: <Menu.Trigger> must be either used within a <Menu.Root> component or provided with a handle.',
    )
  }
  const own = relay ? { ...props, keyboardEventRelay: relay } : props
  return menubar ? <MenubarTrigger {...own} /> : <menuParts.Trigger {...own} />
}

/**
 * A button that opens the menu.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export const MenuTrigger = MenuTriggerPart as unknown as MenuTrigger

export interface MenuTrigger {
  <Payload>(
    componentProps: MenuTriggerProps<Payload> & React.RefAttributes<HTMLElement>,
  ): React.JSX.Element
}

export interface MenuTriggerProps<Payload = unknown>
  extends NativeButtonProps, BaseUIComponentProps<'button', MenuTriggerState> {
  children?: React.ReactNode
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * A handle to associate the trigger with a menu.
   */
  handle?: MenuHandle<Payload> | undefined
  /**
   * A payload to pass to the menu when it is opened.
   */
  payload?: Payload | undefined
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
   */
  openOnHover?: boolean | undefined
}

export interface MenuTriggerState {
  /**
   * Whether the menu is currently open and was opened by this trigger.
   */
  open: boolean
  /**
   * Whether the trigger is disabled.
   */
  disabled: boolean
}

export namespace MenuTrigger {
  export type Props<Payload = unknown> = MenuTriggerProps<Payload>
  export type State = MenuTriggerState
}
