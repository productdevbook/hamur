import { earlyTaps } from "../app/early-taps.ts"
import { whenMedia } from "../app/triggers/media.ts"

/** The `{ media }` island directive, `query` the text after `media:` in the element's `on`. */
export default function media(load: () => Promise<void>, query: string | undefined, el: Element): void {
  const fired = whenMedia(query ?? "")
  if (!matchMedia(query ?? "").matches) {
    const taps = earlyTaps()
    // Nothing hydrates until the query matches, so the browser answers a tap.
    taps?.(el, true)
    void fired.then(() => taps?.done.delete(el))
  }
  void fired.then(load)
}
