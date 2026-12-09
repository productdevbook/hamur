<script lang="ts">
  import { getWeekPickerCloseLabel } from '@hamur/ui-dom/week-picker'
  import { useSelect } from '../internals/primitive.svelte'
  import PopoverClose from '../popover/parts/PopoverClose.svelte'
  import { selectWeekPickerModel, useWeekPickerInstance } from './weekPickerParts.svelte'
  import type { WeekPickerCloseProps } from './types'

  /**
   * A button that closes the popup, named "Close" unless you name it. Renders a `<button>`.
   */
  let { ref = $bindable(null), ...rest }: WeekPickerCloseProps = $props()

  const model = useSelect(useWeekPickerInstance(), selectWeekPickerModel)
  const ariaLabel = $derived(
    getWeekPickerCloseLabel(model.value, {
      'aria-label': rest['aria-label'] as string | undefined,
      'aria-labelledby': rest['aria-labelledby'] as string | undefined,
    }),
  )
</script>

<PopoverClose aria-label={ariaLabel} {...rest} bind:ref />
