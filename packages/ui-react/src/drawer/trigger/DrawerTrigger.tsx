'use client'
import type * as React from 'react'
import { drawerPrimitive, drawerTags } from '@hamur/ui-dom/drawer'
import type { DrawerHandle } from '@hamur/ui-dom/drawer'
import { popupParts } from '../../internals/primitive-popup'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/primitive-popup'

const parts = popupParts(drawerPrimitive, drawerTags, 'Drawer')

/**
 * A button that opens the drawer.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Drawer](https://base-ui.com/react/components/drawer)
 */
export const DrawerTrigger = parts.Trigger as unknown as DrawerTrigger

export interface DrawerTrigger {
  <Payload>(
    componentProps: DrawerTriggerProps<Payload> & React.RefAttributes<HTMLElement>,
  ): React.JSX.Element
}

export interface DrawerTriggerProps<Payload = unknown>
  extends NativeButtonProps, BaseUIComponentProps<'button', DrawerTriggerState> {
  /**
   * A handle to associate the trigger with a drawer.
   * Can be created with the Drawer.createHandle() method.
   */
  handle?: DrawerHandle<Payload> | undefined
  /**
   * A payload to pass to the drawer when it is opened.
   */
  payload?: Payload | undefined
  /**
   * ID of the trigger. In addition to being forwarded to the rendered element,
   * it is also used to specify the active trigger for drawers in controlled mode (with the Drawer.Root `triggerId` prop).
   */
  id?: string | undefined
}

export interface DrawerTriggerState {
  /**
   * Whether the trigger is currently disabled.
   */
  disabled: boolean
  /**
   * Whether the drawer is currently open and was opened by this trigger.
   */
  open: boolean
}

export namespace DrawerTrigger {
  export type Props<Payload = unknown> = DrawerTriggerProps<Payload>
  export type State = DrawerTriggerState
}
