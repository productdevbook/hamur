<script lang="ts">
  import { TimeRangePicker as TimeRangePickerPrimitive } from '@hamur/ui-svelte/time-range-picker'
  import type { TimePickerPortalProps } from '@hamur/ui-svelte/time-picker'

  let { ref = $bindable(null), ...restProps }: TimePickerPortalProps = $props()
</script>

<TimeRangePickerPrimitive.Portal bind:ref {...restProps} />
