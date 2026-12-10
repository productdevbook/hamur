<script lang="ts">
  import { getPickerAnchor } from '@hamur/ui-dom/picker-primitive'
  import { useSelect } from '../internals/primitive.svelte'
  import PopoverPositioner from '../popover/parts/PopoverPositioner.svelte'
  import { usePickerInstance } from './pickerParts.svelte'
  import type { DatePickerPositionerProps } from './types'

  /**
   * Positions the popup against the control (the field and the trigger together).
   * Renders a `<div>`.
   */
  let {
    anchor,
    align = 'start',
    ref = $bindable(null),
    ...rest
  }: DatePickerPositionerProps = $props()

  const control = useSelect(usePickerInstance(), getPickerAnchor)
</script>

<PopoverPositioner anchor={anchor ?? control.value ?? undefined} {align} {...rest} bind:ref />
