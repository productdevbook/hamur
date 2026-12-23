import type { EarlyTaps } from "../app/early-taps.ts"
import { whenMedia } from "../app/triggers/media.ts"

/** The `{ media }` island directive, `query` the text after `media:` in the element's `on`. */
export default function media(load: () => Promise<void>, query: string | undefined, el: Element): void {
  const fired = whenMedia(query ?? "")
  if (!matchMedia(query ?? "").matches) {
    // `appGlobal("_taps")`, written out: its import here would split 137 B more into every island page.
    const name = `__${(import.meta as { appId?: string }).appId ?? "hamur"}_taps`
    const taps = (globalThis as unknown as Record<string, EarlyTaps | undefined>)[name]
    // Nothing hydrates until the query matches, so the browser answers a tap.
    taps?.(el, true)
    void fired.then(() => taps?.done.delete(el))
  }
  void fired.then(load)
}
