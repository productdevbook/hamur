import { holdsTap, releaseTaps } from "../early-taps.ts"
import { armTrigger } from "./arm.ts"

const DEFAULT_EVENTS = ["pointerenter", "focusin", "click"]
// Chromium does not deliver enter and leave events to a window capture listener, so these listen on the wrapper.
const BOUNDARY_EVENTS: ReadonlySet<string> = new Set(["pointerenter", "pointerleave", "mouseenter", "mouseleave"])

/**
 * `"interaction"`: the first of `events` inside `el`, or at once when the page already holds a tap for it (`earlyTaps`). The
 * listeners run in the window's capture phase and stop nothing: the page's script holds what only the hydrated part can answer.
 */
export function whenInteraction(
  el: Element,
  { events = DEFAULT_EVENTS, signal }: { events?: string[]; signal?: AbortSignal } = {},
): Promise<void> {
  return armTrigger((fire) => {
    if (holdsTap(el)) fire()
    // Window capture runs before a library's root listener, which may stop events inside a part it has not hydrated.
    const view: EventTarget = el.ownerDocument?.defaultView ?? el
    const targetOf = (type: string): EventTarget => (BOUNDARY_EVENTS.has(type) ? el : view)
    const listener = (event: Event) => {
      if (event.target && el.contains(event.target as Node)) fire()
    }
    for (const type of events) targetOf(type).addEventListener(type, listener, { capture: true })
    return () => {
      for (const type of events) targetOf(type).removeEventListener(type, listener, { capture: true })
    }
  }, signal)
}

/** Dispatches once, in order, what the page held for `el`, and holds nothing more for it; call it after the subtree hydrated. */
export function replayInteraction(el: Element): void {
  void releaseTaps(el)
}
