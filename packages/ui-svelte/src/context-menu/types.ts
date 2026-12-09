import type { PartProps } from '../internals/primitive.svelte'
import type { MenuRootProps } from '../menu/types'

export interface ContextMenuRootProps<Payload = unknown> extends Omit<
  MenuRootProps<Payload>,
  | 'handle'
  | 'triggerId'
  | 'defaultTriggerId'
  | 'modal'
  | 'openOnHover'
  | 'delay'
  | 'closeDelay'
  | 'closeParentOnEsc'
> {}

export interface ContextMenuTriggerState {
  /** Whether the context menu is currently open. */
  open: boolean
}

export interface ContextMenuTriggerProps extends PartProps<ContextMenuTriggerState> {
  ref?: HTMLDivElement | null | undefined
}
