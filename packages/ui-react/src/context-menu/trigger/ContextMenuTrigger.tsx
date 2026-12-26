'use client'
import * as React from 'react'
import { contextMenuPrimitive } from '@hamur/ui-dom/menu-base'
import { usePart } from '../../internals/primitive'
import { MenuInstanceContext } from '../../menu/root/MenuRoot'
import type { BaseUIComponentProps } from '../../internals/types'

function ContextMenuTriggerPart(props: ContextMenuTrigger.Props) {
  const instance = React.useContext(MenuInstanceContext)
  if (instance?.primitive !== contextMenuPrimitive) {
    throw new Error(
      'Base UI: ContextMenuRootContext is missing. ContextMenu parts must be placed within <ContextMenu.Root>.',
    )
  }
  return usePart(instance, 'trigger', props, 'div')
}

/**
 * An area that opens the menu on right click or long press.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Context Menu](https://base-ui.com/react/components/context-menu)
 */
export const ContextMenuTrigger =
  ContextMenuTriggerPart as unknown as React.ForwardRefExoticComponent<
    Omit<ContextMenuTrigger.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
  >

export interface ContextMenuTriggerState {
  /**
   * Whether the context menu is currently open.
   */
  open: boolean
}

export interface ContextMenuTriggerProps extends BaseUIComponentProps<
  'div',
  ContextMenuTriggerState
> {}

export namespace ContextMenuTrigger {
  export type State = ContextMenuTriggerState
  export type Props = ContextMenuTriggerProps
}
