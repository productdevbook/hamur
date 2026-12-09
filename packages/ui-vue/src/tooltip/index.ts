import {
  createTooltipHandle,
  TooltipHandle,
  tooltipPrimitive,
  tooltipProviderPrimitive,
  tooltipProviderTags,
  tooltipTags,
} from '@hamur/ui-dom/tooltip'
import { cancelTooltipPendingOpen, closeTooltipForSibling } from '@hamur/ui-dom/popups/tooltipStore'
import { createParts } from '../primitive'
import { popupPositionerContext, popupRootContext } from '../primitive-popup'
import { anchoredPopupParts } from '../primitive-popup-anchored'
import type { PopupRootStore } from '../primitive-popup'

const parts = anchoredPopupParts(tooltipPrimitive, tooltipTags, 'Tooltip', {
  provider: tooltipProviderPrimitive,
})
const provider = createParts(tooltipProviderPrimitive, tooltipProviderTags)

export interface TooltipChangeEventDetails {
  reason: string
  event: Event
  trigger: Element | undefined
  cancel(): void
  allowPropagation(): void
  preventUnmountOnClose(): void
  readonly isCanceled: boolean
  readonly isPropagationAllowed: boolean
}

/** The root as the components composing Tooltip's parts keep it. */
export type TooltipStore<Payload = unknown> = PopupRootStore<Payload> & {
  /** Closes the tooltip because another tooltip in its delay group opened. */
  closeForSibling(): void
  /** Clears a delayed hover open (a trigger click) without reporting an open-state change. */
  cancelPendingOpen(event: MouseEvent | PointerEvent): void
}

export const useTooltipRootContext = popupRootContext(tooltipPrimitive, 'Tooltip', (store) => ({
  closeForSibling: () => closeTooltipForSibling(store as never),
  cancelPendingOpen: (event: MouseEvent | PointerEvent) =>
    cancelTooltipPendingOpen(store as never, event),
}))
export const useTooltipPositionerContext = popupPositionerContext(tooltipPrimitive, 'Tooltip')

export const TooltipProvider = provider.Root
export const TooltipRoot = parts.Root
export const TooltipTrigger = parts.Trigger
export const TooltipPortal = parts.Portal
export const TooltipPositioner = parts.Positioner
export const TooltipPopup = parts.Popup
export const TooltipArrow = parts.Arrow
export const TooltipViewport = parts.Viewport

export { TooltipHandle, createTooltipHandle }

export const Tooltip = {
  Provider: provider.Root,
  Root: parts.Root,
  Trigger: parts.Trigger,
  Portal: parts.Portal,
  Positioner: parts.Positioner,
  Popup: parts.Popup,
  Arrow: parts.Arrow,
  Viewport: parts.Viewport,
  Handle: TooltipHandle,
  createHandle: createTooltipHandle,
}
