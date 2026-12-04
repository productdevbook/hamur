import { armTrigger } from "./arm.ts"

const DEFAULT_EVENTS = ["pointerenter", "focusin", "click"]
// Chromium does not deliver enter and leave events to a window capture listener, so these listen on the wrapper.
const BOUNDARY_EVENTS: ReadonlySet<string> = new Set(["pointerenter", "pointerleave", "mouseenter", "mouseleave"])

interface Recording {
  stop: () => void
  click?: { event: Event; target: EventTarget }
}

const recordings = new WeakMap<Element, Recording>()

/**
 * `"interaction"`: the first of `events` inside `el`. The listeners run in the window's capture phase and hold every click
 * inside `el`, keeping the first, until `replayInteraction` or `signal`'s abort.
 */
export function whenInteraction(
  el: Element,
  { events = DEFAULT_EVENTS, signal }: { events?: string[]; signal?: AbortSignal } = {},
): Promise<void> {
  return armTrigger((fire) => {
    // Window capture runs before a library's root listener, which may stop events inside a part it has not hydrated.
    const view: EventTarget = el.ownerDocument?.defaultView ?? el
    const targetOf = (type: string): EventTarget => (BOUNDARY_EVENTS.has(type) ? el : view)
    const recording: Recording = { stop: () => {} }
    const listener = (event: Event) => {
      if (!event.target || !el.contains(event.target as Node)) return
      if (event.type === "click") {
        event.preventDefault()
        event.stopPropagation()
        recording.click ??= { event, target: event.target }
      }
      fire()
    }
    recording.stop = () => {
      for (const type of events) targetOf(type).removeEventListener(type, listener, { capture: true })
      signal?.removeEventListener("abort", recording.stop)
      if (recordings.get(el) === recording) recordings.delete(el)
    }
    recordings.get(el)?.stop()
    recordings.set(el, recording)
    signal?.addEventListener("abort", recording.stop, { once: true })
    for (const type of events) targetOf(type).addEventListener(type, listener, { capture: true })
    return () => {}
  }, signal)
}

/**
 * Ends the recording `el`'s `"interaction"` trigger started when it was armed, and dispatches once, on its own target, the
 * first click it held; call it after the subtree hydrated.
 */
export function replayInteraction(el: Element): void {
  const recording = recordings.get(el)
  if (!recording) return
  recording.stop()
  if (!recording.click) return
  const { event, target } = recording.click
  if ((target as { isConnected?: boolean }).isConnected === false) return
  target.dispatchEvent(new (event.constructor as typeof Event)(event.type, event))
}
