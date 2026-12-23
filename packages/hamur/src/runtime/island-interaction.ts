import { whenInteraction } from "../app/triggers/interaction.ts"

/** The `"interaction"` island directive; the taps held for the island reach it once it hydrated. */
export default function interaction(load: () => Promise<void>, _options: string | undefined, el: Element): void {
  void whenInteraction(el).then(load)
}
