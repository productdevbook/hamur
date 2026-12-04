import { replayInteraction, whenInteraction } from "../app/triggers/interaction.ts"

/** The `"interaction"` island directive; the first click inside the island reaches it once it hydrated. */
export default function interaction(load: () => Promise<void>, _options: string | undefined, el: Element): void {
  void whenInteraction(el)
    .then(load)
    .then(() => replayInteraction(el))
}
