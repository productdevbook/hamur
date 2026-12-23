import { appGlobal, islandElement } from "../shared/app-id.ts"

/** An event the inline script `holdTaps` stopped, and the element to give it to, of a submission its button; for a field's event, what the field held then: its value, and whether it, or each of its options, was chosen. */
export type HeldTap = [target: HTMLElement, event: Event, value?: string, checked?: boolean | boolean[]]

/**
 * What `holdTaps` leaves in the page. A call with the app root, an island or a lazy part that hydrated gives it what was held for
 * it, once, in order, and holds nothing more for it; with `lost`, for one that will not hydrate, the browser and the page's own
 * scripts get it instead. The code that gives taps back is loaded only when something was held.
 */
export interface EarlyTaps {
  (el: Element | null, lost?: boolean): void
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
  /** True while `target` is in a part of a hydrated page that has not hydrated, as its code still loads. */
  waits?(target: Element): boolean
}

/** An island `holdTaps` stopped an event in. */
export interface TappedElement extends Element {
  hamurTapped?: boolean
}

/** The page's `EarlyTaps`; none on a page the app mounts itself. */
export const earlyTaps = (): EarlyTaps | undefined =>
  (globalThis as unknown as Record<string, EarlyTaps | undefined>)[appGlobal("_taps")]

/** True when `target` is in `start`, or in the range the comment `start` opens: `$` to `/$`, `&` to `/&`, `[` to `]`. */
function rangeHolds(start: Node, target: Node): boolean {
  if (start.nodeType !== 8) return start.contains(target)
  const open = (start as Comment).data[0]!
  const close = open === "[" ? "]" : `/${open}`
  let depth = 1
  for (let at = start.nextSibling; at; at = at.nextSibling) {
    if (at.contains(target)) return true
    if (at.nodeType !== 8) continue
    const { data } = at as Comment
    if (data.startsWith(open)) depth++
    else if (data.startsWith(close) && !--depth) return false
  }
  return false
}

/**
 * Keeps the taps on parts of the page whose code still loads when the page around them hydrated, and gives them back once each part
 * did. `pending` lists where such parts start: their element, or the comment that opens their range.
 */
export function holdPendingParts(pending: () => Node[]): void {
  const taps = earlyTaps()
  if (!taps) return
  taps.waits = (target) => {
    // A `<hamur-hydrate>` part and an island say themselves when they hydrated.
    const starts = pending().filter((start) => !start.parentElement?.closest(`hamur-hydrate,${islandElement()}`))
    if (!starts.length && document.readyState !== "loading") taps.waits = undefined
    return starts.some((start) => rangeHolds(start, target))
  }
}
