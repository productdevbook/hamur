import { isComposingKeyEvent } from './hotkeys'
import { createChangeEventDetails, REASONS } from './events'
import type { ChangeEventDetails } from './events'
import type { StateAttributesMapping } from './props'

/**
 * Focus Trap, a component upstream does not have (`docs/design/log/focus-trap.md`, decision 54):
 * the state, its attributes, the change details and the Escape test. The trap's focus logic is
 * dom's `FocusTrapController` on the shared `popups/focusScope.ts`.
 */

export type FocusTrapChangeReason = typeof REASONS.escapeKey

export type FocusTrapInteractionType = 'mouse' | 'touch' | 'pen' | 'keyboard' | ''

export type FocusTrapChangeEventDetails = ChangeEventDetails<FocusTrapChangeReason>

export interface FocusTrapState {
  active: boolean
  modal: boolean
}

export function getFocusTrapState(options: { active: boolean; modal: boolean }): FocusTrapState {
  return { active: options.active, modal: options.modal }
}

/** `data-active` while active; `modal` is the app's own value and writes nothing. */
export const focusTrapStateAttributes: StateAttributesMapping<FocusTrapState> = {
  active: (value) => (value ? { 'data-active': '' } : null),
  modal: () => null,
}

export function createFocusTrapChangeDetails(event: Event): FocusTrapChangeEventDetails {
  return createChangeEventDetails(REASONS.escapeKey, event)
}

/**
 * Whether a `keydown` is an Escape the trap acts on: not already default-prevented and not part of
 * a composition (`isComposing`, key code 229, or right after `compositionend`, Safari's order).
 */
export function isFocusTrapEscapeKey(
  event: { key: string; defaultPrevented: boolean; isComposing?: boolean; keyCode?: number },
  composing: boolean,
) {
  return (
    event.key === 'Escape' &&
    !event.defaultPrevented &&
    !composing &&
    !isComposingKeyEvent(event as KeyboardEvent)
  )
}
