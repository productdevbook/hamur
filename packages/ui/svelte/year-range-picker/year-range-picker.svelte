<script lang="ts">
  import { YearRangePicker as YearRangePickerPrimitive, type YearRangePickerRootProps } from '@hamur/ui-svelte/year-range-picker'

  // No shadcn item: one name per Base UI part (docs/design/log/month-year-picker.md).
  let restProps: YearRangePickerRootProps = $props()
</script>

<YearRangePickerPrimitive.Root {...restProps} />
