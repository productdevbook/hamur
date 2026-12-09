import { createChangeEventDetails, REASONS } from '@hamur/ui-core'
import type { AdaptiveOriginMiddleware } from './adaptiveOriginConstants'
import { dispatchOpenChange } from './dispatchOpenChange'
import {
  createInitialPopupStoreState,
  createPopupStoreContext,
  getHoverPopupInstantType,
  popupStoreSelectors,
} from './store'
import type { PopupStoreContext, PopupStoreState } from './store'
import type { PopupInteractionContext, RefLike } from './types'

export type TooltipState<Payload> = PopupStoreState<Payload> & {
  disabled: boolean
  instantType: 'delay' | 'dismiss' | 'focus' | undefined
  isInstantPhase: boolean
  trackCursorAxis: 'none' | 'x' | 'y' | 'both'
  disableHoverablePopup: boolean
  openChangeReason: string | null
  closeOnClick: boolean
  closeDelay: number
  adaptiveOrigin: AdaptiveOriginMiddleware | undefined
}

export type TooltipContext<ChangeEventDetails> = PopupStoreContext<ChangeEventDetails> & {
  readonly popupRef: RefLike<HTMLElement | null>
}

export const tooltipStoreSelectors = {
  ...popupStoreSelectors,
  disabled: (state: TooltipState<unknown>) => state.disabled,
  instantType: (state: TooltipState<unknown>) => state.instantType,
  isInstantPhase: (state: TooltipState<unknown>) => state.isInstantPhase,
  trackCursorAxis: (state: TooltipState<unknown>) => state.trackCursorAxis,
  disableHoverablePopup: (state: TooltipState<unknown>) => state.disableHoverablePopup,
  lastOpenChangeReason: (state: TooltipState<unknown>) => state.openChangeReason,
  closeOnClick: (state: TooltipState<unknown>) => state.closeOnClick,
  // Active and inactive trigger props are the same object, so a constant for triggers that discard
  // them keeps those triggers from re-rendering when the props change.
  appliedTriggerProps: (state: TooltipState<unknown>, apply: boolean) =>
    apply ? state.activeTriggerProps : undefined,
  closeDelay: (state: TooltipState<unknown>) => state.closeDelay,
  adaptiveOrigin: (state: TooltipState<unknown>): AdaptiveOriginMiddleware | undefined =>
    state.adaptiveOrigin,
}

export function createInitialTooltipState<Payload>(
  initialState: Partial<TooltipState<Payload>> | undefined,
  defaultPopupId?: string | undefined,
): TooltipState<Payload> {
  return {
    ...createInitialPopupStoreState<Payload>(defaultPopupId),
    disabled: false,
    instantType: undefined,
    isInstantPhase: false,
    trackCursorAxis: 'none',
    disableHoverablePopup: false,
    openChangeReason: null,
    closeOnClick: true,
    closeDelay: 0,
    adaptiveOrigin: undefined,
    ...initialState,
  }
}

export function createInitialTooltipContext<
  ChangeEventDetails,
>(): TooltipContext<ChangeEventDetails> {
  return {
    ...createPopupStoreContext(),
  } as TooltipContext<ChangeEventDetails>
}

/** The store's own extra state of an open change. */
export function prepareTooltipOpenChange(nextOpen: boolean, eventDetails: { reason: string }) {
  return getHoverPopupInstantType(nextOpen, eventDetails.reason)
}

interface TooltipStoreLike {
  state: { mounted: boolean }
  context: Pick<PopupInteractionContext, 'openEvent' | 'events' | 'nested'>
  select(key: 'open'): boolean
  set(key: 'openChangeReason', value: string | null): void
  setOpen(open: boolean, eventDetails: any): void
}

/**
 * Closes the tooltip because another tooltip in its delay group opened. A tooltip that is already
 * closing records the reason instead, so `Tooltip.Root` skips the rest of its exit transition.
 */
export function closeTooltipForSibling(store: TooltipStoreLike) {
  if (!store.select('open') && store.state.mounted) {
    store.set('openChangeReason', REASONS.none)
  }
  store.setOpen(false, createChangeEventDetails(REASONS.none))
}

/** Clears a delayed hover open (a trigger click) without reporting a public open-state change. */
export function cancelTooltipPendingOpen(
  store: TooltipStoreLike,
  event: MouseEvent | PointerEvent,
) {
  dispatchOpenChange(
    store.context,
    store.select('open'),
    false,
    createChangeEventDetails(REASONS.triggerPress, event),
  )
}
