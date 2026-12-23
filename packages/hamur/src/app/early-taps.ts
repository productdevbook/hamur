import { appGlobal } from "../shared/app-id.ts"

/** An event the inline script `holdTaps` stopped, and the element to give it to; for `input` and `change`, what the field held then. */
export type HeldTap = [target: HTMLElement, event: Event, value?: string, checked?: boolean]

/**
 * What `holdTaps` leaves in the page. A call with the app root, an island or a lazy part that hydrated, or failed to, gives it what
 * was held for it, once, in order, and holds nothing more for it. The code that does is loaded only when something was held.
 */
export interface EarlyTaps {
  (el: Element | null): void
  /** In the order they happened. */
  held: HeldTap[]
  /** The elements a call named. */
  done: WeakSet<Element>
  /** The `<hamur-hydrate>` parts that wait for their trigger or their code. */
  lazy: WeakSet<Element>
  /** The app root, the island or the waiting part whose hydration answers an event of `target`. */
  rootOf(target: Element): Element | null | undefined
  /** Loads `replay-taps.ts`. */
  load(): Promise<{ replayTaps(taps: EarlyTaps, el: Element): Promise<void> }>
}

/** An island `holdTaps` stopped an event in. */
export interface TappedElement extends Element {
  hamurTapped?: boolean
}

/** The page's `EarlyTaps`; none on a page the app mounts itself. */
export const earlyTaps = (): EarlyTaps | undefined =>
  (globalThis as unknown as Record<string, EarlyTaps | undefined>)[appGlobal("_taps")]
