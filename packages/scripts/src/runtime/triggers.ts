import { wasClicked } from "./facade.ts"

/** `"visible"`, `"mouseover"` or the names of the events on the element that load the script. */
export type ElementTrigger = "visible" | "mouseover" | string[]

export const DEFAULT_IDLE_TIMEOUT = 3000
export const DEFAULT_INTERACTION_EVENTS = ["scroll", "pointerdown", "keydown"]

/** A trigger a library ties to its lifecycle: `promise` is the `trigger` value, `arm()` starts watching (browser, after mount) and returns what stops it. */
export interface TriggerHandle {
  readonly promise: Promise<void>
  arm(): () => void
}

/** What an html server render records so the browser can rebuild the trigger: its page does not run again there. */
export type TriggerSpec =
  | { kind: "idle"; timeout: number }
  | { kind: "interaction"; events: string[]; target?: string }
  | { kind: "element"; trigger: ElementTrigger; el: string }
  | { kind: "consent"; category?: string }

const noop = () => {}

const specs = new WeakMap<Promise<void>, TriggerSpec>()

export const specOf = (promise: unknown): TriggerSpec | undefined => specs.get(promise as Promise<void>)

export const describeTrigger = (promise: Promise<void>, spec: TriggerSpec): void => {
  specs.set(promise, spec)
}

/** `start` begins watching and returns its stopper; the promise settles once, and a trigger disposed before it fires can be armed again. */
export function createTrigger(start: (fire: () => void) => () => void, spec?: TriggerSpec): TriggerHandle {
  let fire!: () => void
  let settled = false
  const promise = new Promise<void>((resolve) => {
    fire = () => {
      settled = true
      resolve()
    }
  })
  if (spec) describeTrigger(promise, spec)
  return { promise, arm: () => (settled ? noop : start(fire)) }
}

export interface IdleTimeoutArgs {
  timeout?: number
}

/** After `requestIdleCallback`, or `timeout` ms (default 3000). */
export function idleTrigger({ timeout = DEFAULT_IDLE_TIMEOUT }: IdleTimeoutArgs = {}): TriggerHandle {
  return createTrigger(
    (fire) => {
      const g = globalThis as {
        requestIdleCallback?: (callback: () => void, options: { timeout: number }) => number
        cancelIdleCallback?: (handle: number) => void
      }
      if (g.requestIdleCallback) {
        const handle = g.requestIdleCallback(fire, { timeout })
        return () => g.cancelIdleCallback?.(handle)
      }
      const timer = setTimeout(fire, timeout)
      return () => clearTimeout(timer)
    },
    { kind: "idle", timeout },
  )
}

function listen(target: EventTarget, events: string[], fire: () => void): () => void {
  const options = { passive: true, once: true }
  const off = () => {
    for (const name of events) target.removeEventListener(name, listener)
  }
  const listener = () => {
    off()
    fire()
  }
  for (const name of events) target.addEventListener(name, listener, options)
  return off
}

/** The first of `events` on `target` (default `window`); listeners are passive and all go when one fires. */
export function interactionTrigger(
  events: string[] = DEFAULT_INTERACTION_EVENTS,
  target: () => EventTarget | null | undefined = () => window,
  selector?: string,
): TriggerHandle {
  return createTrigger(
    (fire) => {
      const found = target()
      return found ? listen(found, events, fire) : noop
    },
    { kind: "interaction", events, ...(selector === undefined ? {} : { target: selector }) },
  )
}

/** `"visible"` with an `IntersectionObserver` (`rootMargin: "100px"`), `"mouseover"`, or the listed events on the element; a click a facade took before the app hydrated counts. */
export function elementTrigger(
  trigger: ElementTrigger,
  el: () => Element | null | undefined,
  selector?: string,
): TriggerHandle {
  return createTrigger(
    (fire) => {
      const found = el()
      if (!found) return noop
      if (trigger === "visible") {
        if (typeof IntersectionObserver === "undefined") {
          fire()
          return noop
        }
        const observer = new IntersectionObserver(
          (entries) => {
            if (!entries.some((entry) => entry.isIntersecting)) return
            observer.disconnect()
            fire()
          },
          { rootMargin: "100px" },
        )
        observer.observe(found)
        return () => observer.disconnect()
      }
      const events = trigger === "mouseover" ? ["mouseover"] : trigger
      if (events.includes("click") && wasClicked(found)) {
        fire()
        return noop
      }
      return listen(found, events, fire)
    },
    selector === undefined ? undefined : { kind: "element", trigger, el: selector },
  )
}

export const wantsFacade = (trigger: ElementTrigger): boolean => Array.isArray(trigger) && trigger.includes("click")

/** html: a trigger rebuilt from what the server recorded; elements are found by selector once the document is there. */
export function fromSpec(spec: Exclude<TriggerSpec, { kind: "consent" }>): TriggerHandle {
  if (spec.kind === "idle") return idleTrigger({ timeout: spec.timeout })
  if (spec.kind === "interaction") {
    const { target } = spec
    return interactionTrigger(
      spec.events,
      target === undefined ? undefined : () => document.querySelector(target),
      target,
    )
  }
  return elementTrigger(spec.trigger, () => document.querySelector(spec.el), spec.el)
}
