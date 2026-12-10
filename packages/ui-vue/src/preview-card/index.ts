import {
  createPreviewCardHandle,
  PreviewCardHandle,
  previewCardPrimitive,
  previewCardTags,
} from '@hamur/ui-dom/preview-card'
import { popupPositionerContext, popupRootContext } from '../primitive-popup'
import { anchoredPopupParts } from '../primitive-popup-anchored'
import type { PopupRootStore } from '../primitive-popup'
import type { Without } from '../primitive'
import type { VNode } from 'vue'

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

type PreviewCardRootProps<Payload> = Without<
  InstanceType<typeof parts.Root>['$props'],
  'handle'
> & { handle?: PreviewCardHandle<Payload> | undefined }

/** Generic in the payload of its `handle`, which its default slot is given. */
export const PreviewCardRoot = parts.Root as unknown as new <Payload = unknown>(
  props: PreviewCardRootProps<Payload>,
) => {
  $props: PreviewCardRootProps<Payload>
  $slots: { default?: (slot: { payload: Payload | undefined }) => VNode[] }
}
export const PreviewCardTrigger = parts.Trigger
export const PreviewCardPortal = parts.Portal
export const PreviewCardPositioner = parts.Positioner
export const PreviewCardPopup = parts.Popup
export const PreviewCardArrow = parts.Arrow
export const PreviewCardBackdrop = parts.Backdrop
export const PreviewCardViewport = parts.Viewport

export { PreviewCardHandle, createPreviewCardHandle }

export const PreviewCard = {
  Root: PreviewCardRoot,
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
