import { REASONS } from '@hamur/ui-core'
import type { AdaptiveOriginMiddleware } from './adaptiveOriginConstants'
import { updateInlineRectCoords } from './inlineRect'
import type { InlineRectCoords } from './inlineRect'
import {
  createInitialPopupStoreState,
  createPopupStoreContext,
  getHoverPopupInstantType,
  popupStoreSelectors,
} from './store'
import type { PopupStoreContext, PopupStoreState } from './store'
import type { RefLike } from './types'

/** How long to wait before the preview card opens, in milliseconds. */
export const PREVIEW_CARD_OPEN_DELAY = 600
/** How long to wait before the preview card closes, in milliseconds. */
export const PREVIEW_CARD_CLOSE_DELAY = 300

export type PreviewCardState<Payload> = PopupStoreState<Payload> & {
  instantType: 'dismiss' | 'focus' | undefined
  adaptiveOrigin: AdaptiveOriginMiddleware | undefined
  closeDelay: number
}

export type PreviewCardContext<ChangeEventDetails> = PopupStoreContext<ChangeEventDetails> & {
  inlineRectCoordsRef: RefLike<InlineRectCoords | undefined>
}

export const previewCardStoreSelectors = {
  ...popupStoreSelectors,
  instantType: (state: PreviewCardState<unknown>) => state.instantType,
  adaptiveOrigin: (state: PreviewCardState<unknown>): AdaptiveOriginMiddleware | undefined =>
    state.adaptiveOrigin,
  closeDelay: (state: PreviewCardState<unknown>) => state.closeDelay,
}

export function createInitialPreviewCardState<Payload>(
  initialState: Partial<PreviewCardState<Payload>> | undefined,
  defaultPopupId?: string | undefined,
): PreviewCardState<Payload> {
  return {
    ...createInitialPopupStoreState<Payload>(defaultPopupId),
    instantType: undefined,
    adaptiveOrigin: undefined,
    closeDelay: PREVIEW_CARD_CLOSE_DELAY,
    ...initialState,
  }
}

export function createInitialPreviewCardContext<
  ChangeEventDetails,
>(): PreviewCardContext<ChangeEventDetails> {
  return {
    ...createPopupStoreContext(),
    inlineRectCoordsRef: { current: undefined },
  } as PreviewCardContext<ChangeEventDetails>
}

/**
 * The store's own extra state of an open change. Captures the hovered inline-rect coordinates so
 * the card anchors to the exact point on the link that was hovered.
 */
export function preparePreviewCardOpenChange(
  context: Pick<PreviewCardContext<unknown>, 'inlineRectCoordsRef'>,
  nextOpen: boolean,
  eventDetails: { reason: string; event: Event; trigger: Element | undefined },
) {
  const { inlineRectCoordsRef } = context
  const event = eventDetails.event

  if (
    nextOpen &&
    eventDetails.reason === REASONS.triggerHover &&
    eventDetails.trigger &&
    'clientX' in event &&
    'clientY' in event &&
    inlineRectCoordsRef.current?.element !== eventDetails.trigger
  ) {
    updateInlineRectCoords(
      inlineRectCoordsRef,
      eventDetails.trigger,
      event.clientX as number,
      event.clientY as number,
    )
  }

  return getHoverPopupInstantType(nextOpen, eventDetails.reason)
}

/** The store's own extra state of an unmount. Forgets the captured coordinates. */
export function preparePreviewCardUnmount(
  context: Pick<PreviewCardContext<unknown>, 'inlineRectCoordsRef'>,
) {
  context.inlineRectCoordsRef.current = undefined
  return {}
}
