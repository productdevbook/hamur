import { dispatchClickWithModifiers, toNativeEvent } from './events'
import { visuallyHiddenStyle } from './visually-hidden'

/**
 * Pieces shared by the controls that render a styled element beside a hidden native input
 * (Switch, Checkbox, Radio): the visually hidden input styles, the click the root forwards to the
 * input and the native event behind the input's `change`.
 */

export const visuallyHiddenInput = visuallyHiddenStyle

/** Zero size for unnamed inputs; they grow to 1px on `invalid`. */
export const visuallyHiddenInputPinned = {
  ...visuallyHiddenStyle,
  position: 'fixed',
  margin: 0,
  top: 0,
  left: 0,
  width: 0,
  height: 0,
} as const

/** The hidden input's style: pinned to zero size unless the control submits a name. */
export function getHiddenInputStyle(name: string | undefined) {
  return name ? visuallyHiddenInput : visuallyHiddenInputPinned
}

// The `change` that a click produces has no modifier keys, unlike React's synthetic one.
const lastClicks = new WeakMap<EventTarget, Event>()

/**
 * The native event behind a hidden input's `change`. React hands over the synthetic event's
 * `nativeEvent`; other frameworks pass the `change` itself, whose preceding click was recorded by
 * `handleHiddenInputClick`.
 */
export function getHiddenInputChangeEvent(event: any): Event {
  return event.nativeEvent ?? lastClicks.get(event.currentTarget) ?? event
}

/**
 * Chrome doesn't show the native validation message for a zero-size input, which a hidden input
 * without a `name` is. The browser fires `invalid` right before it shows the message, so grow the
 * input to 1px there.
 */
export function handleHiddenInputInvalid(event: any) {
  const { style } = event.currentTarget
  style.width = '1px'
  style.height = '1px'
}

/**
 * The input's `click` handler. The click the root dispatches must not reach ancestors a second
 * time; they already received the original one.
 */
export function handleHiddenInputClick(event: any) {
  lastClicks.set(event.currentTarget, toNativeEvent(event))
  event.stopPropagation()
}

/**
 * The root's `click` handler: it cancels the click and forwards it to the hidden input, which
 * then dispatches `change`. Read-only and disabled controls ignore the click.
 */
export function forwardClickToInput(
  options: { readOnly: boolean; disabled: boolean; getInput(): HTMLInputElement | null },
  event: any,
) {
  if (options.readOnly || options.disabled) {
    return
  }
  event.preventDefault()
  const input = options.getInput()
  if (input) {
    dispatchClickWithModifiers(input, event)
  }
}
