import { useContext } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { contextMenuPrimitive } from '@hamur/ui-dom/menu-base'
import type { PartProps } from '../internals/Element'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { MenuInstanceContext } from '../menu/MenuRoot'

export interface ContextMenuTriggerState {
  /** Whether the context menu is currently open. */
  open: boolean
}

export interface ContextMenuTriggerProps extends PartProps<ContextMenuTriggerState> {
  [attribute: string]: any
}

/**
 * An area that opens the menu on right click or long press.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Context Menu](https://base-ui.com/react/components/context-menu)
 */
export function ContextMenuTrigger(props: ContextMenuTriggerProps): JSX.Element {
  const instance = useContext(MenuInstanceContext)
  if (instance?.primitive !== contextMenuPrimitive) {
    throw new Error(
      'Base UI: ContextMenuRootContext is missing. ContextMenu parts must be placed within <ContextMenu.Root>.',
    )
  }
  return usePart(instance, 'trigger', props as UsePartProps, 'div')
}
