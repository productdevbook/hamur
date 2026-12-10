<script lang="ts">
  import PopoverPositioner from '../popover/parts/PopoverPositioner.svelte'
  import type { WeekPickerPositionerProps } from './types'

  /**
   * Positions the popup against the trigger. Renders a `<div>`.
   */
  let {
    align = 'start',
    ref = $bindable(null),
    ...rest
  }: WeekPickerPositionerProps = $props()
</script>

<PopoverPositioner {align} {...rest} bind:ref />
