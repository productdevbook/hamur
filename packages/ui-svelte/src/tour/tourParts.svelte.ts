import { untrack } from 'svelte'
import { awakeApi as runtime } from '@hamur/ui-core/primitive/index'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { tourChildArgs } from '@hamur/ui-dom/tour-primitive'
import type { TourOptions, TourRuntime } from '@hamur/ui-dom/tour-primitive'
import { useSelect } from '../internals/primitive.svelte'

/**
 * The Root of a Tour: its function child gets the shown step, and the runtime hears of each commit
 * that changed the step, `open` or `mounted` (a step change moves focus once the step rendered, and
 * the view resets once the closing render happened).
 */
export function useTourRoot(instance: AnyInstance, _uid?: string, _options?: () => unknown) {
  const shownStepId = useSelect(instance, (state) => state.shownStepId as string | null)
  const open = useSelect(instance, (state) => state.open as boolean)
  const mounted = useSelect(instance, (state) => state.mounted as boolean)
  const steps = useSelect(instance, (_, options) => options.steps as TourOptions['steps'])
  $effect(() => {
    void shownStepId.value
    void open.value
    void mounted.value
    untrack(() => (runtime(instance) as TourRuntime | undefined)?.commit())
  })
  return {
    get args(): any {
      return tourChildArgs({ shownStepId: shownStepId.value, open: open.value }, {
        steps: steps.value,
      } as TourOptions)
    },
  }
}
