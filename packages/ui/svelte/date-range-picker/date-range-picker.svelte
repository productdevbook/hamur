<script lang="ts">
  import { DateRangePicker as DateRangePickerPrimitive, type DateRangePickerRootProps } from '@hamur/ui-svelte/date-range-picker'

  // No shadcn item: one name per Base UI part (BN-331, question 10).
  let restProps: DateRangePickerRootProps = $props()
</script>

<DateRangePickerPrimitive.Root {...restProps} />
