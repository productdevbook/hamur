<script lang="ts">
  import { TimeRangePicker as TimeRangePickerPrimitive, type TimeRangePickerRootProps } from '@hamur/ui-svelte/time-range-picker'

  // No shadcn item: one name per Base UI part (BN-331, question 10).
  let restProps: TimeRangePickerRootProps = $props()
</script>

<TimeRangePickerPrimitive.Root {...restProps} />
