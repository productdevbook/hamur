import { untrack } from 'svelte'
import { spotlightCommandPrimitive, spotlightPrimitive } from '@hamur/ui-dom/spotlight'
import { liveRegion } from '../combobox/comboboxParts.svelte'
import type { Hooked } from '../internals/options.svelte'
import { familyOf, useInstance, useSelect } from '../internals/primitive.svelte'

const OUTSIDE =
  'Base UI: SpotlightRootContext is missing. Spotlight parts must be placed within <Spotlight.Root>.'

/** A part of the Root outside it throws Spotlight's error, not the Dialog family's; a Trigger may have a handle instead. */
export function useSpotlightRoot(handle?: () => unknown) {
  if (useInstance(familyOf(spotlightPrimitive))) return
  if (!handle) throw new Error(OUTSIDE)
  if (!untrack(handle)) {
    throw new Error(
      'Base UI: <Spotlight.Trigger> must be used within <Spotlight.Root> or provided with a handle.',
    )
  }
}

/** The command instance the Popup makes, or Spotlight's error for a part outside it. */
export function useSpotlightCommand() {
  const instance = useInstance(familyOf(spotlightCommandPrimitive))
  if (!instance) throw new Error(OUTSIDE)
  return instance
}

/** The Status renders its children only while the query has settled (the command instance's `settled`). */
export function useSpotlightStatus(
  slotProps: () => Record<string, any>,
  rest: () => Record<string, any>,
): Hooked {
  const settled = useSelect(useSpotlightCommand(), (state) => Boolean(state.settled))
  return {
    slot: slotProps,
    rest: liveRegion(() => {
      const own = rest()
      return settled.value ? own : { ...own, children: undefined }
    }),
  }
}
