import { DestroyRef, inject } from '@angular/core'
import { captureOn } from './renderBegin'

const BLOCKED = ['click', 'mousedown', 'pointerdown', 'keydown', 'keyup'] as const
const claimed = new WeakSet<Element>()

/**
 * Upstream passes a consumer's `onClick`, `onMouseDown`, `onPointerDown`, `onKeyDown` and `onKeyUp`
 * through the button's own handlers, which drop them while the button is disabled. A listener the
 * template registered on the host is native and cannot be stood in front of that way, so a capture
 * listener installed first (in the constructor) stops the event on the host while disabled. At
 * the target, capture listeners run before the others, whatever the order they were added in.
 *
 * The default action upstream's handlers take is kept: a disabled click or pointer press is
 * prevented, and a `focusableWhenDisabled` element prevents every key but Tab.
 * The event no longer bubbles to ancestors, as one from a natively disabled button does not either.
 *
 * `passKeys`: for an item of a composite that stays focusable while disabled. Its key events must
 * reach the composite root for roving focus, so they are not stopped (a consumer's native
 * `keydown` listener on the host still runs, where upstream drops the consumer's `onKeyDown`).
 *
 * `passPress`: for an item on which a press starts a gesture of its composite. Its `pointerdown` and
 * `mousedown` must reach the composite root, so they are not stopped, as with `passKeys`.
 *
 * `focusOnPress`: a disabled `pointerdown` is not prevented, so the element still takes focus
 * when pressed (Pagination's controls).
 *
 * `fallback`: the renderer's guard for a pressable part (`injectPart`); it defers to a guard the
 * part installed itself.
 */
export function useDisabledGuard(
  element: HTMLElement,
  isDisabled: () => boolean,
  isFocusableWhenDisabled: () => boolean,
  options: {
    passKeys?: boolean
    passPress?: boolean
    focusOnPress?: boolean
    fallback?: boolean
  } = {},
) {
  if (!options.fallback) {
    claimed.add(element)
  }
  const guard = (event: Event) => {
    if ((options.fallback && claimed.has(element)) || !isDisabled()) {
      return
    }
    if (event.type === 'click' || (event.type === 'pointerdown' && !options.focusOnPress)) {
      event.preventDefault()
    } else if (
      event.type === 'keydown' &&
      isFocusableWhenDisabled() &&
      (event as KeyboardEvent).key !== 'Tab'
    ) {
      event.preventDefault()
    }
    if (options.passKeys && (event.type === 'keydown' || event.type === 'keyup')) {
      return
    }
    if (options.passPress && (event.type === 'pointerdown' || event.type === 'mousedown')) {
      return
    }
    event.stopImmediatePropagation()
  }
  const stops = BLOCKED.map((type) => captureOn(element, type, guard))
  inject(DestroyRef).onDestroy(() => {
    for (const stop of stops) stop()
    if (!options.fallback) claimed.delete(element)
  })
}

/**
 * The guard of a popup's pressable part: its `disabled` input or state. An item, and a part that
 * can stay focusable while disabled, keep their keys, so Escape still reaches the popup.
 */
export function usePopupDisabledGuard(
  element: HTMLElement,
  inputs: { disabled?: () => unknown },
  part: { state(): { disabled?: boolean } | undefined },
  slot: string,
  focusable = false,
) {
  useDisabledGuard(
    element,
    () => Boolean(inputs.disabled?.() || part.state()?.disabled),
    () => false,
    { passKeys: slot === 'item' || focusable },
  )
}
