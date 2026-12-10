import { getTarget } from '@hamur/ui-utils/shadowDom'
import { createChangeEventDetails, REASONS } from '@hamur/ui-core'
import { isTypeableElement } from './element'
import { isMouseLikePointerType, isReactEvent, isVirtualPointerEvent } from './event'
import { Frame, Timeout } from './timeout'

const native = (event: any) => (isReactEvent(event) ? event.nativeEvent : event)

export interface UseClickProps {
  /**
   * Whether the Hook is enabled, including all internal Effects and event
   * handlers.
   * @default true
   */
  enabled?: boolean | undefined
  /**
   * The type of event to use to determine a “click” with mouse input.
   * Keyboard clicks work as normal.
   * @default 'click'
   */
  event?: 'click' | 'mousedown' | 'mousedown-only' | undefined
  /**
   * Whether to toggle the open state with repeated clicks.
   * @default true
   */
  toggle?: boolean | undefined
  /**
   * Whether to ignore the logic for mouse input (for example, if `useHover()`
   * is also being used).
   * @default false
   */
  ignoreMouse?: boolean | undefined
  /**
   * If already open from another event such as the `useHover()` Hook,
   * determines whether to keep the floating element open when clicking the
   * reference element for the first time. A getter is read when the press is handled.
   * @default true
   */
  stickIfOpen?: boolean | (() => boolean) | undefined
  /**
   * Touch-only delay (ms) before opening. Useful to allow mobile viewport/keyboard to settle.
   * @default 0
   */
  touchOpenDelay?: number | undefined
  /**
   * The reason for the click.
   * @default REASONS.triggerPress
   */
  reason?: string | undefined
}

export interface ClickStore {
  readonly context: { openEvent?: Event | undefined }
  select(key: 'open' | 'anchorElement'): any
  setOpen(open: boolean, eventDetails: any): void
}

export interface ClickProps {
  onPointerDown(event: any): void
  onMouseDown(event: any): void
  onClick(event: any): void
  onKeyDown(): void
  /** Cancels what is pending. */
  dispose(): void
}

/**
 * What a click keeps between presses: the pointer type of the last press and the pending frame and
 * touch delay. An adapter that replaces the click when its params change passes the same state to
 * each, so a press that started before the change still completes.
 */
export interface ClickState {
  pointer: { type: 'mouse' | 'pen' | 'touch' | 'virtual' | undefined }
  frame: Frame
  touchOpenTimeout: Timeout
}

export function createClickState(): ClickState {
  return { pointer: { type: undefined }, frame: new Frame(), touchOpenTimeout: new Timeout() }
}

/**
 * Returns the props that open or close a popup on press of its trigger. They read `getProps()` when
 * a press is handled, and do nothing while `enabled` is `false`; `state` is shared between clicks
 * when given.
 */
export function createClick(
  getProps: () => UseClickProps & { store: ClickStore },
  state: ClickState = createClickState(),
): ClickProps {
  const { pointer, frame, touchOpenTimeout } = state

  const read = () => {
    const {
      event: eventOption = 'click',
      toggle = true,
      ignoreMouse = false,
      stickIfOpen = true,
      touchOpenDelay = 0,
      reason = REASONS.triggerPress,
    } = getProps()
    return { eventOption, toggle, ignoreMouse, stickIfOpen, touchOpenDelay, reason }
  }

  const setOpenWithTouchDelay = (
    nextOpen: boolean,
    nativeEvent: MouseEvent,
    target: HTMLElement,
    pointerType: 'mouse' | 'pen' | 'touch' | 'virtual' | undefined,
  ) => {
    const { reason, touchOpenDelay } = read()
    const details = createChangeEventDetails(reason, nativeEvent, target)

    if (nextOpen && pointerType === 'touch' && touchOpenDelay > 0) {
      touchOpenTimeout.start(touchOpenDelay, () => {
        getProps().store.setOpen(true, details)
      })
    } else {
      getProps().store.setOpen(nextOpen, details)
    }
  }

  const getNextOpen = (
    open: boolean,
    currentTarget: EventTarget | null,
    isClickLikeOpenEvent: (eventType: string | undefined) => boolean,
  ) => {
    const { toggle, stickIfOpen } = read()
    const openEvent = getProps().store.context.openEvent
    const hasClickedOnInactiveTrigger = getProps().store.select('anchorElement') !== currentTarget

    if (open && hasClickedOnInactiveTrigger) {
      // Moving between triggers should always open the newly active one.
      return true
    }

    if (!open) {
      // A closed popup should open on the next press.
      return true
    }

    if (!toggle) {
      // Non-toggle mode never closes on a repeated trigger press.
      return true
    }

    if (openEvent && (typeof stickIfOpen === 'function' ? stickIfOpen() : stickIfOpen)) {
      // Preserve hover/focus-opened popups until the matching click-like event closes them.
      return !isClickLikeOpenEvent(openEvent.type)
    }

    // Otherwise, a repeated click toggles the popup closed.
    return false
  }

  // Upstream's `useClick` returns no props when disabled; here each handler reads `enabled` when
  // it runs, so a click turned off drops its presses without the handlers being replaced.
  const isEnabled = () => getProps().enabled ?? true

  return {
    onPointerDown(event: any) {
      if (!isEnabled()) {
        return
      }

      // Screen reader activations (Android TalkBack, desktop screen readers) report a
      // mouse-like `pointerType`, but `ignoreMouse` must not drop them: hover logic cannot
      // open for a virtual press since there is no real pointer movement to wait for.
      // Virtual `touch` presses (iOS VoiceOver) keep their type so `touchOpenDelay` applies.
      pointer.type =
        isMouseLikePointerType(event.pointerType, true) && isVirtualPointerEvent(native(event))
          ? 'virtual'
          : event.pointerType
    },
    onMouseDown(event: any) {
      if (!isEnabled()) {
        return
      }
      const { eventOption, ignoreMouse } = read()
      const pointerType = pointer.type
      const nativeEvent = native(event)
      const open = getProps().store.select('open')

      // Ignore all buttons except for the "main" button.
      // https://developer.mozilla.org/en-US/docs/Web/API/MouseEvent/button
      if (
        event.button !== 0 ||
        eventOption === 'click' ||
        (isMouseLikePointerType(pointerType, true) && ignoreMouse)
      ) {
        return
      }

      const nextOpen = getNextOpen(
        open,
        event.currentTarget,
        (openEventType) => openEventType === 'click' || openEventType === 'mousedown',
      )

      // Animations sometimes won't run on a typeable element if using a rAF.
      // Focus is always set on these elements. For touch, we may delay opening.
      // A screen reader press opens synchronously, so the popup's focus lands before the reader
      // re-syncs focus to its cursor, which would otherwise read as a stray move.
      const target = getTarget(nativeEvent)
      const isTypeable = isTypeableElement(target)

      if (isTypeable || pointerType === 'virtual') {
        // A virtual press may target a descendant of the trigger; the trigger is what opened.
        const pressedElement = (isTypeable ? target : event.currentTarget) as HTMLElement

        // The reader only moves focus to its cursor after the press, so focus the trigger first.
        // Otherwise the popup records the previously focused element as where focus returns.
        // Like the browser's own mousedown focus, skip it when the default was prevented.
        if (!open && !isTypeable && !event.defaultPrevented) {
          pressedElement.focus({ preventScroll: true })
        }

        setOpenWithTouchDelay(nextOpen, nativeEvent, pressedElement, pointerType)
        return
      }

      // Capture the currentTarget before the rAF.
      // as React sets it to null after the event handler completes.
      const eventCurrentTarget = event.currentTarget as HTMLElement

      // Wait until focus is set on the element. This is an alternative to
      // `event.preventDefault()` to avoid :focus-visible from appearing when using a pointer.
      frame.request(() => {
        setOpenWithTouchDelay(nextOpen, nativeEvent, eventCurrentTarget, pointerType)
      })
    },
    onClick(event: any) {
      if (!isEnabled()) {
        return
      }
      const { eventOption, ignoreMouse } = read()
      if (eventOption === 'mousedown-only') {
        return
      }

      const pointerType = pointer.type

      if (eventOption === 'mousedown' && pointerType) {
        pointer.type = undefined
        return
      }

      if (isMouseLikePointerType(pointerType, true) && ignoreMouse) {
        return
      }

      const open = getProps().store.select('open')
      const nextOpen = getNextOpen(
        open,
        event.currentTarget,
        (openEventType) =>
          openEventType === 'click' ||
          openEventType === 'mousedown' ||
          openEventType === 'keydown' ||
          openEventType === 'keyup',
      )
      setOpenWithTouchDelay(
        nextOpen,
        native(event),
        event.currentTarget as HTMLElement,
        pointerType,
      )
    },
    onKeyDown() {
      if (!isEnabled()) {
        return
      }
      pointer.type = undefined
    },
    dispose() {
      frame.cancel()
      touchOpenTimeout.clear()
    },
  }
}
