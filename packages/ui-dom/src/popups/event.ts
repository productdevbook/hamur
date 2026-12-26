import { isComposingKeyEvent, toNativeEvent } from '@hamur/ui-core'
import { getTarget } from '@hamur/ui-utils/shadowDom'
import { platform } from '@hamur/ui-utils/platform'
import type { SyntheticEventLike } from './types'

export function composingKey(event: { key: string }, pending = false) {
  return pending || isComposingKeyEvent(toNativeEvent(event) as KeyboardEvent)
}

export function isNativeInputArrow(event: KeyboardEvent) {
  if (!event.key.startsWith('Arrow')) return false
  const target = getTarget(event) as HTMLInputElement | null
  return target?.tagName === 'INPUT' && (target.type === 'radio' || target.type === 'range')
}

export function stopEvent(event: Event | SyntheticEventLike) {
  event.preventDefault()
  event.stopPropagation()
}

export function isReactEvent(event: any): event is SyntheticEventLike {
  return 'nativeEvent' in event
}

// License: https://github.com/adobe/react-spectrum/blob/main/packages/@react-aria/utils/src/isVirtualEvent.ts
export function isVirtualClick(event: MouseEvent | PointerEvent): boolean {
  if ((event as PointerEvent).pointerType === '' && event.isTrusted) {
    return true
  }

  if (platform.os.android && (event as PointerEvent).pointerType) {
    return event.type === 'click' && event.buttons === 1
  }

  return event.detail === 0 && !(event as PointerEvent).pointerType
}

export function isVirtualPointerEvent(event: PointerEvent) {
  if (platform.env.jsdom) {
    return false
  }
  return (
    (!platform.os.android && event.width === 0 && event.height === 0) ||
    // Chrome synthesizes a screen reader press (TalkBack, VoiceOver, NVDA) as a 1x1 mouse
    // `pointerdown` with no pressure. TalkBack can report a pressed button, while desktop
    // mouse presses can report no pressure, so only require no pressed button off Android.
    (event.type === 'pointerdown' &&
      event.width === 1 &&
      event.height === 1 &&
      event.pressure === 0 &&
      event.detail === 0 &&
      event.pointerType === 'mouse' &&
      (platform.os.android || event.buttons === 0)) ||
    // iOS VoiceOver returns 0.333• for width/height.
    (event.width < 1 &&
      event.height < 1 &&
      event.pressure === 0 &&
      event.detail === 0 &&
      event.pointerType === 'touch')
  )
}

export function isMouseLikePointerType(pointerType: string | undefined, strict?: boolean) {
  // On some Linux machines with Chromium, mouse inputs return a `pointerType`
  // of "pen": https://github.com/floating-ui/floating-ui/issues/2015
  const values: Array<string | undefined> = ['mouse', 'pen']
  if (!strict) {
    values.push('', undefined)
  }
  return values.includes(pointerType)
}

export function isClickLikeEvent(event: Event | SyntheticEventLike) {
  const type = event.type
  return type === 'click' || type === 'mousedown' || type === 'keydown' || type === 'keyup'
}

const stops = new WeakMap<Event, EventTarget | null>()
const tracked = new WeakMap<Node, Set<string>>()

/**
 * Whether the event was stopped below `root`. A stop by a listener on `root` itself (Escape's dismissal
 * at the document) does not count: a React tree's handlers run below the root and still hear the event. The capture listener
 * that watches the stops is added once per root and type.
 */
export function trackStops(root: Node, type: string): (event: Event) => boolean {
  const types = tracked.get(root) ?? new Set<string>()
  tracked.set(root, types)
  if (!types.has(type)) {
    types.add(type)
    root.addEventListener(
      type,
      (event) => {
        const stop = event.stopPropagation
        event.stopPropagation = function (this: Event) {
          if (!stops.has(this)) stops.set(this, this.currentTarget)
          return stop.call(this)
        }
      },
      true,
    )
  }
  return (event) => event.cancelBubble && stops.get(event) !== root
}

/** The popup whose own delegated handler stopped an event: its later handlers still hear it. */
export const stoppedAt = new WeakMap<Event, Element>()

/**
 * Listens for `type` on the root of `element` to hear it after the element's delegated handlers (a
 * framework that delegates runs them at the root), unless one stopped it: an Escape that a nested
 * dialog closed. `up` hears a stop by a handler below, as a group's keys do, but not an ancestor popup's.
 */
export function listenAfterDelegated(
  element: Element,
  type: string,
  listener: EventListener,
  up?: boolean,
): () => void {
  if (type === 'scroll') return listenDeferred(element, type, () => false, listener)
  const root = element.getRootNode()
  const stoppedBelow = trackStops(root, type)
  const run = (event: Event) => {
    const stopped = stoppedAt.get(event)
    if (
      (!(up ? event.cancelBubble : stoppedBelow(event)) ||
        stopped === element ||
        (up && stopped?.contains(element))) &&
      event.composedPath().includes(element)
    ) {
      listener(event)
    }
  }
  root.addEventListener(type, run)
  return () => root.removeEventListener(type, run)
}

/**
 * Listens on `element`. A focused element's removal fires `blur` and `focusout` inside the block that
 * tears it down, where a state write throws: while `busy()` is true, those two are handled in a microtask.
 */
export function listenDeferred(
  element: Element,
  type: string,
  busy: () => boolean,
  listener: (event: Event) => void,
): () => void {
  const deferred = type === 'blur' || type === 'focusout'
  const run = (event: Event) =>
    deferred && busy() ? queueMicrotask(() => listener(event)) : listener(event)
  element.addEventListener(type, run)
  return () => element.removeEventListener(type, run)
}
