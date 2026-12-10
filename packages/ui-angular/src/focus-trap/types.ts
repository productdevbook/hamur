import type {
  FocusTrapChangeEventDetails,
  FocusTrapChangeReason,
  FocusTrapInteractionType,
} from '@hamur/ui-core'

export type { FocusTrapChangeEventDetails, FocusTrapChangeReason, FocusTrapInteractionType }

export type FocusTrapInsideItem = Element | { current: Element | null } | null | undefined

export type FocusTrapInside = FocusTrapInsideItem[] | (() => FocusTrapInsideItem[])

export type FocusTrapFocusOption =
  | boolean
  | { current: HTMLElement | null }
  | ((interactionType: FocusTrapInteractionType) => boolean | HTMLElement | null | void)

/** `activeChange`: on Escape, with reason `escape-key`. */
export interface FocusTrapActiveChangeEvent {
  active: boolean
  details: FocusTrapChangeEventDetails
}
