import { appGlobal } from "../shared/app-id.ts"

/** An event the inline script of `earlyTaps` stopped, and the element to give it to; for `input` and `change`, what the field held then. */
export type HeldTap = [target: HTMLElement, event: Event, value?: string, checked?: boolean]

/** What the inline script of `earlyTaps` keeps. */
export interface EarlyTaps {
  /** In the order they happened. */
  held: HeldTap[]
  /** The app root and the islands that hydrated: nothing is held for them. */
  done: WeakSet<Element>
  /** The `<hamur-hydrate>` parts that wait for their trigger or their code. */
  lazy: WeakSet<Element>
  /** The app root, the island or the waiting part whose hydration answers an event of `target`. */
  rootOf(target: Element): Element | null | undefined
}

export const earlyTapsOf = (): EarlyTaps | undefined =>
  (globalThis as unknown as Record<string, EarlyTaps | undefined>)[appGlobal("_taps")]

/** Whether something is held for `el`. */
export const holdsTap = (el: Element, taps = earlyTapsOf()): boolean =>
  taps !== undefined && taps.held.some(([target]) => taps.rootOf(target) === el)

/**
 * Called once `el`, the app root, an island or a lazy part, hydrated or failed to: gives it what was held for it, once, in order.
 * The code that does is loaded only when something was, and events are held until it is there.
 */
export async function releaseTaps(el: Element | null): Promise<void> {
  const taps = earlyTapsOf()
  if (!taps || !el) return
  const module = holdsTap(el, taps) ? await import("./replay-taps.ts").catch(() => undefined) : undefined
  const mine = module ? taps.held.filter(([target]) => taps.rootOf(target) === el) : []
  for (const tap of mine) taps.held.splice(taps.held.indexOf(tap), 1)
  taps.done.add(el)
  taps.lazy.delete(el)
  await module?.replayTaps(mine)
}
