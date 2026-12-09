const STARTING_HOOK = { 'data-starting-style': '' }
const ENDING_HOOK = { 'data-ending-style': '' }

/** `data-starting-style` / `data-ending-style` for a part that has a `transitionStatus` in its state. */
export const transitionStatusMapping = {
  transitionStatus(value: string | undefined): Record<string, string> | null {
    if (value === 'starting') {
      return STARTING_HOOK
    }
    return value === 'ending' ? ENDING_HOOK : null
  },
}
