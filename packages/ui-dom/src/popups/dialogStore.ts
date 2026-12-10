import { createInitialPopupStoreState, createPopupStoreContext, popupStoreSelectors } from './store'
import type { PopupStoreContext, PopupStoreState } from './store'
import type { RefLike } from './types'

type InteractionType = 'mouse' | 'touch' | 'pen' | 'keyboard' | ''

export type DialogState<Payload> = PopupStoreState<Payload> & {
  modal: boolean | 'trap-focus'
  disablePointerDismissal: boolean
  openMethod: InteractionType | null
  nested: boolean
  nestedOpenDialogCount: number
  nestedOpenDrawerCount: number
  titleElementId: string | undefined
  descriptionElementId: string | undefined
  viewportElement: HTMLElement | null
  role: 'dialog' | 'alertdialog'
}

export type DialogContext<ChangeEventDetails> = PopupStoreContext<ChangeEventDetails> & {
  readonly popupRef: RefLike<HTMLElement | null>
  readonly backdropRef: RefLike<HTMLDivElement | null>
  readonly internalBackdropRef: RefLike<HTMLDivElement | null>
  readonly outsidePressEnabledRef: RefLike<boolean>
  readonly onNestedDialogOpen?: ((dialogCount: number, drawerCount: number) => void) | undefined
}

export const dialogStoreSelectors = {
  ...popupStoreSelectors,
  modal: (state: DialogState<unknown>) => state.modal,
  nested: (state: DialogState<unknown>) => state.nested,
  nestedOpenDialogCount: (state: DialogState<unknown>) => state.nestedOpenDialogCount,
  nestedOpenDrawerCount: (state: DialogState<unknown>) => state.nestedOpenDrawerCount,
  disablePointerDismissal: (state: DialogState<unknown>) => state.disablePointerDismissal,
  openMethod: (state: DialogState<unknown>) => state.openMethod,
  descriptionElementId: (state: DialogState<unknown>) => state.descriptionElementId,
  titleElementId: (state: DialogState<unknown>) => state.titleElementId,
  viewportElement: (state: DialogState<unknown>) => state.viewportElement,
  role: (state: DialogState<unknown>) => state.role,
  // Dialogs aren't anchored, so their popup acts as their positioner.
  positionerElement: (state: DialogState<unknown>) => state.popupElement,
}

export function createInitialDialogState<Payload>(
  initialState: Partial<DialogState<Payload>> | undefined,
  defaultPopupId?: string | undefined,
): DialogState<Payload> {
  const state: DialogState<Payload> = {
    ...createInitialPopupStoreState<Payload>(defaultPopupId),
    modal: true,
    disablePointerDismissal: false,
    viewportElement: null,
    descriptionElementId: undefined,
    titleElementId: undefined,
    openMethod: null,
    nested: false,
    nestedOpenDialogCount: 0,
    nestedOpenDrawerCount: 0,
    role: 'dialog',
    ...initialState,
  }

  return state
}

export function createInitialDialogContext<
  ChangeEventDetails,
>(): DialogContext<ChangeEventDetails> {
  return {
    ...createPopupStoreContext(),
    backdropRef: { current: null },
    internalBackdropRef: { current: null },
    outsidePressEnabledRef: { current: true },
  }
}
