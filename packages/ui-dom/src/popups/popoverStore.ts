import { REASONS } from '@hamur/ui-core'
import type { AdaptiveOriginMiddleware } from './adaptiveOriginConstants'
import { PATIENT_CLICK_THRESHOLD } from './constants'
import { createInitialPopupStoreState, createPopupStoreContext, popupStoreSelectors } from './store'
import type { PopupStoreContext, PopupStoreState } from './store'
import { Timeout } from './timeout'
import type { RefLike } from './types'

type InteractionType = 'mouse' | 'touch' | 'pen' | 'keyboard' | ''

export interface PopoverChangeEventDetails {
  reason: string
  event?: Event | undefined
  trigger?: Element | undefined
}

export type PopoverState<Payload> = PopupStoreState<Payload> & {
  disabled: boolean
  instantType: 'dismiss' | 'click' | 'focus' | 'trigger-change' | undefined
  modal: boolean | 'trap-focus'
  /** Focus stays on the trigger and the popup's text is spoken. */
  announce: boolean
  focusManagerModal: boolean
  openMethod: InteractionType | null
  openChangeReason: string | null
  titleElementId: string | undefined
  descriptionElementId: string | undefined
  openOnHover: boolean
  closeDelay: number
  adaptiveOrigin: AdaptiveOriginMiddleware | undefined
}

export type PopoverContext<ChangeEventDetails> = PopupStoreContext<ChangeEventDetails> & {
  readonly popupRef: RefLike<HTMLElement | null>
  readonly triggerFocusTargetRef: RefLike<HTMLElement | null>
  readonly beforeTriggerFocusGuardRef: RefLike<HTMLElement | null>
  readonly beforeContentFocusGuardRef: RefLike<HTMLElement | null>
  readonly stickIfOpenTimeout: Timeout
  // Only read when a trigger is pressed, so it isn't reactive state.
  stickIfOpen: boolean
}

export const popoverStoreSelectors = {
  ...popupStoreSelectors,
  disabled: (state: PopoverState<unknown>) => state.disabled,
  // `trigger-change` describes a popup moving between triggers, which only has
  // meaning while it is open. Dropping it once closed keeps a late or stale
  // restoration from marking a closing popup instant and skipping its exit
  // transition, including on close paths that never reach `setOpen` — a
  // controlled consumer committing `open={false}` goes straight through the prop.
  instantType: (state: PopoverState<unknown>) =>
    state.instantType === 'trigger-change' && !popupStoreSelectors.open(state)
      ? undefined
      : state.instantType,
  openMethod: (state: PopoverState<unknown>) => state.openMethod,
  openChangeReason: (state: PopoverState<unknown>) => state.openChangeReason,
  isPressOpenedByTrigger: (state: PopoverState<unknown>, triggerId: string | undefined) =>
    state.openChangeReason === REASONS.triggerPress &&
    popupStoreSelectors.isOpenedByTrigger(state, triggerId),
  // The trigger selectors below resolve to a constant for triggers that don't use them, so state
  // changes don't re-render every inactive trigger.
  isTouchPressOpen: (state: PopoverState<unknown>, openOnHover: boolean) =>
    openOnHover && state.openMethod === 'touch' && state.openChangeReason === REASONS.triggerPress,
  // A hover-opened popover disables its focus manager, so there's nothing for the guards to
  // forward focus to; native tab order applies instead.
  hasTriggerFocusGuards: (state: PopoverState<unknown>, triggerId: string | undefined) =>
    popupStoreSelectors.isOpenedByTrigger(state, triggerId) &&
    !state.focusManagerModal &&
    state.openChangeReason !== REASONS.triggerHover,
  modal: (state: PopoverState<unknown>) => state.modal,
  titleElementId: (state: PopoverState<unknown>) => state.titleElementId,
  descriptionElementId: (state: PopoverState<unknown>) => state.descriptionElementId,
  openOnHover: (state: PopoverState<unknown>) => state.openOnHover,
  closeDelay: (state: PopoverState<unknown>) => state.closeDelay,
  adaptiveOrigin: (state: PopoverState<unknown>): AdaptiveOriginMiddleware | undefined =>
    state.adaptiveOrigin,
}

export function createInitialPopoverState<Payload>(
  initialState: Partial<PopoverState<Payload>> | undefined,
  defaultPopupId?: string | undefined,
): PopoverState<Payload> {
  const state: PopoverState<Payload> = {
    ...createInitialPopupStoreState<Payload>(defaultPopupId),
    disabled: false,
    modal: false,
    announce: false,
    focusManagerModal: false,
    instantType: undefined,
    openMethod: null,
    openChangeReason: null,
    titleElementId: undefined,
    descriptionElementId: undefined,
    openOnHover: false,
    closeDelay: 0,
    adaptiveOrigin: undefined,
    ...initialState,
  }

  if (state.open && initialState?.mounted === undefined) {
    state.mounted = true
  }

  return state
}

export function createInitialPopoverContext<
  ChangeEventDetails,
>(): PopoverContext<ChangeEventDetails> {
  return {
    ...createPopupStoreContext(),
    triggerFocusTargetRef: { current: null },
    beforeTriggerFocusGuardRef: { current: null },
    beforeContentFocusGuardRef: { current: null },
    stickIfOpenTimeout: new Timeout(),
    stickIfOpen: true,
  } as PopoverContext<ChangeEventDetails>
}

/** The store's own side effects of an open change and the extra state it returns. */
export function preparePopoverOpenChange(
  store: { context: PopoverContext<any> },
  nextOpen: boolean,
  eventDetails: { reason: string; event?: Event | undefined },
): { instantType: PopoverState<unknown>['instantType'] } {
  const reason = eventDetails.reason

  if (reason === REASONS.triggerHover) {
    // Only allow "patient" clicks to close the popover if it's open.
    // If they clicked within 500ms of the popover opening, keep it open.
    store.context.stickIfOpen = true
    store.context.stickIfOpenTimeout.start(PATIENT_CLICK_THRESHOLD, () => {
      store.context.stickIfOpen = false
    })
  }

  let instantType: PopoverState<unknown>['instantType']
  if (reason === REASONS.triggerPress && (eventDetails.event as MouseEvent).detail === 0) {
    instantType = 'click'
  } else if (!nextOpen && (reason === REASONS.escapeKey || reason == null)) {
    instantType = 'dismiss'
  } else if (reason === REASONS.focusOut) {
    instantType = 'focus'
  }

  return { instantType }
}

export function preparePopoverUnmount(store: { context: PopoverContext<any> }) {
  store.context.stickIfOpen = true
  return { openChangeReason: null }
}
