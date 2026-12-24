import type { TappedElement } from "../app/early-taps.ts"
import { whenInteraction } from "../app/triggers/interaction.ts"

/** The `"interaction"` island directive, which starts at once after an earlier tap; the taps held for the island reach it once it hydrated. */
export default function interaction(load: () => Promise<void>, _options: string | undefined, el: TappedElement): void {
  void (el.hamurTapped ? load() : whenInteraction(el).then(load))
}
