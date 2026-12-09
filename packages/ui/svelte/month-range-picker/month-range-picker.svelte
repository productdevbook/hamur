<script lang="ts">
  import { MonthRangePicker as MonthRangePickerPrimitive, type MonthRangePickerRootProps } from '@hamur/ui-svelte/month-range-picker'

  // No shadcn item: one name per Base UI part (docs/design/log/month-year-picker.md).
  let restProps: MonthRangePickerRootProps = $props()
</script>

<MonthRangePickerPrimitive.Root {...restProps} />
