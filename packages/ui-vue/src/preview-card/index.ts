import {
  createPreviewCardHandle,
  PreviewCardHandle,
  previewCardPrimitive,
  previewCardTags,
} from '@hamur/ui-dom/preview-card'
import { popupPositionerContext, popupRootContext } from '../primitive-popup'
import { anchoredPopupParts } from '../primitive-popup-anchored'
import type { PopupRootStore } from '../primitive-popup'

const parts = anchoredPopupParts(previewCardPrimitive, previewCardTags, 'PreviewCard')

export interface PreviewCardChangeEventDetails {
  reason: string
  event: Event
  trigger: Element | undefined
  cancel(): void
  allowPropagation(): void
  preventUnmountOnClose(): void
  readonly isCanceled: boolean
  readonly isPropagationAllowed: boolean
}

/** The root as the components composing PreviewCard's parts keep it. */
export type PreviewCardStore<Payload = unknown> = PopupRootStore<Payload>

export const usePreviewCardRootContext = popupRootContext(previewCardPrimitive, 'PreviewCard')
export const usePreviewCardPositionerContext = popupPositionerContext(
  previewCardPrimitive,
  'PreviewCard',
)

export const PreviewCardRoot = parts.Root
export const PreviewCardTrigger = parts.Trigger
export const PreviewCardPortal = parts.Portal
export const PreviewCardPositioner = parts.Positioner
export const PreviewCardPopup = parts.Popup
export const PreviewCardArrow = parts.Arrow
export const PreviewCardBackdrop = parts.Backdrop
export const PreviewCardViewport = parts.Viewport

export { PreviewCardHandle, createPreviewCardHandle }

export const PreviewCard = {
  Root: parts.Root,
  Trigger: parts.Trigger,
  Portal: parts.Portal,
  Positioner: parts.Positioner,
  Popup: parts.Popup,
  Arrow: parts.Arrow,
  Backdrop: parts.Backdrop,
  Viewport: parts.Viewport,
  Handle: PreviewCardHandle,
  createHandle: createPreviewCardHandle,
}
